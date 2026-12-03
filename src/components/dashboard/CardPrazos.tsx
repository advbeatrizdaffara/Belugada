"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { CLASSE_LINK, Filtros } from "@/components/dashboard/Filtros";
import type { LinhaPrazo } from "@/lib/linhasDePrazo";

const MOSTRAR = 6;

function classeSelo(dias: number): string {
  if (dias <= 7) return "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300";
  if (dias <= 15) return "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
  return "bg-surface-alt text-ink-muted";
}

export function CardPrazos({
  itens,
  janelaDias,
  hrefTodos,
  mostrarEmpresa,
  mostrarFiltros,
}: {
  itens: LinhaPrazo[];
  janelaDias: number;
  hrefTodos: string;
  mostrarEmpresa: boolean;
  /** Filtro Trabalhista / Cível (só quando há os dois lados). */
  mostrarFiltros: boolean;
}) {
  const [filtro, setFiltro] = useState<"Todos" | "Trabalhista" | "Cível">("Todos");
  const filtrados = itens.filter(
    (i) => filtro === "Todos" || i.natureza === (filtro === "Cível" ? "CIVEL" : "TRABALHISTA")
  );

  return (
    <Card id="prazos">
      <CardContent className="pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-h3 text-ink">Prazos</h2>
            <p className="text-caption text-ink-muted">Próximos {janelaDias} dias</p>
          </div>
          {mostrarFiltros && (
            <Filtros rotulo="Filtrar prazos" opcoes={["Todos", "Trabalhista", "Cível"] as const} valor={filtro} onChange={setFiltro} />
          )}
        </div>
        {filtrados.length === 0 ? (
          <p className="border-t border-border py-4 text-body-sm text-ink-muted">Nenhum prazo nos próximos {janelaDias} dias.</p>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {filtrados.slice(0, MOSTRAR).map((i) => (
              <li key={i.chave} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-body-sm font-semibold text-ink">{i.titulo}</p>
                  <p className="text-body-sm">
                    <Link href={i.href} className={CLASSE_LINK}>
                      {i.quem}
                    </Link>
                    {mostrarEmpresa && <span className="text-ink-muted"> · {i.empresa}</span>}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`rounded-pa-full px-2.5 py-0.5 text-caption font-medium ${classeSelo(i.diasRestantes)}`}>{i.quando}</span>
                  <span className="text-caption text-ink-muted">{i.data}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-border pt-3 text-body-sm">
          <Link href={hrefTodos} className={`font-semibold ${CLASSE_LINK}`}>
            Ver todos os prazos{filtrados.length > MOSTRAR ? ` (${itens.length})` : ""}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
