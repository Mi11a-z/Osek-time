"use client";

import { useModeration } from "../../moderation";
import Link from "next/link";
import { useLocalData } from "../../data/local-store";

type PostAuthorLabelProps = {
  author: string;
  named: boolean;
  username?: string;
  href?: string;
  className?: string;
};

export function PostAuthorLabel({ author, named, username, href, className }: PostAuthorLabelProps) {
  const { ready, role } = useModeration();
  const { profile } = useLocalData();
  const canRevealAuthor = ready && (role === "admin" || role === "moderator");
  const revealedAuthorHref = username
    ? username.toLowerCase() === profile.username.toLowerCase()
      ? "/profile"
      : `/user/${encodeURIComponent(username)}`
    : undefined;

  return (
    <span className="flex min-w-0 flex-col">
      {href && named ? <Link href={href} onClick={(event) => event.stopPropagation()} className={`${className} text-inherit no-underline hover:text-coral-deep`}>{named ? (username ? `@${username}` : author) : "Аноним"}</Link> : <span className={className}>{named ? (username ? `@${username}` : author) : "Аноним"}</span>}
      {!named && username && canRevealAuthor && (
        <Link href={revealedAuthorHref!} onClick={(event) => event.stopPropagation()} className="text-muted font-normal [font-size:var(--font-sizes-meta)] leading-snug no-underline hover:text-coral-deep">@{username}</Link>
      )}
    </span>
  );
}
