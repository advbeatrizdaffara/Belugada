"use client";

import { useState } from "react";
import Link from "next/link";
import type { SituacaoContrato } from "@prisma/client";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { contemBusca } from "@/lib/normalizarTexto";
import { CLASSES_SITUACAO, ROTULOS_SITUACAO } from "@/lib/contratos";

export interface LinhaContrato {
  id: string;
  empresaId: string;
  empresaNome: string;
  objeto: string;
  origem: string;
  parteNome: string;
  parteTipo: string;
  valor: string;
  vigencia: string;
  renova: boolean;
  situacao: SituacaoContrato;
  proximoPrazo: { rotulo: string; dias: number } | null;
}

type Filtro = "todos" | "vigentes" | "prazo" | "rascunhos" | "encerrados";

const FILTROS: { id: Filtro; rotulo: string; teste: (l: LinhaContrato) => boolean; gestao?: boolean }[] = [
  { id: "todos", rotulo: "Todos", teste: () => true },
  { id: "vigentes", rotulo: "Vigentes", teste: (l) => l.situacao === "VIGENTE" },
  { id: "prazo", rotulo: "Com prazo próximo", teste: (l) => !!l.proximoPrazo && l.proximoPrazo.dias <= 30, gestao: true },
  { id: "rascunhos", rotulo: "Rascunhos", teste: (l) => l.situacao === "RASCUNHO" },
  { id: "encerrados", rotulo: "Encerrados", teste: (l) => l.situacao === "ENCERRADO" || l.situacao === "RESCINDIDO" },
];

function classePrazo(dias: number) {
  if (dias <= 7) return "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300";
  if (dias <= 30) return "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
  return "text-ink-muted";
}

/** Lista de contratos com filtros. hrefBase(linha) monta o link da ficha. */
export function TabelaContratos({
  linhas,
  gestao,
  mostrarEmpresa = false,
  base,
}: {
  linhas: LinhaContrato[];
  gestao: boolean;
  mostrarEmpresa?: boolean;
  /** "/empresa" ou "/admin/empresas/<id>"; vazio = admin geral (usa a empresa de cada linha). */
  base: string;
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busca, setBusca] = useState("");
  const filtros = FILTROS.filter((f) => gestao || !f.gestao);
  const visiveis = linhas
    .filter(FILTROS.find((f) => f.id === filtro)!.teste)
    .filter((l) => contemBusca(`${l.objeto} ${l.parteNome} ${l.empresaNome}`, busca));
  const href = (l: LinhaContrato) => `${base || `/admin/empresas/${l.empresaId}`}/contratos/${l.id}`;

  return (
    <div className="border border-border bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        {filtros.map((f) => {
          const total = linhas.filter(f.teste).length;
          return (
            <button
              key={f.id}
              onClick={() => setFiltro(f.id)}
              aria-pressed={filtro === f.id}
              className={[
                "border px-3 py-1 text-body-sm transition-colors",
                filtro === f.id ? "border-primary bg-primary text-white" : "border-border text-ink hover:border-pedra-300",
              ].join(" ")}
            >
              {f.rotulo} · {total}
            </button>
          );
        })}
        <div className="ml-auto w-full sm:w-64">
          <BuscaInput value={busca} onChange={setBusca} placeholder="Buscar por parte ou objeto" aria-label="Buscar contrato" />
        </div>
      </div>

      {visiveis.length === 0 ? (
        <p className="px-4 py-10 text-center text-body-sm text-ink-muted">
          {linhas.length === 0 ? "Nenhum contrato ainda." : "Nenhum contrato neste filtro."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-body-sm">
            <thead>
              <tr className="border-b border-border bg-surface-alt text-left text-caption text-ink-muted">
                <th className="px-4 py-2.5 font-semibold">Contrato</th>
                <th className="px-4 py-2.5 font-semibold">Parte</th>
                <th className="px-4 py-2.5 font-semibold">Valor</th>
                {gestao && <th className="px-4 py-2.5 font-semibold">Vigência</th>}
                {gestao && <th className="px-4 py-2.5 font-semibold">Próximo prazo</th>}
                <th className="px-4 py-2.5 font-semibold">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visiveis.map((l) => (
                <tr key={l.id} className="align-top transition-colors hover:bg-surface-alt">
                  <td className="px-4 py-3">
                    <Link href={href(l)} className="font-semibold text-ink hover:underline">
                      {l.objeto}
                    </Link>
                    <p className="text-caption text-ink-muted">
                      {mostrarEmpresa ? `${l.empresaNome} · ` : ""}
                      {l.origem}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-ink">
                    {l.parteNome}
                    <p className="text-caption text-ink-muted">{l.parteTipo}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink">{l.valor || <span className="text-ink-muted">—</span>}</td>
                  {gestao && (
                    <td className="px-4 py-3 tabular-nums text-ink">
                      {l.vigencia}
                      {l.renova && <p className="text-caption text-ink-muted">Renova sozinho</p>}
                    </td>
                  )}
                  {gestao && (
                    <td className="px-4 py-3">
                      {l.proximoPrazo ? (
                        <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-caption font-semibold ${classePrazo(l.proximoPrazo.dias)}`}>
                          {l.proximoPrazo.rotulo}
                        </span>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-caption font-semibold ${CLASSES_SITUACAO[l.situacao]}`}>
                      {ROTULOS_SITUACAO[l.situacao]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
