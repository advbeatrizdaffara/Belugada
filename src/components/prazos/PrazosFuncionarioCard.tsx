"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { calcularExperiencia, EXPERIENCIA_MAX_DIAS } from "@/lib/prazos";
import { dataIsoParaUtc, formatarDataCurta, hojeEmBrasilia } from "@/lib/formatadores";

export interface PrazosFuncionarioIniciais {
  /** Datas em "AAAA-MM-DD" ("" = vazio). */
  dataAdmissao: string;
  experienciaDias1: number | null;
  experienciaDias2: number | null;
  experienciaEncerrada: boolean;
  bancoHorasInicio: string;
  bancoHorasFim: string;
  dataDesligamento: string;
}

interface Props {
  funcionarioId: string;
  iniciais: PrazosFuncionarioIniciais;
  padraoEmpresa: { experienciaDias1: number; experienciaDias2: number; bancoHorasFim: string };
}

function numeroOuNull(texto: string): number | null {
  return texto.trim() === "" ? null : Number(texto);
}

export function PrazosFuncionarioCard({ funcionarioId, iniciais, padraoEmpresa }: Props) {
  const router = useRouter();
  const [dias1, setDias1] = useState(iniciais.experienciaDias1?.toString() ?? "");
  const [dias2, setDias2] = useState(iniciais.experienciaDias2?.toString() ?? "");
  const [encerrada, setEncerrada] = useState(iniciais.experienciaEncerrada);
  const [bancoInicio, setBancoInicio] = useState(iniciais.bancoHorasInicio);
  const [bancoFim, setBancoFim] = useState(iniciais.bancoHorasFim);
  const [desligamento, setDesligamento] = useState(iniciais.dataDesligamento);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const d1 = numeroOuNull(dias1) ?? padraoEmpresa.experienciaDias1;
  const d2 = numeroOuNull(dias2) ?? padraoEmpresa.experienciaDias2;
  const admissao = dataIsoParaUtc(iniciais.dataAdmissao);
  const experiencia = admissao && Number.isFinite(d1) && Number.isFinite(d2) ? calcularExperiencia(admissao, d1, d2) : null;
  const desligado = !!iniciais.dataDesligamento;

  async function salvar(sobrescrever: Partial<{ dataDesligamento: string }> = {}) {
    setSalvando(true);
    setErros({});
    setMensagem(null);
    const corpo = {
      experienciaDias1: numeroOuNull(dias1),
      experienciaDias2: numeroOuNull(dias2),
      experienciaEncerrada: encerrada,
      bancoHorasInicio: bancoInicio || null,
      bancoHorasFim: bancoFim || null,
      // só os botões de desligar/reativar mudam isto; "Salvar prazos" mantém o que está salvo
      dataDesligamento: (sobrescrever.dataDesligamento ?? iniciais.dataDesligamento) || null,
    };
    const res = await fetch(`/api/empresa/funcionarios/${funcionarioId}/prazos`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSalvando(false);

    if (!res?.ok) {
      const porCampo: Record<string, string> = data?.camposInvalidos ?? {};
      setErros(porCampo);
      // erro de campo já aparece embaixo do campo; aqui só o que não tem lugar
      if (Object.keys(porCampo).length === 0) {
        setMensagem({ tipo: "erro", texto: data?.error || "Não foi possível salvar. Tente de novo." });
      }
      return;
    }
    if (sobrescrever.dataDesligamento !== undefined) setDesligamento(sobrescrever.dataDesligamento);
    setMensagem({ tipo: "ok", texto: "Prazos salvos." });
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Prazos</CardTitle>
        <CardDescription>
          {desligado
            ? `Desligado(a) em ${formatarDataCurta(dataIsoParaUtc(iniciais.dataDesligamento)!)}. Não aparece no lote nem gera alertas.`
            : "Experiência e banco de horas geram avisos no site e por e-mail."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <fieldset className="space-y-3" disabled={desligado}>
          <legend className="text-label font-semibold text-ink">Contrato de experiência</legend>
          {!admissao ? (
            <p className="text-body-sm text-ink-muted">Preencha a data de admissão no cadastro para calcular a experiência.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="1º período (dias)"
                  type="number"
                  min={0}
                  max={EXPERIENCIA_MAX_DIAS}
                  inputMode="numeric"
                  value={dias1}
                  onChange={(e) => setDias1(e.target.value)}
                  placeholder={`Padrão: ${padraoEmpresa.experienciaDias1}`}
                  error={erros.experienciaDias1}
                />
                <Input
                  label="2º período (dias)"
                  type="number"
                  min={0}
                  max={EXPERIENCIA_MAX_DIAS}
                  inputMode="numeric"
                  value={dias2}
                  onChange={(e) => setDias2(e.target.value)}
                  placeholder={`Padrão: ${padraoEmpresa.experienciaDias2}`}
                  error={erros.experienciaDias2}
                />
              </div>
              <p className="text-caption text-ink-muted">
                Em branco usa o padrão da empresa ({padraoEmpresa.experienciaDias1} + {padraoEmpresa.experienciaDias2}).
                O dia da admissão conta como o 1º dia.
              </p>
              {experiencia && !encerrada && (
                <p className="text-body-sm text-ink">
                  {d2 > 0 && <>1º período até <strong>{formatarDataCurta(experiencia.fimPrimeiro)}</strong> · </>}
                  Fim da experiência em <strong>{formatarDataCurta(experiencia.fim)}</strong>
                </p>
              )}
              {d1 === 0 && <p className="text-body-sm text-ink-muted">Sem contrato de experiência.</p>}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id={`exp-encerrada-${funcionarioId}`}
                  checked={encerrada}
                  onChange={(e) => setEncerrada(e.target.checked)}
                  className="accent-salvia-600"
                />
                <label htmlFor={`exp-encerrada-${funcionarioId}`} className="text-body-sm text-ink">
                  Experiência encerrada (efetivado ou sem experiência): parar os avisos
                </label>
              </div>
            </>
          )}
        </fieldset>

        <fieldset className="space-y-3" disabled={desligado}>
          <legend className="text-label font-semibold text-ink">Banco de horas individual</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Início do acordo"
              type="date"
              value={bancoInicio}
              onChange={(e) => setBancoInicio(e.target.value)}
              error={erros.bancoHorasInicio}
            />
            <Input
              label="Fim do acordo"
              type="date"
              value={bancoFim}
              onChange={(e) => setBancoFim(e.target.value)}
              error={erros.bancoHorasFim}
            />
          </div>
          <p className="text-caption text-ink-muted">
            {padraoEmpresa.bancoHorasFim
              ? `Em branco vale o banco de horas da empresa, até ${formatarDataCurta(dataIsoParaUtc(padraoEmpresa.bancoHorasFim)!)}.`
              : "Em branco, sem banco de horas para este funcionário."}{" "}
            Acordo individual escrito vale por até 6 meses.
          </p>
        </fieldset>

        {mensagem && (
          <p
            role={mensagem.tipo === "erro" ? "alert" : "status"}
            className={`text-body-sm ${mensagem.tipo === "erro" ? "text-red-600 dark:text-red-400" : "text-green-700 dark:text-green-400"}`}
          >
            {mensagem.texto}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          {!desligado && (
            <Button variant="primary" className="text-body-sm" onClick={() => salvar()} loading={salvando}>
              Salvar prazos
            </Button>
          )}
          {desligado ? (
            <Button
              variant="secondary"
              className="text-body-sm"
              onClick={() => salvar({ dataDesligamento: "" })}
              loading={salvando}
            >
              Reativar funcionário
            </Button>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <Input
                label="Data do desligamento"
                type="date"
                value={desligamento}
                onChange={(e) => setDesligamento(e.target.value)}
                error={erros.dataDesligamento}
              />
              <Button
                variant="secondary"
                className="shrink-0 text-body-sm"
                onClick={() => salvar({ dataDesligamento: desligamento || hojeEmBrasilia() })}
                disabled={salvando}
              >
                Marcar como desligado
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
