export type NavTab = "Лента" | "Популярное" | "Сохранённое";

export function FeedHeader({ activeNav }: { activeNav: NavTab }) {
  return (
    <header className="border-b border-line py-5 max-[800px]:py-3">
      <h1 className="text-2xl font-bold tracking-tight text-ink max-[480px]:text-xl">{activeNav}</h1>
    </header>
  );
}
