"use client";

import type { FinalidadeDocumento } from "@prisma/client";
import { FINALIDADES, ROTULOS_FINALIDADE } from "@/lib/finalidadeDocumento";

export function SelectFinalidade({
  valor,
  onChange,
  id,
  rotulo,
}: {
  valor: FinalidadeDocumento;
  onChange: (valor: FinalidadeDocumento) => void;
  id?: string;
  /** Nome acessível, quando não houver <label> visível. */
  rotulo?: string;
}) {
  return (
    <select
      id={id}
      aria-label={rotulo}
      value={valor}
      onChange={(e) => onChange(e.target.value as FinalidadeDocumento)}
      className="rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
    >
      {FINALIDADES.map((f) => (
        <option key={f} value={f}>
          {ROTULOS_FINALIDADE[f]}
        </option>
      ))}
    </select>
  );
}
