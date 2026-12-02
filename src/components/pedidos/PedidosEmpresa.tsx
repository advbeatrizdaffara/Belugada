"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { StatusPedido } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { CLASSES_STATUS_PEDIDO, LIMITES_PEDIDO, ROTULOS_STATUS_PEDIDO } from "@/lib/pedidos";

export interface PedidoResumo {
  id: string;
  titulo: string;
  descricao: string;
  status: StatusPedido;
  resposta: string | null;
  criadoEm: string; // já formatado
  /** Só nos pedidos de contrato */
  parteNome?: string | null;
  prazoDesejado?: string | null; // já formatado
}

const TEXTOS = {
  TRABALHISTA: {
    novoDescricao: "A assessoria jurídica prepara o documento e ele aparece na pasta certa para a sua empresa.",
    pergunta: "Qual documento você precisa?",
    exemploTitulo: "Ex.: aditivo de jornada 6x1",
    exemploCaso:
      "Para quem é, a partir de quando, o que muda. Ex.: setor de vendas passa a trabalhar de segunda a sábado a partir de 01/02.",
  },
  CIVEL: {
    novoDescricao:
      "Para casos que nenhum modelo cobre. A assessoria prepara o contrato e ele aparece em Novo contrato, na pasta só da sua empresa.",
    pergunta: "Que contrato você precisa?",
    exemploTitulo: "Ex.: manutenção de fornos com atendimento de emergência",
    exemploCaso:
      "O que o contrato precisa resolver, valores combinados, prazos, multas. Ex.: atendimento em até 4 horas, inclusive aos domingos.",
  },
} as const;

export function PedidosEmpresa({
  pedidos,
  natureza = "TRABALHISTA",
}: {
  pedidos: PedidoResumo[];
  natureza?: "TRABALHISTA" | "CIVEL";
}) {
  const router = useRouter();
  const textos = TEXTOS[natureza];
  const civel = natureza === "CIVEL";
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [parteNome, setParteNome] = useState("");
  const [prazoDesejado, setPrazoDesejado] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [cancelando, setCancelando] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErros({});
    setErro("");
    setEnviado(false);
    setEnviando(true);
    const res = await fetch("/api/empresa/pedidos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titulo, descricao, natureza, parteNome, prazoDesejado }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnviando(false);
    if (!res?.ok) {
      setErros(data?.campos ?? {});
      if (!data?.campos) setErro(data?.error || "Não foi possível enviar o pedido. Tente de novo.");
      return;
    }
    setTitulo("");
    setDescricao("");
    setParteNome("");
    setPrazoDesejado("");
    setEnviado(true);
    router.refresh();
  }

  async function cancelar(p: PedidoResumo) {
    if (!confirm(`Cancelar o pedido "${p.titulo}"?`)) return;
    setCancelando(p.id);
    const res = await fetch(`/api/empresa/pedidos/${p.id}`, { method: "DELETE" }).catch(() => null);
    setCancelando(null);
    if (!res?.ok) {
      const data = await res?.json().catch(() => ({}));
      setErro(data?.error || "Não foi possível cancelar. Tente de novo.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Novo pedido</CardTitle>
          <CardDescription>
            {textos.novoDescricao}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={enviar} className="space-y-4" noValidate>
            <div>
              <label htmlFor="pedido-titulo" className="label">
                {textos.pergunta}
              </label>
              <input
                id="pedido-titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                maxLength={LIMITES_PEDIDO.titulo}
                placeholder={textos.exemploTitulo}
                aria-invalid={!!erros.titulo}
                aria-describedby={erros.titulo ? "pedido-titulo-erro" : undefined}
                className="input"
              />
              {erros.titulo && (
                <p id="pedido-titulo-erro" className="mt-1 text-caption text-red-600 dark:text-red-400">
                  {erros.titulo}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="pedido-descricao" className="label">
                Conte o caso
              </label>
              <textarea
                id="pedido-descricao"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                rows={5}
                maxLength={LIMITES_PEDIDO.descricao}
                placeholder={textos.exemploCaso}
                aria-invalid={!!erros.descricao}
                aria-describedby={erros.descricao ? "pedido-descricao-erro" : undefined}
                className="input resize-y"
              />
              {erros.descricao && (
                <p id="pedido-descricao-erro" className="mt-1 text-caption text-red-600 dark:text-red-400">
                  {erros.descricao}
                </p>
              )}
            </div>
            {civel && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pedido-parte" className="label">
                    Com quem é o contrato (opcional)
                  </label>
                  <input
                    id="pedido-parte"
                    value={parteNome}
                    onChange={(e) => setParteNome(e.target.value)}
                    maxLength={LIMITES_PEDIDO.titulo}
                    placeholder="Nome do cliente, prestador ou fornecedor"
                    aria-invalid={!!erros.parteNome}
                    className="input"
                  />
                  {erros.parteNome && <p className="mt-1 text-caption text-red-600 dark:text-red-400">{erros.parteNome}</p>}
                </div>
                <div>
                  <label htmlFor="pedido-prazo" className="label">
                    Para quando precisa (opcional)
                  </label>
                  <input
                    id="pedido-prazo"
                    type="date"
                    value={prazoDesejado}
                    onChange={(e) => setPrazoDesejado(e.target.value)}
                    aria-invalid={!!erros.prazoDesejado}
                    className="input"
                  />
                  {erros.prazoDesejado && (
                    <p className="mt-1 text-caption text-red-600 dark:text-red-400">{erros.prazoDesejado}</p>
                  )}
                </div>
              </div>
            )}
            {erro && (
              <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                {erro}
              </p>
            )}
            {enviado && (
              <p role="status" className="text-body-sm text-green-700 dark:text-green-400">
                Pedido enviado. Você acompanha o andamento logo abaixo.
              </p>
            )}
            <Button type="submit" loading={enviando} className="text-body-sm">
              {enviando ? "Enviando..." : "Enviar pedido"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Seus pedidos</CardTitle>
          <CardDescription>{pedidos.length === 0 ? "Nenhum pedido ainda." : `${pedidos.length} pedido(s).`}</CardDescription>
        </CardHeader>
        {pedidos.length > 0 && (
          <CardContent>
            <ul className="divide-y divide-border border-t border-border">
              {pedidos.map((p) => (
                <li key={p.id} className="space-y-2 py-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="flex-1 text-body font-semibold text-ink">{p.titulo}</p>
                    <span className={`rounded-pa-full px-2.5 py-0.5 text-caption font-medium ${CLASSES_STATUS_PEDIDO[p.status]}`}>
                      {ROTULOS_STATUS_PEDIDO[p.status]}
                    </span>
                  </div>
                  {(p.parteNome || p.prazoDesejado) && (
                    <p className="text-caption text-ink-muted">
                      {[p.parteNome && `Com ${p.parteNome}`, p.prazoDesejado && `para ${p.prazoDesejado}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  <p className="whitespace-pre-line text-body-sm text-ink-muted">{p.descricao}</p>
                  {p.resposta && (
                    <p className="border-l-2 border-salvia-400 pl-3 text-body-sm text-ink">
                      <span className="font-semibold">Assessoria: </span>
                      {p.resposta}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-3 text-caption text-ink-muted">
                    <span>Pedido em {p.criadoEm}</span>
                    {p.status === "ABERTO" && (
                      <button
                        onClick={() => cancelar(p)}
                        disabled={cancelando === p.id}
                        className="font-semibold text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                      >
                        {cancelando === p.id ? "Cancelando..." : "Cancelar pedido"}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
