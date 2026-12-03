"use client";

/** Botões de filtro dos blocos do Dashboard. */
export function Filtros<T extends string>({
  rotulo,
  opcoes,
  valor,
  onChange,
}: {
  rotulo: string;
  opcoes: readonly T[];
  valor: T;
  onChange: (opcao: T) => void;
}) {
  return (
    <div role="group" aria-label={rotulo} className="flex flex-wrap gap-1.5">
      {opcoes.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={valor === o}
          onClick={() => onChange(o)}
          className={[
            "border px-3 py-1 text-body-sm font-semibold transition-colors",
            valor === o ? "border-primary bg-primary text-white" : "border-border text-ink hover:border-pedra-300",
          ].join(" ")}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export const CLASSE_LINK = "text-salvia-600 hover:text-salvia-700 hover:underline dark:text-salvia-300 dark:hover:text-salvia-200";
