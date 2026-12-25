"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ComponentType, type ReactNode } from "react";
import {
  CalendarCheck,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
  Tags,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";

/*
 * Admin shell built on the shadcn Sidebar (image-1 layout: brand header,
 * grouped nav, user footer).
 *
 * cacheComponents discipline (CLAUDE.md — "Client navigation hooks in a
 * shared layout"):
 * - The shell itself reads NO dynamic API. Collapse/drawer state lives in
 *   SidebarProvider (plain client useState + a cookie written on change; the
 *   layout is not remounted on client navigation, so it survives).
 * - `usePathname` is only read in the smallest leaf that needs it (each nav
 *   link), wrapped in its own <Suspense> with a deterministic fallback that
 *   renders the same link in its inactive state. Reading it at the top of the
 *   shell would break prerendering of /admin/bookings/[id] and
 *   /admin/products/[id].
 * - The signed-in identity is a server-rendered slot streamed behind its own
 *   <Suspense> in the layout; the sign-out server action arrives as a prop.
 */

type IconProps = { className?: string };

/* ---------- nav model ---------- */

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<IconProps>;
  /** Match only the exact path (used for the /admin dashboard root). */
  exact?: boolean;
};

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Manage",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/admin/bookings", label: "Bookings", icon: CalendarCheck },
    ],
  },
  {
    label: "Catalog",
    items: [
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/add-ons", label: "Add-ons", icon: Tags },
    ],
  },
  {
    label: "Admin",
    items: [{ href: "/admin/admins", label: "Admins", icon: Users }],
  },
];

function isPathActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/* ---------- sidebar pieces ---------- */

function BrandMark() {
  return (
    <Link
      href="/admin"
      className="flex min-w-0 items-center gap-2.5 group-data-[collapsible=icon]:justify-center"
      aria-label="Bali VIP Fasttrack — admin home"
    >
      <Image
        src="/brand/logo-emblem-128.png"
        alt=""
        width={128}
        height={115}
        className="h-8 w-auto shrink-0"
      />
      <span className="min-w-0 group-data-[collapsible=icon]:hidden">
        <span className="block truncate text-[13.5px] font-bold leading-tight tracking-[-.02em]">
          Bali VIP Fasttrack
        </span>
        <span className="mt-0.5 block text-[10px] font-semibold tracking-[.18em] text-muted-foreground uppercase">
          Admin
        </span>
      </span>
    </Link>
  );
}

/**
 * One nav link. The visible markup lives in NavLinkView (pure, no hooks) so
 * the <Suspense> fallback can render the identical link in its inactive
 * state — deterministic, no layout shift, usable before hydration.
 */
function NavLinkView({
  item,
  active,
}: {
  item: NavItem;
  active: boolean;
}) {
  const Icon = item.icon;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active}>
        <Link href={item.href} aria-current={active ? "page" : undefined}>
          <Icon />
          <span>{item.label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** Leaf that reads the pathname — the ONLY usePathname read in the shell. */
function ActiveNavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  return <NavLinkView item={item} active={isPathActive(pathname, item)} />;
}

function NavListItem({ item }: { item: NavItem }) {
  return (
    <Suspense fallback={<NavLinkView item={item} active={false} />}>
      <ActiveNavLink item={item} />
    </Suspense>
  );
}

function SidebarNav() {
  return (
    <SidebarContent>
      {NAV_GROUPS.map((group, index) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarMenu>
            {group.items.map((item) => (
              <NavListItem key={item.href} item={item} />
            ))}
          </SidebarMenu>
          {index < NAV_GROUPS.length - 1 && (
            <Separator className="group-data-[collapsible=icon]:hidden" />
          )}
        </SidebarGroup>
      ))}
    </SidebarContent>
  );
}

function SidebarFooterBlock({
  identitySlot,
  signOutAction,
}: {
  identitySlot: ReactNode;
  signOutAction: () => Promise<void>;
}) {
  return (
    <SidebarFooter>
      <SidebarMenu>
        <SidebarMenuItem>
          <div className="flex min-w-0 items-center gap-2 px-2 py-1.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
            <Avatar className="size-8 rounded-lg">
              <AvatarFallback className="rounded-lg">
                <User className="size-4 text-muted-foreground" />
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0 truncate text-[12.5px] font-medium group-data-[collapsible=icon]:hidden">
              {identitySlot}
            </span>
          </div>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton asChild>
            <a href="/" target="_blank" rel="noreferrer">
              <ExternalLink />
              <span>View site</span>
            </a>
          </SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <form action={signOutAction} className="w-full">
            <SidebarMenuButton
              type="submit"
              className="w-full text-muted-foreground hover:text-foreground"
            >
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </form>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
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
  return (
    <SidebarProvider className="min-h-svh items-start">
      <Sidebar
        collapsible="icon"
        className="border-r bg-card supports-[backdrop-filter]:bg-card"
      >
        <SidebarHeader className="border-b py-4">
          <BrandMark />
        </SidebarHeader>
        {/* Desktop collapse pill on the sidebar edge (keyboard ⌘B also works). */}
        <SidebarTrigger
          aria-label="Toggle sidebar"
          className="absolute top-6 -right-3 z-50 hidden size-6 rounded-full border bg-card text-muted-foreground shadow-sm md:flex"
        />
        <SidebarNav />
        <SidebarFooterBlock
          identitySlot={identitySlot}
          signOutAction={signOutAction}
        />
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-w-0 flex-1 bg-muted/30">
        {/* Mobile top bar — below the shadcn md breakpoint the Sidebar lives
            in a Sheet; the trigger toggles it. */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-card/95 px-3 backdrop-blur md:hidden">
          <SidebarTrigger aria-label="Open admin menu" />
          <Link href="/admin" className="flex min-w-0 items-center gap-2">
            <Image
              src="/brand/logo-emblem-128.png"
              alt=""
              width={128}
              height={115}
              className="h-6 w-auto shrink-0"
            />
            <span className="truncate text-sm font-bold tracking-[-.02em]">
              Bali VIP Fasttrack
            </span>
          </Link>
        </header>

        <div className={cn("mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8")}>
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
