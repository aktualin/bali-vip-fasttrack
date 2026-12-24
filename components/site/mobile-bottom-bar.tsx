import Link from "next/link";

export function MobileBottomBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden print:hidden">
      <div className="grid grid-cols-3">
        <Link
          href="/"
          className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-slate-600 transition active:text-blue-600"
        >
          <HomeIcon />
          Home
        </Link>
        <Link
          href="/cek-booking"
          className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-slate-600 transition active:text-blue-600"
        >
          <TicketIcon />
          My Booking
        </Link>
        <Link
          href="/page/faq"
          className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-slate-600"
        >
          <ChatIcon />
          Help Center
        </Link>
      </div>
    </nav>
  );
}

function HomeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path
        d="M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TicketIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path
        d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2 2 2 0 0 0 0 4 2 2 0 0 1-2 2H5a2 2 0 0 1-2-2 2 2 0 0 0 0-4Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path
        d="M21 12a8 8 0 0 1-8 8H4l2.2-2.9A8 8 0 1 1 21 12Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
