"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FormularioDocumento, type ValoresDocumento } from "@/components/FormularioDocumento";
import { obterCamposDocumento } from "@/lib/schemas/documentoDinamico";
import { hojeEmBrasilia } from "@/lib/formatadores";
import type { ModeloContrato } from "./NovoContrato";

export interface MinutaResumo {
  id: string;
  nome: string;
  geradoEm: string; // já formatado
}

/** Lista as minutas do contrato e gera mais uma (aditivo, notificação, distrato...). */
export function DocumentosContrato({
  contratoId,
  minutas,
  modelos,
  podeGerar,
}: {
  contratoId: string;
  minutas: MinutaResumo[];
  modelos: ModeloContrato[];
  podeGerar: boolean;
}) {
  const router = useRouter();
  const [gerandoNovo, setGerandoNovo] = useState(false);
  const [modeloId, setModeloId] = useState("");
  const [valores, setValores] = useState<ValoresDocumento>({});
  const [dataDoc, setDataDoc] = useState(hojeEmBrasilia());
  const [errosDoc, setErrosDoc] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const modelo = modelos.find((m) => m.id === modeloId);
  const campos = useMemo(() => obterCamposDocumento(modelo?.variaveisDetectadas ?? []), [modelo]);

  async function baixar(m: MinutaResumo) {
    setOcupado(m.id);
    const res = await fetch(`/api/contratos/documentos/${m.id}/download`).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setOcupado(null);
    if (data?.url) window.open(data.url, "_blank");
    else setErro("Não foi possível baixar. Tente de novo.");
  }

  async function gerar() {
    if (!modeloId) return setErro("Escolha o modelo.");
    setErro("");
    setErrosDoc({});
    setOcupado("gerar");
    const res = await fetch(`/api/contratos/${contratoId}/documentos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateId: modeloId, dadosDocumento: valores, dataAssinatura: dataDoc }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setOcupado(null);
    if (!res?.ok) {
      setErrosDoc(data?.camposDocumento ?? {});
      return setErro(data?.error || "Não foi possível gerar. Tente de novo.");
    }
    setGerandoNovo(false);
    setModeloId("");
    setValores({});
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {minutas.length === 0 ? (
        <p className="text-body-sm text-ink-muted">Nenhuma minuta gerada. Contrato cadastrado só para acompanhar os prazos.</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {minutas.map((m) => (
            <li key={m.id} className="flex items-center gap-4 py-3">
              <span aria-hidden="true" className="h-9 w-7 shrink-0 border border-border bg-surface" />
              <div className="min-w-0 flex-1">
                <p className="text-body-sm font-medium text-ink">{m.nome}</p>
                <p className="text-caption text-ink-muted">Gerado em {m.geradoEm}</p>
              </div>
              <button
                onClick={() => baixar(m)}
                disabled={ocupado === m.id}
                className="shrink-0 text-body-sm font-semibold text-salvia-600 hover:underline disabled:opacity-50 dark:text-salvia-300"
              >
                {ocupado === m.id ? "Abrindo..." : "Baixar .docx"}
              </button>
            </li>
          ))}
        </ul>
      )}

      {podeGerar &&
        (gerandoNovo ? (
          <div className="space-y-4 border border-border p-4">
            <div>
              <label htmlFor="minuta-modelo" className="label">
                Modelo
              </label>
              <select
                id="minuta-modelo"
                value={modeloId}
                onChange={(e) => {
                  setModeloId(e.target.value);
                  setValores({});
                }}
                className="input"
              >
                <option value="">Escolha: aditivo, notificação, distrato...</option>
                {modelos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                    {m.liberado ? "" : " (não liberado para a empresa)"}
                  </option>
                ))}
              </select>
            </div>
            {campos.length > 0 && <FormularioDocumento campos={campos} valores={valores} onChange={setValores} erros={errosDoc} />}
            {modelo?.variaveisDetectadas.includes("data_assinatura") && (
              <div className="max-w-xs">
                <label htmlFor="minuta-data" className="label">
                  Data do documento
                </label>
                <input id="minuta-data" type="date" value={dataDoc} onChange={(e) => setDataDoc(e.target.value)} className="input" />
              </div>
            )}
            <div className="flex gap-3">
              <Button className="text-body-sm" loading={ocupado === "gerar"} onClick={gerar}>
                Gerar
              </Button>
              <Button variant="ghost" className="text-body-sm" onClick={() => setGerandoNovo(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" className="text-body-sm" onClick={() => setGerandoNovo(true)}>
            Gerar aditivo ou notificação
          </Button>
        ))}
      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}
    </div>
  );
}
