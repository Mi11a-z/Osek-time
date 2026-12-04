export function WaitingForServer({ label = "Отправка…" }: { label?: string }) {
  return (
    <p role="status" aria-live="polite" className="m-0 flex items-center gap-2 text-sm text-muted">
      <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-coral/30 border-t-coral motion-reduce:animate-none" />
      {label}
    </p>
  );
}
