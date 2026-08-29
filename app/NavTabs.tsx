"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Dashboard" },
  { href: "/search", label: "Search" },
  { href: "/leads", label: "Leads" },
  { href: "/salesman", label: "Salesman" },
  { href: "/clients", label: "Clients" },
  { href: "/performance", label: "Performance" },
  { href: "/assistant", label: "Assistant" },
];

export function NavTabs() {
  const pathname = usePathname();

  return (
    <nav className="tab-nav">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={`tab-link ${pathname === tab.href ? "active" : ""}`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
