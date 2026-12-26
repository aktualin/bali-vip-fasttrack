import Link from "next/link";
import {
  arrivals,
  bookedArrival,
  registrationUrl,
  type Arrival,
} from "@/lib/arrival-services";
import { formatDateTime } from "@/lib/format";

export function ArrivalRegistration() {
  return (
    <div className="rounded-xl bg-muted/60 p-4 text-sm leading-6 print:p-1 print:text-xs">
      <h3 className="font-semibold">Indonesia Arrival Registration</h3>
      For international arrivals, complete your arrival declaration before you
      land using{" "}
      <a
        className="font-medium text-primary underline underline-offset-4"
        href={registrationUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        All Indonesia
      </a>
      .<span className="hidden print:inline"> {registrationUrl}</span>
    </div>
  );
}

// Owner decision 2026-12-26: Tondest is a reference only — guests must see
// OUR contacts. A dedicated arrival number overrides the site-wide WhatsApp;
// with neither configured, point to the help center, never a third party.
function arrivalSupportNumber() {
  const raw =
    process.env.ARRIVAL_SUPPORT_WHATSAPP?.trim() ||
    process.env.WHATSAPP_NUMBER?.trim();
  const number = raw?.replace(/^\+/, "");
  return number && /^[1-9]\d{7,14}$/.test(number) ? number : null;
}

function ArrivalSupport() {
  const number = arrivalSupportNumber();
  return (
    <p className="text-sm leading-6 print:text-xs">
      If you cannot find your assistant, contact reservations immediately{" "}
      {number ? (
        <>
          <a
            className="font-medium underline"
            href={`https://wa.me/${number}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            on WhatsApp +{number}
          </a>
          <span className="hidden print:inline"> (wa.me/{number})</span>
        </>
      ) : (
        <>
          through our{" "}
          <Link className="underline" href="/page/faq">
            help center
          </Link>
          <span className="hidden print:inline"> (/page/faq)</span>
        </>
      )}
      .
    </p>
  );
}

export function ArrivalJourney({ service }: { service: Arrival }) {
  return (
    <section className="max-lg:order-3 lg:mt-8">
      <h2 className="text-lg font-semibold">Your Arrival Experience</h2>
      <ol className="mt-4 grid gap-3">
        {service.steps.map((step, index) => (
          <li key={step} className="flex items-start gap-3 text-sm leading-6">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <h3 className="mt-6 font-semibold">Meeting Point</h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {service.meetingPoint}
      </p>
      <ArrivalSupport />
    </section>
  );
}

export function ArrivalGuide({ service }: { service: Arrival }) {
  const difference =
    "Express includes a personal name sign and VIP immigration. Easy uses regular immigration, then you meet your assistant again near baggage claim.";
  const faq = [
    ["Where will I meet my assistant?", service.meetingPoint],
    ["How do Express and Easy differ?", difference],
    [
      "Is the Visa on Arrival fee included?",
      "No. Your assistant can guide you to the counter. You pay visa and government fees separately.",
    ],
    [
      "Is airport transfer included?",
      "No. Choose a paid transfer during checkout or arrange your own driver.",
    ],
    ["Is porter service included?", service.importantInfo[2]],
    ["What if I cannot find my assistant?", service.importantInfo[0]],
    [
      "What if my flight is delayed?",
      "Contact reservations with your flight number and revised arrival time. Rescheduling requires confirmation.",
    ],
    [
      "Do I need an arrival declaration?",
      "For international arrivals, complete the declaration on the official All Indonesia portal linked above.",
    ],
  ];
  return (
    <section className="max-lg:order-3 lg:mt-8">
      <ArrivalRegistration />
      <h2 className="mt-8 text-lg font-semibold">Compare Arrival Services</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {arrivals.map((option) => (
          <div
            key={option.slug}
            className="rounded-xl border p-4 text-sm leading-6"
          >
            <h3 className="font-semibold">{option.name}</h3>
            {option.includesSignboard
              ? "Personal name sign and VIP immigration lane."
              : "Regular immigration and a second meeting near baggage claim."}
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Both include visa guidance, luggage collection assistance and an escort
        to your driver.
      </p>
      <h2 className="mt-8 mb-3 text-lg font-semibold">
        Frequently Asked Questions
      </h2>
      {faq.map(([question, answer]) => (
        <details key={question} className="border-t py-3 text-sm">
          <summary className="cursor-pointer font-medium">{question}</summary>
          <p className="mt-2 leading-6 text-muted-foreground">{answer}</p>
        </details>
      ))}
    </section>
  );
}

type ArrivalBooking = Parameters<typeof bookedArrival>[0] & {
  signboardName: string | null;
  locationAddress: string | null;
  serviceDate: Date;
};

export function ArrivalInstructions({
  booking,
  voucher = false,
}: {
  booking: ArrivalBooking;
  voucher?: boolean;
}) {
  const service = bookedArrival(booking);
  if (!service) return null;
  return (
    <section className="my-3 grid gap-2 text-sm leading-6 wrap-anywhere print:my-1 print:text-xs print:leading-4 print:gap-1">
      <h3 className="font-semibold">
        DPS arrival · {service.immigrationLane === "VIP" ? "VIP" : "Regular"}{" "}
        immigration
      </h3>
      {!voucher && <p>{formatDateTime(booking.serviceDate)} WITA</p>}
      {service.includesSignboard && booking.signboardName && (
        <p>Welcome sign · {booking.signboardName}</p>
      )}
      {!voucher && booking.locationAddress && (
        <p>Destination · {booking.locationAddress}</p>
      )}
      {voucher ? (
        <ol className="list-decimal space-y-1 pl-5">
          {service.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : (
        <p>{service.meetingPoint}</p>
      )}
      <ArrivalSupport />
      <ArrivalRegistration />
    </section>
  );
}
