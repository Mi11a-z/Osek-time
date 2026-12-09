"use client";

import { useState } from "react";
import { BlockUserDialog } from "./BlockUserDialog";

export function BlockUserButton({ username, label = "Заблокировать автора", className }: { username: string; label?: string; className: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setOpen(true)} className={className}>{label}</button>
    {open && <BlockUserDialog username={username} onClose={() => setOpen(false)} onBlocked={() => window.location.reload()} />}
  </>;
}
