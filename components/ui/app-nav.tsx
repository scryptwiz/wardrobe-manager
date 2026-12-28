"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Plus, Shirt, UserRound } from "lucide-react";
import { SignOutButton } from "./sign-out-button";

const links = [
  { href: "/wardrobe", label: "Wardrobe", icon: Shirt },
  { href: "/events", label: "Events", icon: CalendarDays },
  { href: "/wardrobe/new", label: "Add piece", icon: Plus },
  { href: "/profile", label: "Profile", icon: UserRound },
];

function isActive(pathname: string, href: string) {
  if (href === "/wardrobe") return pathname.startsWith("/wardrobe") && pathname !== "/wardrobe/new";
  if (href === "/events") return pathname.startsWith("/events");
  return pathname === href;
}

export function AppNav() {
  const pathname = usePathname();
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/60 bg-ink/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/wardrobe" className="font-display text-lg text-accent">
            Wardrobe Manager
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {links.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(pathname, href) ? "page" : undefined}
                className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:text-cream aria-[current=page]:bg-raised aria-[current=page]:text-cream"
              >
                <Icon className="size-4" />
                {label}
              </Link>
            ))}
          </nav>
          <SignOutButton compact />
        </div>
      </header>
      <nav
        aria-label="Main mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line/60 bg-ink/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            className="flex flex-col items-center gap-1 py-3 text-xs text-muted aria-[current=page]:text-accent"
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
