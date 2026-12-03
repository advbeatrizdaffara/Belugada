"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { CLASSE_LINK } from "@/components/dashboard/Filtros";
import { contemBusca } from "@/lib/normalizarTexto";

export interface LinhaEmpresa {
  id: string;
  nome: string;
  atendimento: string;
  /** null = empresa de somente modelos. */
  funcionarios: number | null;
  prazos: number | null;
  pedidos: number;
}

export function CardEmpresas({ empresas }: { empresas: LinhaEmpresa[] }) {
  const [busca, setBusca] = useState("");
  const filtradas = empresas.filter((e) => contemBusca(e.nome, busca));

  return (
    <Card id="empresas">
      <CardContent className="pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h3 text-ink">Empresas</h2>
          <BuscaInput value={busca} onChange={setBusca} placeholder="Buscar empresa..." aria-label="Buscar empresa" className="max-w-xs flex-1" />
        </div>
        <div className="max-h-96 overflow-auto">
          <table className="w-full min-w-[34rem] text-left text-body-sm">
            <thead className="sticky top-0 bg-surface-alt">
              <tr>
                {["Empresa", "Atendimento", "Funcionários", "Prazos", "Pedidos"].map((t) => (
                  <th key={t} scope="col" className="px-3 py-2 text-caption font-medium text-ink-muted">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtradas.map((e) => (
                <tr key={e.id} className="border-t border-border text-ink">
                  <td className="px-3 py-3">
                    <Link href={`/admin/empresas/${e.id}`} className={`font-medium ${CLASSE_LINK}`}>
                      {e.nome}
                    </Link>
                  </td>
                  <td className="px-3 py-3">{e.atendimento}</td>
                  <td className="px-3 py-3">{e.funcionarios ?? "–"}</td>
                  <td className="px-3 py-3">{e.prazos ?? "–"}</td>
                  <td className="px-3 py-3">{e.pedidos}</td>
                </tr>
              ))}
              {filtradas.length === 0 && (
                <tr className="border-t border-border">
                  <td colSpan={5} className="px-3 py-3 text-ink-muted">
                    {empresas.length === 0 ? "Nenhuma empresa cadastrada ainda." : "Nenhuma empresa encontrada."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border pt-3 text-body-sm">
          <Link href="/admin/empresas" className={`font-semibold ${CLASSE_LINK}`}>
            Ver todas as empresas, com plano e status
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
