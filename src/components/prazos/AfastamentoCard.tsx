"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MOTIVOS_AFASTAMENTO, LIMITE_MOTIVO_AFASTAMENTO } from "@/lib/afastamento";
import { dataIsoParaUtc, formatarDataCurta, hojeEmBrasilia } from "@/lib/formatadores";

interface Props {
  funcionarioId: string;
  /** Datas "AAAA-MM-DD" ou "" ; motivo "" = não afastado. */
  atual: { afastadoDesde: string; retornoPrevisto: string; motivo: string };
}

export function AfastamentoCard({ funcionarioId, atual }: Props) {
  const router = useRouter();
  const afastado = !!atual.afastadoDesde;
  const motivoConhecido = MOTIVOS_AFASTAMENTO.includes(atual.motivo);
  const [editando, setEditando] = useState(false);
  const [motivoLista, setMotivoLista] = useState(atual.motivo ? (motivoConhecido ? atual.motivo : "Outro") : MOTIVOS_AFASTAMENTO[0]);
  const [motivoOutro, setMotivoOutro] = useState(atual.motivo && !motivoConhecido ? atual.motivo : "");
  const [desde, setDesde] = useState(atual.afastadoDesde || hojeEmBrasilia());
  const [retorno, setRetorno] = useState(atual.retornoPrevisto);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState<"salvar" | "encerrar" | null>(null);
  const url = `/api/empresa/funcionarios/${funcionarioId}/afastamento`;
  const formulario = !afastado || editando;

  async function salvar() {
    setOcupado("salvar");
    setErros({});
    setErro("");
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        motivo: motivoLista === "Outro" ? motivoOutro : motivoLista,
        afastadoDesde: desde,
        retornoPrevisto: retorno || null,
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setOcupado(null);
    if (!res?.ok) {
      const campos: Record<string, string> = data?.camposInvalidos ?? {};
      setErros(campos);
      if (Object.keys(campos).length === 0) setErro(data?.error || "Não foi possível salvar.");
      return;
    }
    setEditando(false);
    router.refresh();
  }

  async function encerrar() {
    if (!confirm("Encerrar o afastamento? Use quando a pessoa já voltou ao trabalho.")) return;
    setOcupado("encerrar");
    setErro("");
    const res = await fetch(url, { method: "DELETE" }).catch(() => null);
    setOcupado(null);
    if (!res?.ok) return setErro("Não foi possível encerrar. Tente de novo.");
    router.refresh();
  }

  const data = (iso: string) => (iso ? formatarDataCurta(dataIsoParaUtc(iso)!) : "");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Afastamento</CardTitle>
        <CardDescription>
          {afastado
            ? `Contrato suspenso desde ${data(atual.afastadoDesde)} · ${atual.motivo}.`
            : "Registre afastamentos (INSS, licenças, suspensão) para lembrar do retorno."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {afastado && !editando && (
          <p className="text-body-sm text-ink">
            {atual.retornoPrevisto ? (
              <>
                Retorno previsto em <strong className="font-semibold">{data(atual.retornoPrevisto)}</strong>. O lembrete
                aparece no Vencendo 15, 7 e 1 dia antes.
              </>
            ) : (
              "Sem data de retorno definida. Preencha quando souber, para receber o lembrete."
            )}
          </p>
        )}

        {formulario && (
          <div className="space-y-3">
            <div>
              <label htmlFor="afastamento-motivo" className="label">
                Motivo
              </label>
              <select id="afastamento-motivo" value={motivoLista} onChange={(e) => setMotivoLista(e.target.value)} className="input">
                {MOTIVOS_AFASTAMENTO.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            {motivoLista === "Outro" && (
              <Input
                label="Descreva o motivo"
                value={motivoOutro}
                onChange={(e) => setMotivoOutro(e.target.value)}
                maxLength={LIMITE_MOTIVO_AFASTAMENTO}
                error={erros.motivo}
              />
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Afastado desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} error={erros.afastadoDesde} />
              <Input label="Retorno previsto" type="date" value={retorno} onChange={(e) => setRetorno(e.target.value)} error={erros.retornoPrevisto} />
            </div>
            <p className="text-caption text-ink-muted">O retorno pode ficar em branco se ainda não houver data (ex.: aguardando perícia).</p>
          </div>
        )}

        {erro && (
          <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
            {erro}
          </p>
        )}

        <div className="flex flex-wrap gap-3 border-t border-border pt-4">
          {formulario ? (
            <>
              <Button className="text-body-sm" onClick={salvar} loading={ocupado === "salvar"}>
                {afastado ? "Salvar alterações" : "Registrar afastamento"}
              </Button>
              {editando && (
                <Button variant="ghost" className="text-body-sm" onClick={() => setEditando(false)}>
                  Cancelar
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="secondary" className="text-body-sm" onClick={() => setEditando(true)}>
                Alterar datas ou motivo
              </Button>
              <Button className="text-body-sm" onClick={encerrar} loading={ocupado === "encerrar"}>
                Encerrar afastamento (voltou)
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
