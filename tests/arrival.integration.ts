// npm run test:arrival. No gateway requests or committed test bookings.
import assert from "node:assert/strict";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../lib/generated/prisma/client";
import {
  arrivalSnapshot,
  arrivals,
  bookedArrival,
} from "../lib/arrival-services";
import { generateVoucherCode } from "../lib/booking-code";
import { baliDateParts } from "../lib/checkout";
import { ratesFor } from "../lib/rates";

test("Supabase Arrival catalog, payment cutoff and vouchers", async (t) => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.match(url.hostname, /\.supabase\.(com|co)$/);
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url.href }),
  });
  const rollback = new Error("Rollback simulated payments");
  const codes: string[] = [];
  const globals = globalThis as unknown as { prisma?: PrismaClient };
  assert.equal(globals.prisma, undefined);
  try {
    await assert.rejects(
      db.$transaction(
        async (tx) => {
          // Bind the server modules to this transaction before they load. The
          // settlement callbacks must share it instead of opening a new one.
          const run = (
            fn: (client: Prisma.TransactionClient) => Promise<unknown>,
          ) => fn(tx);
          globals.prisma = new Proxy(tx, {
            get(target, key) {
              return key === "$transaction" ? run : Reflect.get(target, key);
            },
          }) as PrismaClient;
          // Fail closed if the modules ever stop using the rollback client.
          assert.equal((await import("../lib/prisma")).prisma, globals.prisma);
          const { createBooking } =
            await import("../app/(site)/airport/actions");
          const { saveAddonSelection, saveBookingDetails } =
            await import("../app/(site)/booking/[code]/actions");
          const { POST } =
            await import("../app/api/bookings/[code]/payment/route");
          const { getBookingByCode, getBookingByVoucherCode } =
            await import("../lib/bookings");
          const { settleOrder, settleSession } =
            await import("../lib/payments/settle");
          for (const service of arrivals) {
            const product = await tx.product.findUniqueOrThrow({
              where: { slug: service.slug },
              include: { airport: true, addons: { include: { master: true } } },
            });
            const rates = ratesFor(product);
            await t.test(service.name + " uses published data", () => {
              assert.equal(product.airport?.code, "DPS");
              assert.equal(product.name, service.name);
              assert.equal(product.serviceType, service.serviceType);
              assert.equal(rates.testRates, false);
              assert.equal(rates.priceAdultUsd, Number(product.priceAdultUsd));
              for (const { master } of product.addons) {
                if (master.groupName === "Airport Transfer" && master.isActive)
                  assert.ok(
                    master.vehicleCapacity && master.vehicleCapacity > 0,
                  );
              }
            });
            const day = baliDateParts(
              new Date(Date.now() + (product.minAdvanceHours + 72) * 3600000),
            ).date;
            const input = {
              productId: product.id,
              serviceDate: day + "T00:05",
              adults: 1,
              children: 0,
              infants: 0,
            };
            if (!product.isActive || rates.priceAdultUsd <= 0) {
              await t.test(
                service.name + " cannot be booked without an active rate",
                async () => {
                  const denied = await createBooking(input);
                  assert.match(
                    denied.error ?? "",
                    /not yet available|no longer available/,
                  );
                },
              );
              continue;
            }
            assert.ok(product.minAdvanceHours >= 1);
            await t.test(
              service.name + " rejects invalid input before creating a booking",
              async () => {
                const invalid = await createBooking({ ...input, infants: 2 });
                assert.match(invalid.error ?? "", /accompanied by an adult/);
                const past = await createBooking({
                  ...input,
                  serviceDate: "2020-02-01T00:05",
                });
                assert.match(past.error ?? "", /future/);
                const soon = baliDateParts(new Date(Date.now() + 10 * 60000));
                const early = await createBooking({
                  ...input,
                  serviceDate: soon.date + "T" + soon.time,
                });
                assert.match(early.error ?? "", /at least/);
              },
            );
            for (const provider of ["XENDIT", "PAYPAL"] as const) {
              await t.test(service.name + " · " + provider, async () => {
                const transfer = provider === "XENDIT";
                const adults = transfer ? 4 : 1;
                let code = "";
                await assert.rejects(
                  createBooking({ ...input, adults }),
                  (error: Error) => {
                    const match = /^redirect:\/booking\/(BVF-[A-Z0-9]+)$/.exec(
                      error.message,
                    );
                    code = match?.[1] ?? "";
                    return !!code;
                  },
                );
                codes.push(code);
                const zone = product.addons.find(
                  (link) =>
                    link.master.isActive &&
                    link.master.groupName === "Airport Transfer" &&
                    link.master.vehicleCapacity === 3,
                );
                assert.ok(zone);
                const item = { addonId: zone.masterId, quantity: 2 };
                if (transfer) {
                  const invalid = await saveAddonSelection(code, [
                    { ...item, quantity: 1 },
                  ]);
                  assert.match(invalid.error ?? "", /at least 2 vehicles/);
                }
                const saved = await saveAddonSelection(
                  code,
                  transfer ? [item] : [],
                );
                assert.equal(saved.error, null);
                const form = new FormData();
                for (const [key, value] of Object.entries({
                  serviceDate: day,
                  serviceTime: "00:05",
                  airline: "Test Air",
                  flightNumber: "ab 123",
                  contactFirstName: "Test",
                  contactLastName: "Guest",
                  contactEmail: "arrival@example.invalid",
                  phoneCountryCode: "+62",
                  contactPhone: "0000000000",
                  notes: "Integration test",
                  signboardName: transfer ? "Test group" : "",
                  locationAddress: transfer ? "   " : "Ignored",
                }))
                  form.set(key, value);
                for (let i = 0; i < adults; i++) {
                  form.set("pax-" + i + "-name", "Traveler " + (i + 1));
                  form.set("pax-" + i + "-type", "ADULT");
                }
                const submit = () =>
                  saveBookingDetails(code, { error: null }, form);
                if (transfer) {
                  assert.match(
                    (await submit()).error ?? "",
                    /destination address/,
                  );
                  form.set("locationAddress", "Test hotel");
                }
                await assert.rejects(
                  submit(),
                  (err: Error) =>
                    err.message === "redirect:/booking/" + code + "/payments",
                );
                const booking = await getBookingByCode(code);
                assert.ok(booking);
                assert.equal(booking.flightNumber, "AB123");
                assert.equal(booking.passengers.length, adults);
                assert.equal(
                  booking.signboardName,
                  service.includesSignboard
                    ? transfer
                      ? "Test group"
                      : "Traveler 1"
                    : null,
                );
                assert.equal(booking.specialRequests, "Integration test");
                assert.equal(
                  booking.locationAddress,
                  transfer ? "Test hotel" : null,
                );
                assert.deepEqual(baliDateParts(booking.serviceDate), {
                  date: day,
                  time: "00:05",
                });
                assert.equal(booking.addons.length, transfer ? 1 : 0);
                assert.equal(
                  Number(booking.totalUsd),
                  rates.priceAdultUsd * adults +
                    (transfer
                      ? 2 * Number(zone.priceUsd ?? zone.master.priceUsd)
                      : 0),
                );
                await tx.booking.update({
                  where: { id: booking.id },
                  data: { serviceDate: new Date(Date.now() + 600000) },
                });
                const response = await POST(
                  new Request("http://localhost", { method: "POST" }),
                  {
                    params: Promise.resolve({ code }),
                  },
                );
                assert.equal(response.status, 409);
                assert.match(await response.text(), /deadline/);
                assert.equal(
                  (await getBookingByCode(code))?.payments.length,
                  0,
                );

                // A gateway may deliver an existing payment twice, after the cutoff.
                const orderId = code + "-order";
                const sessionId = code + "-session";
                await tx.payment.create({
                  data: {
                    bookingId: booking.id,
                    orderId,
                    sessionId,
                    amountUsd: booking.totalUsd,
                    provider,
                  },
                });
                for (let i = 0; i < 2; i++) {
                  const result: string =
                    provider === "XENDIT"
                      ? await settleSession({
                          reference_id: orderId,
                          payment_session_id: sessionId,
                          status: "COMPLETED",
                          payment_id: "simulation",
                          amount: 740000,
                          session_type: "PAY",
                          currency: "IDR",
                        })
                      : await settleOrder({
                          id: sessionId,
                          intent: "CAPTURE",
                          status: "COMPLETED",
                          links: [],
                          purchase_units: [
                            {
                              custom_id: orderId,
                              amount: {
                                currency_code: "USD",
                                value: booking.totalUsd.toString(),
                              },
                              payments: {
                                captures: [
                                  { id: "local", status: "COMPLETED" },
                                ],
                              },
                            },
                          ],
                        });
                  assert.equal(result, "ok");
                }
                const paid = await getBookingByCode(code);
                assert.equal(paid?.status, "PAYMENT_PAID");
                assert.equal(paid.payments.length, 1);
                const voucherCode = generateVoucherCode();
                await tx.booking.update({
                  where: { id: booking.id },
                  data: {
                    voucherCode,
                    status: "CONFIRMED",
                    voucherIssuedAt: new Date(),
                  },
                });
                const voucher = await getBookingByVoucherCode(voucherCode);
                assert.equal(voucher?.productName, service.name);
                assert.equal(voucher.signboardName, booking.signboardName);
                assert.equal(
                  voucher.totalUsd.toString(),
                  booking.totalUsd.toString(),
                );
                assert.deepEqual(
                  voucher.arrivalSnapshot,
                  arrivalSnapshot(service),
                );
                // Emulate a pre-migration row only on our own uncommitted booking.
                await tx.booking.update({
                  where: { id: booking.id },
                  data: { arrivalSnapshot: Prisma.DbNull, signboardName: null },
                });
                const legacy = await getBookingByVoucherCode(voucherCode);
                assert.ok(legacy);
                assert.equal(legacy.arrivalSnapshot, null);
                assert.equal(
                  bookedArrival(legacy)?.immigrationLane,
                  service.immigrationLane,
                );
                assert.equal(
                  legacy.totalUsd.toString(),
                  booking.totalUsd.toString(),
                );
              });
            }
          }
          // Phase 11 regression: the Arrival feature must not change any
          // other service. Same transaction, same rollback, same bindings.
          await t.test(
            "Departure books and reaches payment unchanged",
            async () => {
              const departure = await tx.product.findUniqueOrThrow({
                where: { slug: "fast-track-departure-dps" },
              });
              const rates = ratesFor(departure);
              const day = baliDateParts(
                new Date(
                  Date.now() + (departure.minAdvanceHours + 72) * 3600000,
                ),
              ).date;
              let code = "";
              await assert.rejects(
                createBooking({
                  productId: departure.id,
                  serviceDate: day + "T09:30",
                  adults: 2,
                  children: 1,
                  infants: 0,
                }),
                (error: Error) => {
                  const match = /^redirect:\/booking\/(BVF-[A-Z0-9]+)$/.exec(
                    error.message,
                  );
                  code = match?.[1] ?? "";
                  return !!code;
                },
              );
              codes.push(code);
              const booking = await getBookingByCode(code);
              assert.ok(booking);
              assert.equal(booking.productName, departure.name);
              assert.equal(booking.arrivalSnapshot, null);
              assert.equal(booking.signboardName, null);
              assert.equal(
                Number(booking.totalUsd),
                2 * rates.priceAdultUsd + rates.priceChildUsd,
              );
              // Step 1 stays mandatory when the product has active add-ons.
              const saved = await saveAddonSelection(code, []);
              assert.equal(saved.error, null);
              const form = new FormData();
              for (const [key, value] of Object.entries({
                serviceDate: day,
                serviceTime: "09:30",
                airline: "Test Air",
                flightNumber: "ab 123",
                contactFirstName: "Test",
                contactLastName: "Guest",
                contactEmail: "regression@example.invalid",
                phoneCountryCode: "+62",
                contactPhone: "0000000000",
                notes: "Regression test",
              }))
                form.set(key, value);
              for (let i = 0; i < 3; i++) {
                form.set("pax-" + i + "-name", "Traveler " + (i + 1));
                form.set("pax-" + i + "-type", i === 2 ? "CHILD" : "ADULT");
              }
              await assert.rejects(
                saveBookingDetails(code, { error: null }, form),
                (err: Error) =>
                  err.message === "redirect:/booking/" + code + "/payments",
              );
              const reviewed = await getBookingByCode(code);
              assert.equal(
                Number(reviewed?.totalUsd),
                Number(booking.totalUsd),
              );
              assert.equal(reviewed?.locationAddress, null);
              assert.equal(reviewed?.signboardName, null);
            },
          );

          for (const slug of ["tujuwan-lounge-dps", "ubud-day-tour"]) {
            await t.test(slug + " keeps the generic booking flow", async () => {
              const other = await tx.product.findUniqueOrThrow({
                where: { slug },
              });
              const rates = ratesFor(other);
              const day = baliDateParts(
                new Date(Date.now() + (other.minAdvanceHours + 72) * 3600000),
              ).date;
              const input = {
                productId: other.id,
                serviceDate: day + "T09:30",
                adults: 2,
                children: 1,
                infants: 0,
              };
              if (!other.isActive || !(rates.priceAdultUsd > 0)) {
                const denied = await createBooking(input);
                assert.match(
                  denied.error ?? "",
                  /not yet available|no longer available/,
                );
                return;
              }
              let code = "";
              await assert.rejects(createBooking(input), (error: Error) => {
                const match = /^redirect:\/booking\/(BVF-[A-Z0-9]+)$/.exec(
                  error.message,
                );
                code = match?.[1] ?? "";
                return !!code;
              });
              codes.push(code);
              const booking = await getBookingByCode(code);
              assert.ok(booking);
              assert.equal(booking.arrivalSnapshot, null);
              assert.equal(
                Number(booking.totalUsd),
                2 * rates.priceAdultUsd + rates.priceChildUsd,
              );
            });
          }

          await t.test(
            "Car Rental still prices perDay × inclusive days",
            async () => {
              const { createRentalBooking } = await import(
                "../app/(site)/car-rental/actions"
              );
              const car = await tx.product.findFirstOrThrow({
                where: {
                  category: "CAR_RENTAL",
                  isActive: true,
                  carPackages: { some: { isActive: true } },
                },
                include: { carPackages: { where: { isActive: true } } },
              });
              const pkg = car.carPackages[0];
              const pickup = new Date(
                Date.now() + (car.minAdvanceHours + 48) * 3600000,
              );
              const startDate = baliDateParts(pickup).date;
              const endDate = baliDateParts(
                new Date(pickup.getTime() + 2 * 86400000),
              ).date;
              let code = "";
              await assert.rejects(
                createRentalBooking({
                  slug: car.slug,
                  packageId: pkg.id,
                  startDate,
                  endDate,
                  startTime: "10:00",
                  endTime: "10:00",
                }),
                (error: Error) => {
                  const match = /^redirect:\/booking\/(BVF-[A-Z0-9]+)$/.exec(
                    error.message,
                  );
                  code = match?.[1] ?? "";
                  return !!code;
                },
              );
              codes.push(code);
              const booking = await getBookingByCode(code);
              assert.ok(booking);
              assert.equal(booking.rentalDays, 3);
              assert.equal(Number(booking.totalUsd), 3 * Number(pkg.perDayUsd));
              assert.equal(
                Number(booking.priceAdultUsd),
                Number(booking.totalUsd),
              );
              assert.equal(booking.arrivalSnapshot, null);
              assert.equal(booking.adults, 1);
            },
          );

          await t.test(
            "Activity catalog stays bookable when published",
            async () => {
              const activities = await tx.product.findMany({
                where: { category: "ACTIVITY", isActive: true },
              });
              // An empty Activity catalog is a valid state: /activity then
              // renders its empty state (verified over HTTP in Phase 11).
              if (activities.length === 0) return;
              const activity = activities[0];
              const rates = ratesFor(activity);
              const day = baliDateParts(
                new Date(
                  Date.now() + (activity.minAdvanceHours + 72) * 3600000,
                ),
              ).date;
              let code = "";
              await assert.rejects(
                createBooking({
                  productId: activity.id,
                  serviceDate: day + "T09:30",
                  adults: 1,
                  children: 0,
                  infants: 0,
                }),
                (error: Error) => {
                  const match = /^redirect:\/booking\/(BVF-[A-Z0-9]+)$/.exec(
                    error.message,
                  );
                  code = match?.[1] ?? "";
                  return !!code;
                },
              );
              codes.push(code);
              const booking = await getBookingByCode(code);
              assert.ok(booking);
              assert.equal(booking.arrivalSnapshot, null);
              assert.equal(Number(booking.totalUsd), rates.priceAdultUsd);
            },
          );

          throw rollback;
        },
        { maxWait: 20000, timeout: 180000 },
      ),
      (err) => err === rollback,
    );
    assert.equal(await db.booking.count({ where: { code: { in: codes } } }), 0);
  } finally {
    delete globals.prisma;
    await db.$disconnect();
  }
});
