"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "投递管理" },
  { href: "/analytics", label: "数据看板" },
];

export default function NavBar() {
  const pathname = usePathname();

  return (
    <header className="flex-shrink-0 h-[72px] sticky top-0 z-40 bg-[#fafafa]/80 backdrop-blur-xl border-b border-black/5">
      <div className="h-full max-w-6xl mx-auto px-6 flex items-center gap-10">
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2.5 no-underline hover:no-underline group"
        >
          <LogoMark />
          <span className="text-[15px] font-semibold text-[#111] tracking-tight">
            CareerFlow
          </span>
        </Link>

        {/* Nav tabs */}
        <nav className="flex items-center gap-1 h-full">
          {links.map(({ href, label }) => {
            const active =
              pathname === href ||
              (href !== "/" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={`relative h-full flex items-center px-3 text-[13px] font-medium no-underline transition-colors duration-150 ${
                  active
                    ? "text-[#111]"
                    : "text-[#888] hover:text-[#444]"
                }`}
              >
                {label}
                {active && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#111] rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

function LogoMark() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      fill="none"
      className="flex-shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="18"
        height="18"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M7 11.5L10 14.5L15 8.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
