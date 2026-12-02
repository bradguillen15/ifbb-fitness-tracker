export function LoadingBlock({ label = "Cargando…" }: { label?: string }) {
  return (
    <p role="status" className="m-0 py-10 text-center text-[13px] text-muted">
      {label}
    </p>
  );
}
