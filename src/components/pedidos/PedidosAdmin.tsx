"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { StatusPedido } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { CLASSES_STATUS_PEDIDO, LIMITES_PEDIDO, ROTULOS_STATUS_PEDIDO, STATUS_PEDIDO } from "@/lib/pedidos";

export interface PedidoAdmin {
  id: string;
  titulo: string;
  descricao: string;
  status: StatusPedido;
  resposta: string | null;
  criadoEm: string;
  empresaId: string;
  empresaNome: string;
  natureza: "TRABALHISTA" | "CIVEL";
  parteNome?: string | null;
  prazoDesejado?: string | null;
}

const ABAS: { id: "abertos" | "concluidos"; rotulo: string; status: StatusPedido[] }[] = [
  { id: "abertos", rotulo: "Em aberto", status: ["ABERTO", "EM_ANDAMENTO"] },
  { id: "concluidos", rotulo: "Concluídos e cancelados", status: ["CONCLUIDO", "CANCELADO"] },
];

function LinhaPedido({ p }: { p: PedidoAdmin }) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusPedido>(p.status);
  const [resposta, setResposta] = useState(p.resposta ?? "");
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const mudou = status !== p.status || resposta.trim() !== (p.resposta ?? "");

  async function salvar() {
    setSalvando(true);
    setMensagem(null);
    const res = await fetch(`/api/admin/pedidos/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, resposta }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSalvando(false);
    if (!res?.ok) return setMensagem({ tipo: "erro", texto: data?.error || "Não foi possível salvar." });
    setMensagem({ tipo: "ok", texto: "Salvo. A empresa vê o andamento no painel dela." });
    router.refresh();
  }

  return (
    <li className="grid gap-4 py-5 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-body font-semibold text-ink">{p.titulo}</p>
          <span className={`rounded-pa-full px-2.5 py-0.5 text-caption font-medium ${CLASSES_STATUS_PEDIDO[p.status]}`}>
            {ROTULOS_STATUS_PEDIDO[p.status]}
          </span>
        </div>
        <p className="text-caption text-ink-muted">
          {p.empresaNome} · {p.criadoEm}
          {p.parteNome && ` · com ${p.parteNome}`}
          {p.prazoDesejado && ` · para ${p.prazoDesejado}`}
        </p>
        <p className="whitespace-pre-line text-body-sm text-ink">{p.descricao}</p>
        <Link
          href={`/admin/empresas/${p.empresaId}?aba=documentos${p.natureza === "CIVEL" ? "&natureza=CIVEL" : ""}`}
          className="inline-block text-body-sm font-semibold text-salvia-600 hover:underline dark:text-salvia-300"
        >
          Abrir documentos do cliente →
        </Link>
      </div>
      <div className="space-y-2">
        <label htmlFor={`status-${p.id}`} className="label">
          Andamento
        </label>
        <select id={`status-${p.id}`} value={status} onChange={(e) => setStatus(e.target.value as StatusPedido)} className="input">
          {STATUS_PEDIDO.map((s) => (
            <option key={s} value={s}>
              {ROTULOS_STATUS_PEDIDO[s]}
            </option>
          ))}
        </select>
        <label htmlFor={`resposta-${p.id}`} className="label">
          Resposta para a empresa (opcional)
        </label>
        <textarea
          id={`resposta-${p.id}`}
          value={resposta}
          onChange={(e) => setResposta(e.target.value)}
          rows={3}
          maxLength={LIMITES_PEDIDO.resposta}
          placeholder="Ex.: documento disponível na pasta Avulsos."
          className="input resize-y"
        />
        <Button className="w-full text-body-sm" onClick={salvar} disabled={!mudou} loading={salvando}>
          {salvando ? "Salvando..." : "Salvar"}
        </Button>
        {mensagem && (
          <p
            role={mensagem.tipo === "erro" ? "alert" : "status"}
            className={`text-caption ${mensagem.tipo === "erro" ? "text-red-600 dark:text-red-400" : "text-green-700 dark:text-green-400"}`}
          >
            {mensagem.texto}
          </p>
        )}
      </div>
    </li>
  );
}

export function PedidosAdmin({ pedidos }: { pedidos: PedidoAdmin[] }) {
  const [aba, setAba] = useState<(typeof ABAS)[number]["id"]>("abertos");
  const atual = ABAS.find((a) => a.id === aba)!;
  const lista = pedidos.filter((p) => atual.status.includes(p.status));

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Situação dos pedidos" className="flex gap-6 border-b border-border">
        {ABAS.map((a) => {
          const total = pedidos.filter((p) => a.status.includes(p.status)).length;
          return (
            <button
              key={a.id}
              role="tab"
              aria-selected={aba === a.id}
              onClick={() => setAba(a.id)}
              className={`-mb-px border-b-2 pb-2 text-body-sm font-semibold transition-colors ${
                aba === a.id ? "border-salvia-600 text-ink dark:border-salvia-300" : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {a.rotulo} <span className="font-normal">({total})</span>
            </button>
          );
        })}
      </div>
      <Card>
        <CardContent className="pt-1">
          {lista.length === 0 ? (
            <p className="py-10 text-center text-body-sm text-ink-muted">
              {aba === "abertos" ? "Nenhum pedido em aberto." : "Nenhum pedido concluído ou cancelado."}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {lista.map((p) => (
                <LinhaPedido key={`${p.id}-${p.status}-${p.resposta ?? ""}`} p={p} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
