"use client";

export type FeedMode = "recommended" | "following";

const tabs: { id: FeedMode; label: string }[] = [
  { id: "recommended", label: "Рекомендации" },
  { id: "following", label: "Подписки" },
];

type FeedTabsProps = {
  active: FeedMode;
  onChange: (mode: FeedMode) => void;
};

export function FeedTabs({ active, onChange }: FeedTabsProps) {
  return (
    <div role="tablist" aria-label="Тип ленты" className="relative left-[58px] mx-auto grid w-full max-w-[var(--layout-posts-max-width)] grid-cols-2 gap-3 max-[1000px]:left-0 max-[1000px]:max-w-full max-[480px]:gap-2">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`min-h-14 cursor-pointer rounded-full border-2 px-5 text-center [font-size:var(--font-sizes-body)] [font-weight:var(--font-weights-bold)] transition-all duration-200 focus-visible:[outline:var(--borders-focus)_solid_var(--coral)] max-[480px]:min-h-12 max-[480px]:px-2 max-[480px]:text-[13px] ${isActive
              ? "border-coral bg-coral text-on-coral shadow-[0_0_22px_rgb(255_89_72/0.48)]"
              : "border-line/70 bg-surface/60 text-muted hover:border-coral/60 hover:bg-peach/35 hover:text-ink"
              }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
