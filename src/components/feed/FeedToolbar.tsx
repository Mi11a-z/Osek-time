"use client";

import { useState } from "react";
import Link from "next/link";
import { SearchSuggestions } from "./SearchSuggestions";
import { Icon } from "../ui/Icon";

const allCitiesLabel = "Все города";
const commonCities = ["Алматы", "Астана", "Шымкент"];

const toolbarClass = `flex items-stretch gap-3 [margin:var(--layout-toolbar-margin)]
  max-[1000px]:my-5 max-[480px]:my-[17px] max-[480px]:flex-col`;

const citiesClass = `flex min-w-0 shrink-0 items-stretch gap-2 max-[1000px]:flex-1 max-[480px]:w-full`;

const chipClass = `flex items-center justify-center gap-3 [min-height:var(--buttons-city-height)]
  [padding:var(--buttons-city-padding)] [border-width:var(--borders-thin)] border-solid
  [border-radius:var(--radii-chip)] [font-size:var(--font-sizes-body)] [font-weight:var(--font-weights-bold)] whitespace-nowrap
  max-[1000px]:flex-1 max-[800px]:px-3 max-[800px]:[font-size:var(--font-sizes-label)] max-[800px]:gap-[7px]
  max-[480px]:min-h-[42px] max-[480px]:[padding:9px_7px] max-[480px]:[font-size:var(--font-sizes-caption)]
  max-[480px]:[border-radius:var(--radii-chip-small)] max-[480px]:gap-[5px]`;

const searchClass = `flex min-w-0 flex-1 items-center gap-[14px]
  [padding:var(--search-padding)] [border:var(--borders-thin)_solid_var(--line)] [border-radius:var(--radii-panel)]
  [min-height:var(--search-height)] max-[1240px]:px-[17px]
  max-[480px]:w-full max-[480px]:flex-none max-[480px]:[min-height:var(--search-height-at480)]
  max-[480px]:[border-radius:var(--radii-search-small)] max-[480px]:[padding:var(--search-padding-at480)] max-[480px]:gap-2.5`;

interface FeedToolbarProps {
  activeCity: string;
  cities: string[];
  onCityChange: (city: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isPopular: boolean;
  popularHref: string;
}

export function FeedToolbar({
  activeCity,
  cities,
  onCityChange,
  searchQuery,
  onSearchChange,
  isPopular,
  popularHref,
}: FeedToolbarProps) {
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const availableCities = [...new Set([...commonCities, ...cities].map((city) => city.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "ru"));
  if (activeCity !== allCitiesLabel && !availableCities.includes(activeCity)) {
    availableCities.push(activeCity);
    availableCities.sort((a, b) => a.localeCompare(b, "ru"));
  }

  return (
    <section className={toolbarClass} aria-label="Фильтры и поиск">
      <div className={citiesClass}>
        <div className="relative min-w-0 max-[1000px]:flex-1">
          <button
            type="button"
            onClick={() => setCityMenuOpen((open) => !open)}
            className={`${chipClass} w-full ${activeCity !== allCitiesLabel ? "border-coral bg-coral text-on-coral px-[22px]" : "border-line bg-transparent text-ink max-[1240px]:px-[21px]"}`}
            aria-expanded={cityMenuOpen}
            aria-haspopup="listbox"
          >
            <Icon name="globe" className="size-[23px] shrink-0 max-[480px]:size-4" />
            <span className="truncate">{activeCity === allCitiesLabel ? allCitiesLabel : activeCity}</span>
            <span aria-hidden="true" className="text-xs">{cityMenuOpen ? "▲" : "▼"}</span>
          </button>
          {cityMenuOpen && (
            <div role="listbox" aria-label="Выберите город" className="absolute left-0 top-full z-30 mt-2 max-h-72 min-w-full overflow-y-auto rounded-xl border border-line bg-[var(--colors-surface)] p-1 shadow-lg">
              {[allCitiesLabel, ...availableCities].map((city) => (
                <button
                  key={city}
                  type="button"
                  role="option"
                  aria-selected={activeCity === city}
                  onClick={() => {
                    onCityChange(city);
                    setCityMenuOpen(false);
                  }}
                  className={`block w-full rounded-lg px-4 py-2.5 text-left whitespace-nowrap hover:bg-peach ${activeCity === city ? "bg-peach font-semibold text-coral-deep" : ""}`}
                >
                  {city}
                </button>
              ))}
            </div>
          )}
        </div>
        <Link
          href={popularHref}
          aria-current={isPopular ? "page" : undefined}
          className={`${chipClass} min-w-0 max-[1000px]:flex-1 ${isPopular ? "border-coral bg-coral text-on-coral" : "border-line bg-transparent text-ink hover:bg-peach"}`}
        >
          <Icon name="flame" className="size-[23px] shrink-0 max-[480px]:size-4" />
          <span>Популярное</span>
        </Link>
      </div>
      <SearchSuggestions className={searchClass} value={searchQuery} onChange={onSearchChange} cities={availableCities} onCitySelect={onCityChange} />
    </section>
  );
}
