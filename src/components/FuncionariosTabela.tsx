"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { KeyboardEvent, MouseEvent } from "react";
import { BadgeStatus } from "@/components/ui/BadgeStatus";
import ExcluirFuncionarioButton from "@/components/ExcluirFuncionarioButton";

export interface FuncionarioLinha {
  id: string;
  nomeCompleto: string;
  cargo: string | null;
  statusDocumentacao: string;
  /** Desligado: fica na lista (histórico), mas fora do lote e dos alertas. */
  desligado?: boolean;
  /** Falta algum dado essencial (comum depois de importar por planilha). */
  incompleto?: boolean;
  /** Afastamento em curso (contrato suspenso). */
  afastado?: boolean;
}

function IniciaisFuncionario({ nome }: { nome: string }) {
  const inicial = nome.trim().charAt(0).toUpperCase() || "?";
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pa-full bg-areia-50 text-body-sm font-medium text-areia-700 dark:bg-areia-900 dark:text-areia-200">
      {inicial}
    </span>
  );
}

export function FuncionariosTabela({ funcionarios }: { funcionarios: FuncionarioLinha[] }) {
  const router = useRouter();

  function pararPropagacao(e: MouseEvent) {
    e.stopPropagation();
  }

  return (
    <table className="w-full text-body-sm">
      <thead className="bg-surface-alt text-left">
        <tr>
          <th className="p-4 text-caption font-medium uppercase tracking-wide text-ink-muted">Nome</th>
          <th className="p-4 text-caption font-medium uppercase tracking-wide text-ink-muted">Cargo</th>
          <th className="p-4 text-caption font-medium uppercase tracking-wide text-ink-muted">Status documentação</th>
          <th className="p-4"></th>
        </tr>
      </thead>
      <tbody>
        {funcionarios.map((f) => {
          const irParaDetalhes = () => router.push(`/empresa/funcionarios/${f.id}`);
          const aoPressionarTecla = (e: KeyboardEvent<HTMLTableRowElement>) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              irParaDetalhes();
            }
          };

          return (
            <tr
              key={f.id}
              onClick={irParaDetalhes}
              onKeyDown={aoPressionarTecla}
              tabIndex={0}
              role="link"
              aria-label={`Ver detalhes de ${f.nomeCompleto}`}
              className="cursor-pointer border-t border-border transition-colors duration-150 hover:bg-surface-alt focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salvia-500 focus-visible:ring-inset"
            >
              <td className="p-4 text-ink">
                <div className="flex items-center gap-3">
                  <IniciaisFuncionario nome={f.nomeCompleto} />
                  <span>{f.nomeCompleto}</span>
                  {f.desligado ? (
                    <span className="rounded-pa-full border border-border px-2 py-0.5 text-caption text-ink-muted">Desligado</span>
                  ) : f.afastado ? (
                    <span className="rounded-pa-full bg-areia-100 px-2 py-0.5 text-caption text-areia-700 dark:bg-areia-900 dark:text-areia-200">
                      Afastado
                    </span>
                  ) : (
                    f.incompleto && (
                      <span className="rounded-pa-full bg-amber-50 px-2 py-0.5 text-caption text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                        Cadastro incompleto
                      </span>
                    )
                  )}
                </div>
              </td>
              <td className="p-4 text-ink">{f.cargo || "-"}</td>
              <td className="p-4">
                <BadgeStatus status={f.statusDocumentacao} />
              </td>
              <td className="p-4 text-right" onClick={pararPropagacao}>
                <div className="flex items-center justify-end gap-3">
                  <Link
                    href={`/empresa/funcionarios/${f.id}/editar`}
                    className="text-salvia-600 hover:text-salvia-700 dark:text-salvia-300 dark:hover:text-salvia-200 hover:underline"
                  >
                    Editar
                  </Link>
                  <ExcluirFuncionarioButton funcionarioId={f.id} nomeFuncionario={f.nomeCompleto} />
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
