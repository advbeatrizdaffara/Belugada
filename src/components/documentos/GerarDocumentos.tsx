"use client";

import { useState } from "react";
import { GerarEmLote } from "@/components/documentos/GerarEmLote";
import { ParaPreencher } from "@/components/documentos/ParaPreencher";
import type { DadosLote } from "@/lib/dadosLote";

const MODOS = [
  { id: "preenchido", nome: "Preenchido", descricao: "Escolha os funcionários e o documento sai completo." },
  { id: "preencher", nome: "Para preencher", descricao: "Os campos referentes aos dados do funcionário não serão preenchidos." },
] as const;

/** Escolha entre gerar os documentos completos ou baixar os modelos para completar. */
export function GerarDocumentos({
  empresaId,
  dados,
  soModelos = false,
}: {
  empresaId: string;
  dados: DadosLote;
  /** Empresa de somente modelos: não tem funcionários, só o "Para preencher". */
  soModelos?: boolean;
}) {
  const [modo, setModo] = useState<(typeof MODOS)[number]["id"]>(soModelos ? "preencher" : "preenchido");

  return (
    <div className="space-y-6">
      <div role="group" aria-label="Como gerar" className="flex flex-wrap gap-3">
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={modo === m.id}
            onClick={() => setModo(m.id)}
            className={[
              "flex-[1_1_16rem] border-2 p-4 text-left transition-colors",
              modo === m.id ? "border-primary bg-salvia-50 dark:bg-salvia-900" : "border-border bg-surface hover:border-pedra-300",
            ].join(" ")}
          >
            <span className="block text-body font-bold text-ink">{m.nome}</span>
            <span className="mt-0.5 block text-body-sm text-ink-muted">{m.descricao}</span>
          </button>
        ))}
      </div>

      {/* os dois ficam montados: trocar de opção não perde o que foi marcado */}
      <div hidden={modo !== "preenchido"}>
        {soModelos ? (
          <p role="status" className="border border-border bg-surface p-4 text-body-sm text-ink">
            Esta empresa é de somente modelos: ela não tem funcionários cadastrados. Use <strong>Para preencher</strong>.
          </p>
        ) : (
          <GerarEmLote empresaId={empresaId} dados={dados} />
        )}
      </div>
      <div hidden={modo !== "preencher"}>
        <ParaPreencher empresaId={empresaId} dados={dados} />
      </div>
    </div>
  );
}
