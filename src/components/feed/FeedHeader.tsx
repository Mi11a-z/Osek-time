"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "../ui/Icon";
import { ProfileAvatar } from "../profile/ProfileAvatar";
import { useLocalData } from "../../data/local-store";
import { FeedTabs, type FeedMode } from "./FeedTabs";
import { useTheme } from "../theme/ThemeProvider";
import { MessagesLink } from "../messages/MessagesLink";

export type NavTab = "Лента" | "Популярное" | "Сохранённое" | "Профиль";

export function FeedHeader({
  activeNav,
  feedMode,
  onFeedModeChange,
  onHomeNavigate,
}: {
  activeNav: NavTab;
  feedMode?: FeedMode;
  onFeedModeChange?: (mode: FeedMode) => void;
  onHomeNavigate?: () => void;
}) {
  const { theme, toggleTheme, isSaving, preferencesLoaded } = useTheme();
  const { profile, avatar } = useLocalData();
  const themeAction = theme === "light" ? "Включить тёмную тему" : theme === "dark" ? "Включить новогоднюю тему" : "Включить светлую тему";
  const profileName = profile.name || profile.username || "Профиль";

  return (
    <header className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-5 pb-3 pt-2 max-[1000px]:gap-3 max-[640px]:grid-cols-[56px_minmax(0,1fr)_auto] max-[640px]:gap-2">
      <Link href="/" onNavigate={onHomeNavigate} aria-label="На главную — Osek Time" className="grid size-20 place-items-center justify-self-center overflow-hidden rounded-[15px] no-underline max-[640px]:col-start-1 max-[640px]:row-start-1 max-[480px]:size-14">
        <Image src="/osek-icon.svg" alt="Osek Time" width={80} height={80} priority className="size-full object-contain" />
      </Link>

      {feedMode !== undefined && onFeedModeChange ? (
        <div className="min-w-0 max-[640px]:col-span-3 max-[640px]:row-start-2">
          <FeedTabs active={feedMode} onChange={onFeedModeChange} />
        </div>
      ) : <div aria-hidden="true" />}

      {activeNav === "Профиль" && <div className="justify-self-end max-[640px]:col-start-3 max-[640px]:row-start-1"><MessagesLink /></div>}
      {activeNav !== "Профиль" && <div className="flex items-center gap-3 max-[1000px]:gap-2 max-[640px]:col-start-3 max-[640px]:row-start-1 max-[480px]:gap-1.5">
        <MessagesLink />
        <button
          type="button"
          onClick={toggleTheme}
          disabled={!preferencesLoaded || isSaving}
          aria-busy={!preferencesLoaded || isSaving}
          aria-label={themeAction}
          aria-pressed={theme !== "light"}
          title={themeAction}
          className="grid size-14 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-coral hover:text-coral-deep max-[480px]:size-14"
        >
          <Icon name={theme === "light" ? "moon" : theme === "dark" ? "sun" : "snowflake"} className="size-5" />
        </button>
        <Link
          href="/profile"
          aria-label={`Открыть профиль: ${profileName}`}
          title={profileName}
          className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-line bg-surface transition-colors hover:border-coral max-[480px]:size-14"
        >
          <ProfileAvatar avatar={avatar} name={profileName} variant="nav" />
        </Link>
      </div>}
    </header>
  );
}
