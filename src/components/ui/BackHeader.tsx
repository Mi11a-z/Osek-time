import Link from "next/link";
import Image from "next/image";

export function BackHeader({ prefix }: { prefix: "pf" | "pd" }) {
  const wordmarkSize = prefix === "pf"
    ? "[font-size:var(--font-sizes-brand-profile)] max-[650px]:[font-size:var(--font-sizes-brand-mobile)]"
    : "[font-size:var(--font-sizes-brand-detail)] max-[650px]:[font-size:var(--font-sizes-brand-small)]";

  return (
    <header className={`mb-7 flex items-end justify-between pb-[18px] ${prefix === "pd" ? "border-solid border-ink [border-bottom-width:var(--borders-strong)]" : ""}`}>
      {prefix === "pf" ? (
        <Link href="/" aria-label="На главную — Osek Time" className="grid size-16 place-items-center overflow-hidden rounded-[15px] no-underline max-[650px]:size-14">
          <Image src="/osek-icon.svg" alt="Osek Time" width={64} height={64} priority className="size-full object-contain" />
        </Link>
      ) : (
        <>
          <Link href="/" className={`font-display leading-none tracking-[-0.04em] text-ink no-underline [font-weight:var(--font-weights-heavy)] ${wordmarkSize}`}>Osek Time</Link>
          <Link href="/" className="inline-block rounded-[var(--radii-pill)] border-solid border-line px-4 py-2.5 text-ink no-underline [border-width:var(--borders-thin)] [font-weight:var(--font-weights-bold)] hover:border-coral hover:text-coral-deep">← Вернуться в ленту</Link>
        </>
      )}
    </header>
  );
}
