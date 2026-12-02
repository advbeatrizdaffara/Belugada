"use client";

import { NOME_SEM_PASTA, type PastaResumo } from "@/lib/pastas";

/** Seletor "Mover para" de uma pasta da biblioteca. "" = Sem pasta. */
export function SelectPasta({
  pastas,
  valor,
  onChange,
  rotulo,
  id,
  className,
}: {
  pastas: PastaResumo[];
  valor: string | null;
  onChange: (pastaId: string | null) => void;
  rotulo?: string;
  id?: string;
  className?: string;
}) {
  return (
    <select
      id={id}
      aria-label={id ? undefined : (rotulo ?? "Pasta")}
      value={valor ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      onClick={(e) => e.stopPropagation()}
      className={`border border-border bg-surface px-2.5 py-1.5 text-body-sm text-ink ${className ?? ""}`}
    >
      {pastas.map((p) => (
        <option key={p.id} value={p.id}>
          {p.nome}
        </option>
      ))}
      <option value="">{NOME_SEM_PASTA}</option>
    </select>
  );
}
