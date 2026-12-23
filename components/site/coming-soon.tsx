import Link from "next/link";

export function ComingSoon({
  title,
  description,
  points,
}: {
  title: string;
  description: string;
  points: string[];
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-700">
        Coming soon
      </span>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-950">
        {title}
      </h1>
      <p className="mt-3 text-sm leading-7 text-zinc-500">{description}</p>
      <ul className="mx-auto mt-6 max-w-md space-y-2 text-left text-sm text-zinc-600">
        {points.map((point) => (
          <li key={point} className="flex gap-2">
            <span className="text-sky-600" aria-hidden>
              ✓
            </span>
            {point}
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/cari/airport-service"
          className="rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-sky-700"
        >
          Browse Airport Services
        </Link>
        <Link
          href="/cek-booking"
          className="rounded-xl border border-zinc-300 px-6 py-3 text-sm font-semibold text-zinc-700 transition hover:border-sky-600 hover:text-sky-600"
        >
          My Booking
        </Link>
      </div>
    </div>
  );
}
