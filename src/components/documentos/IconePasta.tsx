/** Pasta plana, no traço da marca: corpo em sálvia clara, aba em sálvia. */
export function IconePasta({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className ?? "h-5 w-5 shrink-0"} aria-hidden="true">
      <path d="M2 5h8l2 2.5h10V20H2z" className="fill-salvia-300 dark:fill-salvia-600" />
      <path d="M2 5h8l2 2.5H2z" className="fill-salvia-600 dark:fill-salvia-300" />
    </svg>
  );
}
