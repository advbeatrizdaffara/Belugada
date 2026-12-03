"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { BadgeStatus } from "@/components/ui/BadgeStatus";
import { CLASSE_LINK, Filtros } from "@/components/dashboard/Filtros";

const MOSTRAR = 6;

export interface LinhaFuncionario {
  id: string;
  nome: string;
  cargo: string | null;
  statusDocumentacao: string;
  pendente: boolean;
}

export function CardFuncionarios({ funcionarios }: { funcionarios: LinhaFuncionario[] }) {
  const [filtro, setFiltro] = useState<"Todos" | "Pendentes">("Todos");
  const filtrados = funcionarios.filter((f) => filtro === "Todos" || f.pendente);

  return (
    <Card id="funcionarios">
      <CardContent className="pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h3 text-ink">Funcionários</h2>
          <Filtros rotulo="Filtrar funcionários" opcoes={["Todos", "Pendentes"] as const} valor={filtro} onChange={setFiltro} />
        </div>
        {filtrados.length === 0 ? (
          <p className="border-t border-border py-4 text-body-sm text-ink-muted">Nenhum funcionário com documentação pendente.</p>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {filtrados.slice(0, MOSTRAR).map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1 basis-48">
                  <Link href={`/empresa/funcionarios/${f.id}`} className={`text-body-sm font-medium ${CLASSE_LINK}`}>
                    {f.nome}
                  </Link>
                  <p className="text-caption text-ink-muted">{f.cargo || "Sem cargo"}</p>
                </div>
                <BadgeStatus status={f.statusDocumentacao} />
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-border pt-3 text-body-sm">
          <Link href="/empresa/funcionarios" className={`font-semibold ${CLASSE_LINK}`}>
            Ver todos os funcionários
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
