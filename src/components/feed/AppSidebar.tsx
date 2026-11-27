"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "../ui/Icon";

const items: { label: string; href: string; icon: IconName }[] = [
  { label: "Лента", href: "/", icon: "home" },
  { label: "Популярное", href: "/popular", icon: "flame" },
  { label: "Сохранённое", href: "/saved", icon: "bookmark" },
  { label: "Профиль", href: "/profile", icon: "user" },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 z-40 flex h-screen w-[260px] shrink-0 flex-col border-r border-line bg-[var(--colors-surface)] px-5 py-7 max-[800px]:fixed max-[800px]:inset-x-0 max-[800px]:bottom-0 max-[800px]:top-auto max-[800px]:h-auto max-[800px]:w-full max-[800px]:flex-row max-[800px]:justify-center max-[800px]:border-r-0 max-[800px]:border-t max-[800px]:px-2 max-[800px]:py-2">
      <Link href="/" className="mb-9 px-2 font-display text-[30px] font-extrabold leading-none tracking-[-0.06em] text-ink no-underline max-[800px]:hidden">
        Osek Time
      </Link>
      <nav aria-label="Основная навигация" className="flex flex-col gap-1 max-[800px]:w-full max-[800px]:flex-row max-[800px]:justify-around max-[800px]:gap-1">
        {items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[16px] font-semibold no-underline transition-colors max-[800px]:min-h-0 max-[800px]:flex-1 max-[800px]:flex-col max-[800px]:gap-1 max-[800px]:rounded-lg max-[800px]:px-1 max-[800px]:py-1 max-[800px]:text-[11px] ${active ? "bg-peach text-coral-deep" : "text-ink hover:bg-peach/60"}`}
            >
              <Icon name={item.icon} className="size-6 max-[800px]:size-[21px]" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
