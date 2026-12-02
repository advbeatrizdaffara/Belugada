"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SituacaoContrato } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { hojeEmBrasilia } from "@/lib/formatadores";

type Acao = "assinar" | "encerrar" | "rescindir";

const TEXTOS: Record<Acao, { titulo: string; botao: string; rotuloData: string }> = {
  assinar: { titulo: "Marcar como assinado", botao: "Confirmar assinatura", rotuloData: "Assinado em" },
  encerrar: { titulo: "Encerrar contrato", botao: "Encerrar", rotuloData: "Encerrado em" },
  rescindir: { titulo: "Registrar rescisão", botao: "Registrar rescisão", rotuloData: "Rescindido em" },
};

/** Muda a situação do contrato e exclui. */
export function AcoesContrato({
  contratoId,
  situacao,
  hrefDepoisDeExcluir,
}: {
  contratoId: string;
  situacao: SituacaoContrato;
  hrefDepoisDeExcluir: string;
}) {
  const router = useRouter();
  const [aberta, setAberta] = useState<Acao | null>(null);
  const [data, setData] = useState(hojeEmBrasilia());
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");

  async function executar(acao: Acao | "reativar") {
    setErro("");
    setOcupado(acao);
    const res = await fetch(`/api/contratos/${contratoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acao, data }),
    }).catch(() => null);
    setOcupado(null);
    if (!res?.ok) {
      const d = await res?.json().catch(() => ({}));
      return setErro(d?.error || "Não foi possível salvar. Tente de novo.");
    }
    setAberta(null);
    router.refresh();
  }

  async function excluir() {
    if (!confirm("Excluir este contrato e as minutas geradas? Não dá para desfazer.")) return;
    setErro("");
    setOcupado("excluir");
    const res = await fetch(`/api/contratos/${contratoId}`, { method: "DELETE" }).catch(() => null);
    setOcupado(null);
    if (!res?.ok) return setErro("Não foi possível excluir. Tente de novo.");
    router.push(hrefDepoisDeExcluir);
    router.refresh();
  }

  const disponiveis: Acao[] =
    situacao === "RASCUNHO" ? ["assinar"] : situacao === "VIGENTE" ? ["encerrar", "rescindir"] : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {disponiveis.map((a) => (
          <Button
            key={a}
            variant={a === "assinar" ? "primary" : "secondary"}
            className="text-body-sm"
            aria-expanded={aberta === a}
            onClick={() => setAberta(aberta === a ? null : a)}
          >
            {TEXTOS[a].titulo}
          </Button>
        ))}
        {(situacao === "ENCERRADO" || situacao === "RESCINDIDO") && (
          <Button variant="secondary" className="text-body-sm" loading={ocupado === "reativar"} onClick={() => executar("reativar")}>
            Voltar a vigente
          </Button>
        )}
        <Button variant="ghost" className="text-body-sm text-red-700 dark:text-red-300" loading={ocupado === "excluir"} onClick={excluir}>
          Excluir contrato
        </Button>
      </div>

      {aberta && (
        <div className="flex flex-wrap items-end gap-3 border border-border p-4">
          <div>
            <label htmlFor="acao-data" className="label">
              {TEXTOS[aberta].rotuloData}
            </label>
            <input id="acao-data" type="date" value={data} onChange={(e) => setData(e.target.value)} className="input" />
          </div>
          <Button className="text-body-sm" loading={ocupado === aberta} onClick={() => executar(aberta)}>
            {TEXTOS[aberta].botao}
          </Button>
          <Button variant="ghost" className="text-body-sm" onClick={() => setAberta(null)}>
            Cancelar
          </Button>
          {aberta === "assinar" && (
            <p className="basis-full text-caption text-ink-muted">A partir daqui o contrato fica vigente e os lembretes passam a valer.</p>
          )}
        </div>
      )}
      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}
    </div>
  );
}
