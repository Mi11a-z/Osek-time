"use client";

import { useState } from "react";
import { SearchSuggestions } from "./SearchSuggestions";
import { Icon } from "../ui/Icon";

const allCitiesLabel = "Все города";
const commonCities = ["Алматы", "Астана", "Шымкент"];

const toolbarClass = `flex items-center justify-between [gap:var(--layout-toolbar-gap)] [margin:var(--layout-toolbar-margin)]
  max-[1000px]:flex-wrap max-[1000px]:[gap:var(--layout-toolbar-gap-at1000)] max-[1000px]:my-5
  max-[480px]:[gap:var(--layout-toolbar-gap-at480)] max-[480px]:my-[17px]`;

const citiesClass = `flex flex-wrap gap-[14px] max-[1240px]:gap-2.5 max-[1000px]:flex-1
  max-[800px]:grid max-[800px]:grid-cols-[1.35fr_1fr_1fr_1.1fr] max-[800px]:gap-2
  max-[480px]:w-full max-[480px]:grid-cols-[1.4fr_1fr_1fr_1.15fr] max-[480px]:gap-1.5`;

const chipClass = `flex items-center justify-center gap-3 [min-height:var(--buttons-city-height)]
  [padding:var(--buttons-city-padding)] [border-width:var(--borders-thin)] border-solid
  [border-radius:var(--radii-chip)] [font-size:var(--font-sizes-body)] [font-weight:var(--font-weights-bold)] whitespace-nowrap
  max-[1000px]:flex-1 max-[800px]:px-3 max-[800px]:[font-size:var(--font-sizes-label)] max-[800px]:gap-[7px]
  max-[480px]:min-h-[42px] max-[480px]:[padding:9px_7px] max-[480px]:[font-size:var(--font-sizes-caption)]
  max-[480px]:[border-radius:var(--radii-chip-small)] max-[480px]:gap-[5px]`;

const searchClass = `flex items-center gap-[14px] [width:var(--search-width)] [min-width:var(--search-min-width)]
  [padding:var(--search-padding)] [border:var(--borders-thin)_solid_var(--line)] [border-radius:var(--radii-panel)]
  [min-height:var(--search-height)] max-[1240px]:[width:var(--search-width-at1240)] max-[1240px]:px-[17px]
  max-[1000px]:[width:var(--search-width-at1000)]
  max-[480px]:[min-width:var(--search-min-width-at480)] max-[480px]:[min-height:var(--search-height-at480)]
  max-[480px]:[border-radius:var(--radii-search-small)] max-[480px]:[padding:var(--search-padding-at480)] max-[480px]:gap-2.5`;

interface FeedToolbarProps {
  activeCity: string;
  cities: string[];
  onCityChange: (city: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export function FeedToolbar({
  activeCity,
  cities,
  onCityChange,
  searchQuery,
  onSearchChange,
}: FeedToolbarProps) {
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const availableCities = [...new Set([...commonCities, ...cities].map((city) => city.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "ru"));
  if (activeCity !== allCitiesLabel && !availableCities.includes(activeCity)) {
    availableCities.push(activeCity);
    availableCities.sort((a, b) => a.localeCompare(b, "ru"));
  }

  return (
    <section className={toolbarClass} aria-label="Города и поиск">
      <div className={citiesClass}>
        <div className="relative min-w-0">
          <button
            type="button"
            onClick={() => setCityMenuOpen((open) => !open)}
            className={`${chipClass} w-full ${activeCity !== allCitiesLabel ? "bg-coral border-coral [color:var(--colors-white)] px-[22px]" : "bg-transparent border-line text-inherit max-[1240px]:px-[21px]"}`}
            aria-expanded={cityMenuOpen}
            aria-haspopup="listbox"
          >
            <Icon name="globe" className="size-[23px] max-[480px]:size-4 shrink-0" />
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
      </div>
      <SearchSuggestions className={searchClass} value={searchQuery} onChange={onSearchChange} />
    </section>
  );
}
