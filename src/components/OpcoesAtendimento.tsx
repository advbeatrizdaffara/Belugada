"use client";

import { useId } from "react";
import { ATENDIMENTO, TIPOS_ATENDIMENTO, type TipoAtendimento } from "@/lib/tipoAtendimento";

/** Escolha do tipo de atendimento (cadastro e página da empresa). */
export function OpcoesAtendimento({
  valor,
  onChange,
}: {
  valor: TipoAtendimento;
  onChange: (tipo: TipoAtendimento) => void;
}) {
  const nome = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-body-sm font-semibold text-ink">Tipo de atendimento</legend>
      {TIPOS_ATENDIMENTO.map((tipo) => (
        <label key={tipo} className="flex cursor-pointer items-start gap-3 border border-border px-3 py-2">
          <input
            type="radio"
            name={nome}
            checked={valor === tipo}
            onChange={() => onChange(tipo)}
            className="mt-1 accent-salvia-600"
          />
          <span>
            <span className="block text-body-sm font-medium text-ink">{ATENDIMENTO[tipo].rotulo}</span>
            <span className="block text-caption text-ink-muted">{ATENDIMENTO[tipo].descricao}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
