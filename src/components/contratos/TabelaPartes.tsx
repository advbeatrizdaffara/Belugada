"use client";

import { useState } from "react";
import Link from "next/link";
import type { TipoParte } from "@prisma/client";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { contemBusca } from "@/lib/normalizarTexto";
import { ROTULOS_TIPO_PARTE, ROTULOS_TIPO_PARTE_PLURAL, TIPOS_PARTE } from "@/lib/contratos";

export interface LinhaParte {
  id: string;
  empresaId: string;
  empresaNome: string;
  nome: string;
  tipo: TipoParte;
  pessoa: string;
  documento: string;
  contratos: string;
}

function iniciais(nome: string) {
  return nome
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

export function TabelaPartes({
  linhas,
  base,
  mostrarEmpresa = false,
}: {
  linhas: LinhaParte[];
  /** "/empresa" ou "/admin/empresas/<id>"; vazio = admin geral. */
  base: string;
  mostrarEmpresa?: boolean;
}) {
  const [tipo, setTipo] = useState<TipoParte | "TODOS">("TODOS");
  const [busca, setBusca] = useState("");
  const visiveis = linhas
    .filter((l) => tipo === "TODOS" || l.tipo === tipo)
    .filter((l) => contemBusca(`${l.nome} ${l.documento} ${l.documento.replace(/\D/g, "")}`, busca));
  const tiposUsados = TIPOS_PARTE.filter((t) => linhas.some((l) => l.tipo === t));
  const href = (l: LinhaParte) => `${base || `/admin/empresas/${l.empresaId}`}/partes/${l.id}`;

  return (
    <div className="border border-border bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        {(["TODOS", ...tiposUsados] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTipo(t)}
            aria-pressed={tipo === t}
            className={[
              "border px-3 py-1 text-body-sm transition-colors",
              tipo === t ? "border-primary bg-primary text-white" : "border-border text-ink hover:border-pedra-300",
            ].join(" ")}
          >
            {t === "TODOS" ? "Todas" : ROTULOS_TIPO_PARTE_PLURAL[t]} ·{" "}
            {t === "TODOS" ? linhas.length : linhas.filter((l) => l.tipo === t).length}
          </button>
        ))}
        <div className="ml-auto w-full sm:w-64">
          <BuscaInput value={busca} onChange={setBusca} placeholder="Nome, CPF ou CNPJ" aria-label="Buscar parte" />
        </div>
      </div>
      {visiveis.length === 0 ? (
        <p className="px-4 py-10 text-center text-body-sm text-ink-muted">
          {linhas.length === 0 ? "Ninguém cadastrado ainda." : "Ninguém encontrado."}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {visiveis.map((l) => (
            <li key={l.id}>
              <Link href={href(l)} className="flex items-center gap-4 px-4 py-3 text-body-sm transition-colors hover:bg-surface-alt">
                <span
                  aria-hidden="true"
                  className="grid h-9 w-9 shrink-0 place-items-center bg-areia-100 text-caption font-bold text-areia-700 dark:bg-areia-900 dark:text-areia-200"
                >
                  {iniciais(l.nome) || "?"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{l.nome}</span>
                  <span className="block text-caption text-ink-muted">
                    {mostrarEmpresa ? `${l.empresaNome} · ` : ""}
                    {ROTULOS_TIPO_PARTE[l.tipo]} · {l.pessoa} · {l.documento}
                  </span>
                </span>
                <span className="hidden shrink-0 text-caption text-ink-muted sm:block">{l.contratos}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
