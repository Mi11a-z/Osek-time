import Link from "next/link";
import Image from "next/image";

export function BackHeader({ prefix }: { prefix: "pf" | "pd" }) {
  const detail = prefix === "pd";
  const size = detail ? 80 : 64;

  return (
    <header className={detail ? "mb-7 flex items-center" : "mb-7 flex items-end justify-between pb-[18px]"}>
      <Link href="/" aria-label="На главную — Osek Time" className={`grid ${detail ? "size-20" : "size-16"} place-items-center overflow-hidden rounded-[15px] no-underline max-[650px]:size-14`}>
        <Image src="/osek-icon.svg" alt="Osek Time" width={size} height={size} priority className="size-full object-contain" />
      </Link>
    </header>
  );
}