import Link from "next/link";
import { MessageCircle, House, Ticket } from "lucide-react";

const items = [
  { href: "/", label: "Home", icon: House },
  { href: "/cek-booking", label: "My Booking", icon: Ticket },
  { href: "/page/faq", label: "Help Center", icon: MessageCircle },
];

/**
 * Bottom tab bar for `<sm` screens. Server component: no state, no dynamic
 * API reads. The safe-area env() inset keeps the bar above the iOS home
 * indicator; padding stays on the nav so every tab inherits it.
 */
export function MobileBottomBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-backdrop-filter:bg-background/80 sm:hidden print:hidden">
      <div className="grid grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-muted-foreground transition active:text-primary"
          >
            <item.icon className="size-5" aria-hidden />
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
