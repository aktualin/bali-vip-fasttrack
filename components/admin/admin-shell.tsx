"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Suspense,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

/*
 * Collapsible admin shell (white, minimalist).
 *
 * cacheComponents discipline:
 * - The shell itself reads NO dynamic API. Collapse/drawer state is plain
 *   `useState` (session-local; React keeps it across client navigations
 *   because the layout is not remounted).
 * - `usePathname` is only read in the smallest leaf that needs it (each nav
 *   link), wrapped in its own <Suspense> with a deterministic fallback that
 *   renders the same link in its inactive state — see
 *   node_modules/next/dist/docs/messages/blocking-prerender-client-hook.md.
 *   Reading it at the top of the shell would break prerendering of
 *   /admin/bookings/[id] and /admin/products/[id].
 * - The signed-in identity is a server-rendered slot streamed behind its own
 *   <Suspense> in the layout; the sign-out server action arrives as a prop.
 */

type IconProps = { className?: string };

function IconBase({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

function DashboardIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <rect x="3" y="3" width="7.5" height="8.5" rx="1.6" />
      <rect x="13.5" y="3" width="7.5" height="5" rx="1.6" />
      <rect x="13.5" y="11" width="7.5" height="10" rx="1.6" />
      <rect x="3" y="14.5" width="7.5" height="6.5" rx="1.6" />
    </IconBase>
  );
}

function CalendarIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <rect x="3" y="4.5" width="18" height="16.5" rx="2.2" />
      <path d="M3 9.5h18" />
      <path d="M8 2.8v3.4" />
      <path d="M16 2.8v3.4" />
    </IconBase>
  );
}

function PackageIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M20.5 7.8 12 3.2 3.5 7.8v8.4L12 20.8l8.5-4.6z" />
      <path d="m3.7 7.9 8.3 4.4 8.3-4.4" />
      <path d="M12 12.3v8.5" />
    </IconBase>
  );
}

function AddonIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0l-7-7V3.5h10l7 7a2 2 0 0 1 0 2.9Z" />
      <circle cx="7.8" cy="7.8" r="1.3" />
      <path d="M11 12h6M14 9v6" />
    </IconBase>
  );
}

function UsersIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <circle cx="9.5" cy="8" r="3.4" />
      <path d="M3.6 19.4c.7-3 3-4.6 5.9-4.6s5.2 1.6 5.9 4.6" />
      <path d="M16.2 5a3.4 3.4 0 0 1 0 6.5" />
      <path d="M17.6 14.9c1.9.6 3.2 2 3.7 4" />
    </IconBase>
  );
}

function ExternalIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M14 4h6v6" />
      <path d="M20 4 11.5 12.5" />
      <path d="M18 14.5V19a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 19V7.8A1.8 1.8 0 0 1 5.8 6h4.7" />
    </IconBase>
  );
}

function LogOutIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M9.5 20.5H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h3.5" />
      <path d="m15.5 8 4 4-4 4" />
      <path d="M19.5 12H9" />
    </IconBase>
  );
}

function UserIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.8 20c.8-3.4 3.6-5.2 7.2-5.2s6.4 1.8 7.2 5.2" />
    </IconBase>
  );
}

function MenuIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M4 6.5h16" />
      <path d="M4 12h16" />
      <path d="M4 17.5h16" />
    </IconBase>
  );
}

function CloseIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </IconBase>
  );
}

function ChevronLeftIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="m14.5 18-6-6 6-6" />
    </IconBase>
  );
}

/* ---------- nav model ---------- */

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<IconProps>;
  /** Match only the exact path (used for the /admin dashboard root). */
  exact?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: DashboardIcon, exact: true },
  { href: "/admin/bookings", label: "Bookings", icon: CalendarIcon },
  { href: "/admin/products", label: "Products", icon: PackageIcon },
  { href: "/admin/add-ons", label: "Add-ons", icon: AddonIcon },
  { href: "/admin/admins", label: "Admins", icon: UsersIcon },
];

function isPathActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

const ITEM_BASE =
  "relative flex h-10 items-center rounded-lg text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40";
const FOOTER_ITEM =
  "group flex h-9 w-full items-center rounded-lg text-[13px] font-medium text-zinc-500 transition-colors hover:bg-ivory-100 hover:text-navy-900 focus-visible:ring-2 focus-visible:ring-blue-600/40 disabled:cursor-not-allowed disabled:opacity-60";

/* ---------- sidebar pieces ---------- */

function BrandMark({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/admin"
      className="flex min-w-0 items-center gap-2.5"
      aria-label="Bali VIP Fasttrack — admin home"
    >
      <Image
        src="/brand/logo-emblem-128.png"
        alt=""
        width={128}
        height={115}
        className="h-8 w-auto shrink-0"
      />
      {!collapsed && (
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-bold leading-tight tracking-[-.02em] text-navy-900">
            Bali VIP <span className="text-blue-600">Fasttrack</span>
          </span>
          <span className="mt-0.5 block text-[10px] font-semibold tracking-[.18em] text-zinc-400 uppercase">
            Admin
          </span>
        </span>
      )}
    </Link>
  );
}

function SidebarHeader({
  collapsed,
  onClose,
}: {
  collapsed: boolean;
  onClose?: () => void;
}) {
  return (
    <header
      className={cx(
        "flex h-16 shrink-0 items-center border-b border-ivory-200",
        collapsed ? "justify-center px-2" : "justify-between gap-2 px-4",
      )}
    >
      <BrandMark collapsed={collapsed} />
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-500 transition hover:bg-ivory-100 hover:text-navy-900"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      )}
    </header>
  );
}

/**
 * One nav link. The visible markup lives in NavLinkView (pure, no hooks) so
 * the <Suspense> fallback can render the identical link in its inactive
 * state — deterministic, no layout shift, usable before hydration.
 */
function NavLinkView({
  item,
  collapsed,
  active,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cx(
        ITEM_BASE,
        collapsed ? "w-10 justify-center" : "w-full gap-3 px-3",
        active
          ? "bg-ivory-100 text-navy-900"
          : "text-zinc-500 hover:bg-ivory-100/70 hover:text-navy-900",
      )}
    >
      {active && !collapsed && (
        <span
          aria-hidden="true"
          className="absolute top-1/2 -left-3 h-5 w-[3px] -translate-y-1/2 rounded-full bg-blue-600"
        />
      )}
      <Icon
        className={cx(
          "h-[18px] w-[18px] shrink-0 transition-colors",
          active ? "text-blue-600" : "text-zinc-400",
        )}
      />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

/** Leaf that reads the pathname — the ONLY usePathname read in the shell. */
function ActiveNavLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <NavLinkView
      item={item}
      collapsed={collapsed}
      active={isPathActive(pathname, item)}
      onNavigate={onNavigate}
    />
  );
}

function NavListItem({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <li className={collapsed ? "flex justify-center" : undefined}>
      <Suspense
        fallback={
          <NavLinkView
            item={item}
            collapsed={collapsed}
            active={false}
            onNavigate={onNavigate}
          />
        }
      >
        <ActiveNavLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
      </Suspense>
    </li>
  );
}

function SidebarNav({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav
      aria-label="Admin"
      className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
    >
      {!collapsed && (
        <p className="px-3 pb-2 text-[10px] font-semibold tracking-[.16em] text-zinc-400 uppercase">
          Menu
        </p>
      )}
      <ul className="space-y-1">
        {NAV_ITEMS.map((item) => (
          <NavListItem
            key={item.href}
            item={item}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
    </nav>
  );
}

function SidebarFooter({
  collapsed,
  identitySlot,
  signOutAction,
}: {
  collapsed: boolean;
  identitySlot: ReactNode;
  signOutAction: () => Promise<void>;
}) {
  return (
    <footer className="shrink-0 border-t border-ivory-200 p-3">
      <div
        className={cx(
          "mb-2 flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-1.5",
          collapsed && "justify-center px-0",
        )}
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ivory-100 text-navy-700">
          <UserIcon className="h-4 w-4" />
        </span>
        {!collapsed && (
          <span className="min-w-0 truncate text-[12.5px] font-medium text-navy-900">
            {identitySlot}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          title="View public site"
          className={cx(FOOTER_ITEM, collapsed ? "justify-center" : "gap-2.5 px-3")}
        >
          <ExternalIcon className="h-[17px] w-[17px] shrink-0 text-zinc-400 transition-colors group-hover:text-navy-700" />
          {!collapsed && <span>View site</span>}
        </a>
        <form action={signOutAction}>
          <button
            type="submit"
            title="Sign out"
            className={cx(FOOTER_ITEM, collapsed ? "justify-center" : "gap-2.5 px-3")}
          >
            <LogOutIcon className="h-[17px] w-[17px] shrink-0 text-zinc-400 transition-colors group-hover:text-navy-700" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </form>
      </div>
    </footer>
  );
}

/* ---------- shell ---------- */

export type AdminShellProps = {
  children: ReactNode;
  /** Server action from the (server) layout — signs the admin out. */
  signOutAction: () => Promise<void>;
  /** Server-rendered identity, streamed behind <Suspense> in the layout. */
  identitySlot: ReactNode;
};

export function AdminShell({
  children,
  signOutAction,
  identitySlot,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Escape closes the mobile drawer. setState runs inside an event listener,
  // never synchronously in the effect body (react-hooks/set-state-in-effect).
  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const closeDrawer = () => setMobileOpen(false);

  return (
    <div className="min-h-screen bg-ivory-100/50">
      {/* Desktop sidebar */}
      <aside
        id="admin-sidebar"
        aria-label="Admin sidebar"
        className={cx(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-ivory-200 bg-white transition-[width] duration-200 ease-out lg:flex",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <SidebarHeader collapsed={collapsed} />
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          aria-controls="admin-sidebar"
          className="absolute top-5 -right-3 z-50 grid h-6 w-6 place-items-center rounded-full border border-ivory-200 bg-white text-zinc-500 shadow-sm transition hover:border-ivory-300 hover:text-navy-900"
        >
          <ChevronLeftIcon
            className={cx(
              "h-3.5 w-3.5 transition-transform duration-200",
              collapsed && "rotate-180",
            )}
          />
        </button>
        <SidebarNav collapsed={collapsed} />
        <SidebarFooter
          collapsed={collapsed}
          identitySlot={identitySlot}
          signOutAction={signOutAction}
        />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-ivory-200 bg-white px-3 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open admin menu"
          aria-expanded={mobileOpen}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-600 transition hover:bg-ivory-100 hover:text-navy-900"
        >
          <MenuIcon className="h-5 w-5" />
        </button>
        <Link href="/admin" className="flex min-w-0 items-center gap-2">
          <Image
            src="/brand/logo-emblem-128.png"
            alt=""
            width={128}
            height={115}
            className="h-6 w-auto shrink-0"
          />
          <span className="truncate text-sm font-bold tracking-[-.02em] text-navy-900">
            Bali VIP <span className="text-blue-600">Fasttrack</span>
          </span>
        </Link>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
        >
          <button
            type="button"
            aria-label="Close admin menu"
            onClick={closeDrawer}
            className="absolute inset-0 h-full w-full cursor-default bg-navy-950/30"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-ivory-200 bg-white shadow-xl shadow-navy-950/10">
            <SidebarHeader collapsed={false} onClose={closeDrawer} />
            <SidebarNav collapsed={false} onNavigate={closeDrawer} />
            <SidebarFooter
              collapsed={false}
              identitySlot={identitySlot}
              signOutAction={signOutAction}
            />
          </aside>
        </div>
      )}

      {/* Content */}
      <div
        className={cx(
          "transition-[padding] duration-200 ease-out",
          collapsed ? "lg:pl-[76px]" : "lg:pl-64",
        )}
      >
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
