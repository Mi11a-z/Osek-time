"use client";

import Link from "next/link";
import { Icon, type IconName } from "../ui/Icon";
import { useTheme } from "../theme/ThemeProvider";

export type NavTab = "Лента" | "Популярное" | "Сохранённое" | "Профиль";

const navigation: { name: NavTab | "Профиль"; icon: IconName; href: string }[] = [
  { name: "Лента", icon: "home", href: "/" },
  { name: "Популярное", icon: "flame", href: "/popular" },
  { name: "Сохранённое", icon: "bookmark", href: "/saved" },
  { name: "Профиль", icon: "user", href: "/profile" },
];

export function FeedHeader({ activeNav }: { activeNav: NavTab }) {
  const { theme, toggleTheme } = useTheme();
  const themeAction = theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему";

  return (
    <header className="grid grid-cols-[minmax(300px,0.95fr)_minmax(0,2fr)] items-center gap-6 border-b border-ink pb-3 pt-2 max-[1000px]:grid-cols-1 max-[1000px]:gap-3 max-[1000px]:pb-2 max-[480px]:gap-2">
      <Link href="/" className="inline-block w-fit text-ink no-underline max-[1000px]:mx-auto max-[1000px]:text-center">
        <span className="block whitespace-nowrap font-display text-[clamp(38px,3.3vw,54px)] font-extrabold leading-[0.92] tracking-[-0.07em] max-[1000px]:text-[48px] max-[480px]:text-[40px]">Osek Time</span>
        <span className="mt-1 block pl-1 text-[15px] leading-tight text-ink max-[480px]:text-xs">Обсуждают в Казахстане</span>
      </Link>

      <div className="flex min-w-0 items-center gap-2 max-[1000px]:w-full max-[1000px]:gap-1">
        <nav aria-label="Основная навигация" className="grid min-w-0 flex-1 grid-cols-4 items-stretch gap-2 max-[1000px]:gap-1 max-[480px]:gap-0">
          {navigation.map((item) => {
            const active = item.name === activeNav;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[58px] items-center justify-center gap-2 border-b-2 px-2 text-center text-[16px] font-bold no-underline transition-colors max-[1000px]:min-h-[48px] max-[1000px]:text-sm max-[480px]:flex-col max-[480px]:gap-1 max-[480px]:px-0 max-[480px]:text-[11px] ${active ? "border-coral text-coral-deep" : "border-transparent text-ink hover:text-coral-deep"}`}
              >
                <Icon name={item.icon} className="size-[23px] max-[480px]:size-[19px]" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={themeAction}
          aria-pressed={theme === "dark"}
          title={themeAction}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-coral hover:text-coral-deep max-[480px]:size-10"
        >
          <Icon name={theme === "dark" ? "sun" : "moon"} className="size-5" />
        </button>
      </div>
    </header>
  );
}
