"use client";

import { useId } from "react";
import type { OpcaoCnpj } from "@/lib/unidades";

/** Escolha do CNPJ da empresa. As telas só mostram quando há mais de um. */
export function SeletorCnpj({
  opcoes,
  valor,
  onChange,
  rotulo,
  ajuda,
}: {
  opcoes: OpcaoCnpj[];
  /** "" = principal */
  valor: string;
  onChange: (id: string) => void;
  rotulo: string;
  ajuda?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label">
        {rotulo}
      </label>
      <select id={id} value={valor} onChange={(e) => onChange(e.target.value)} aria-describedby={ajuda ? `${id}-ajuda` : undefined} className="input">
        {opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.apelido} · {o.cnpj}
          </option>
        ))}
      </select>
      {ajuda && (
        <p id={`${id}-ajuda`} className="mt-1 text-caption text-ink-muted">
          {ajuda}
        </p>
      )}
    </div>
  );
}
