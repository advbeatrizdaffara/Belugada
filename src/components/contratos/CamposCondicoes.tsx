"use client";

import { Input } from "@/components/ui/Input";
import { ChaveLiga } from "@/components/FuncionalidadesEmpresa";
import { fimPorMeses, INDICES_REAJUSTE, PERIODICIDADES, ROTULOS_PERIODICIDADE } from "@/lib/contratos";
import { dataIso, diasAte, prazosDoContrato, ROTULOS_PRAZO } from "@/lib/prazos";
import { dataIsoParaUtc, formatarDataCurta, hojeEmBrasilia } from "@/lib/formatadores";

export interface CondicoesForm {
  objeto: string;
  valor: string;
  periodicidade: string;
  formaPagamento: string;
  inicioVigencia: string;
  /** meses ("12"), "indeterminado" ou "data" (fim escolhido à mão) */
  duracao: string;
  fimVigencia: string;
  renovacaoAutomatica: boolean;
  avisoPrevioDias: string;
  indiceReajuste: string;
  multaRescisao: string;
  responsavel: string;
  observacoes: string;
}

export const CONDICOES_VAZIAS: CondicoesForm = {
  objeto: "",
  valor: "",
  periodicidade: "MENSAL",
  formaPagamento: "",
  inicioVigencia: "",
  duracao: "12",
  fimVigencia: "",
  renovacaoAutomatica: false,
  avisoPrevioDias: "30",
  indiceReajuste: "",
  multaRescisao: "",
  responsavel: "",
  observacoes: "",
};

const DURACOES = [
  { valor: "1", rotulo: "1 mês" },
  { valor: "3", rotulo: "3 meses" },
  { valor: "6", rotulo: "6 meses" },
  { valor: "12", rotulo: "12 meses" },
  { valor: "24", rotulo: "24 meses" },
  { valor: "36", rotulo: "36 meses" },
  { valor: "indeterminado", rotulo: "Prazo indeterminado" },
  { valor: "data", rotulo: "Escolher a data de fim" },
];

/** Fim da vigência que vai para o servidor ("" = indeterminado). */
export function fimCalculado(c: CondicoesForm): string {
  if (c.duracao === "indeterminado") return "";
  if (c.duracao === "data") return c.fimVigencia;
  const inicio = dataIsoParaUtc(c.inicioVigencia);
  return inicio ? dataIso(fimPorMeses(inicio, Number(c.duracao))) : "";
}

/** Corpo "condicoes" das rotas /api/contratos. */
export function condicoesParaEnvio(c: CondicoesForm) {
  const fim = fimCalculado(c);
  return {
    objeto: c.objeto,
    valor: c.valor,
    periodicidade: c.valor ? c.periodicidade : "",
    formaPagamento: c.formaPagamento,
    inicioVigencia: c.inicioVigencia,
    fimVigencia: fim,
    renovacaoAutomatica: !!fim && c.renovacaoAutomatica,
    avisoPrevioDias: !!fim && c.renovacaoAutomatica ? c.avisoPrevioDias : "",
    indiceReajuste: c.indiceReajuste,
    multaRescisao: c.multaRescisao,
    responsavel: c.responsavel,
    observacoes: c.observacoes,
  };
}

/** Valores do banco → formulário (edição). */
export function condicoesDoBanco(c: {
  objeto: string;
  valor: number | null;
  periodicidade: string | null;
  formaPagamento: string | null;
  inicioVigencia: string | null; // AAAA-MM-DD
  fimVigencia: string | null;
  renovacaoAutomatica: boolean;
  avisoPrevioDias: number | null;
  indiceReajuste: string | null;
  multaRescisao: string | null;
  responsavel: string | null;
  observacoes: string | null;
}): CondicoesForm {
  let duracao = "indeterminado";
  if (c.fimVigencia) {
    duracao = "data";
    const inicio = c.inicioVigencia ? dataIsoParaUtc(c.inicioVigencia) : null;
    if (inicio) {
      const exato = DURACOES.find((d) => /^\d+$/.test(d.valor) && dataIso(fimPorMeses(inicio, Number(d.valor))) === c.fimVigencia);
      if (exato) duracao = exato.valor;
    }
  }
  return {
    objeto: c.objeto,
    valor: c.valor === null ? "" : String(c.valor),
    periodicidade: c.periodicidade ?? "MENSAL",
    formaPagamento: c.formaPagamento ?? "",
    inicioVigencia: c.inicioVigencia ?? "",
    duracao,
    fimVigencia: c.fimVigencia ?? "",
    renovacaoAutomatica: c.renovacaoAutomatica,
    avisoPrevioDias: c.avisoPrevioDias === null ? "30" : String(c.avisoPrevioDias),
    indiceReajuste: c.indiceReajuste ?? "",
    multaRescisao: c.multaRescisao ?? "",
    responsavel: c.responsavel ?? "",
    observacoes: c.observacoes ?? "",
  };
}

function PreviaLembretes({ c }: { c: CondicoesForm }) {
  const fim = fimCalculado(c);
  const hoje = dataIsoParaUtc(hojeEmBrasilia())!;
  const prazos = prazosDoContrato(
    {
      id: "previa",
      situacao: "VIGENTE",
      inicioVigencia: dataIsoParaUtc(c.inicioVigencia),
      fimVigencia: dataIsoParaUtc(fim),
      renovacaoAutomatica: !!fim && c.renovacaoAutomatica,
      avisoPrevioDias: c.avisoPrevioDias ? Number(c.avisoPrevioDias) : null,
      indiceReajuste: c.indiceReajuste || null,
    },
    hoje
  ).sort((a, b) => a.data.getTime() - b.data.getTime());

  return (
    <div className="border border-border bg-surface-alt p-4">
      <p className="text-body-sm font-semibold text-ink">Lembretes que este contrato vai gerar</p>
      {prazos.length === 0 ? (
        <p className="mt-1 text-body-sm text-ink-muted">
          {c.inicioVigencia ? "Nenhum: sem data de fim e sem reajuste." : "Informe o início da vigência para ver as datas."}
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5 text-body-sm">
          {prazos.map((p) => (
            <li key={p.chave} className="flex justify-between gap-4">
              <span className="text-ink">{ROTULOS_PRAZO[p.tipo]}</span>
              <span className="shrink-0 font-semibold tabular-nums text-ink">
                {formatarDataCurta(p.data)}
                {diasAte(p.data, hoje) < 0 && <span className="ml-1 font-normal text-ink-muted">(já passou)</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-caption text-ink-muted">
        Aparecem no Vencendo e no e-mail diário 30, 15 e 7 dias antes, quando o contrato estiver assinado.
      </p>
    </div>
  );
}

/** Campos das condições do contrato. Controlado: quem usa guarda o estado. */
export function CamposCondicoes({
  valores,
  onChange,
  erros = {},
  mostrarLembretes,
}: {
  valores: CondicoesForm;
  onChange: (v: CondicoesForm) => void;
  erros?: Record<string, string>;
  /** Só com a gestão de contratos contratada. */
  mostrarLembretes: boolean;
}) {
  const c = valores;
  const set = <K extends keyof CondicoesForm>(campo: K, valor: CondicoesForm[K]) => onChange({ ...c, [campo]: valor });
  const temFim = c.duracao !== "indeterminado";
  const fim = fimCalculado(c);

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="contrato-objeto" className="label">
          Objeto do contrato
        </label>
        <textarea
          id="contrato-objeto"
          rows={2}
          value={c.objeto}
          onChange={(e) => set("objeto", e.target.value)}
          placeholder="Ex.: limpeza diária da loja e da área de produção, de segunda a sábado"
          aria-invalid={!!erros.objeto}
          className="input resize-y"
        />
        {erros.objeto && <p className="mt-1 text-caption text-red-600 dark:text-red-400">{erros.objeto}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Valor (R$)" type="number" step="0.01" min="0" value={c.valor} onChange={(e) => set("valor", e.target.value)} error={erros.valor} />
        <div>
          <label htmlFor="contrato-periodicidade" className="label">
            Periodicidade
          </label>
          <select id="contrato-periodicidade" value={c.periodicidade} onChange={(e) => set("periodicidade", e.target.value)} className="input">
            {PERIODICIDADES.map((p) => (
              <option key={p} value={p}>
                {ROTULOS_PERIODICIDADE[p]}
              </option>
            ))}
          </select>
        </div>
        <Input label="Forma de pagamento" value={c.formaPagamento} onChange={(e) => set("formaPagamento", e.target.value)} placeholder="Ex.: todo dia 10, boleto" error={erros.formaPagamento} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Início da vigência" type="date" value={c.inicioVigencia} onChange={(e) => set("inicioVigencia", e.target.value)} error={erros.inicioVigencia} />
        <div>
          <label htmlFor="contrato-duracao" className="label">
            Duração
          </label>
          <select id="contrato-duracao" value={c.duracao} onChange={(e) => set("duracao", e.target.value)} className="input">
            {DURACOES.map((d) => (
              <option key={d.valor} value={d.valor}>
                {d.rotulo}
              </option>
            ))}
          </select>
        </div>
        {c.duracao === "data" ? (
          <Input label="Fim da vigência" type="date" value={c.fimVigencia} onChange={(e) => set("fimVigencia", e.target.value)} error={erros.fimVigencia} />
        ) : (
          <div className="flex items-end pb-2 text-body-sm text-ink-muted">
            {temFim ? (fim ? `Termina em ${formatarDataCurta(dataIsoParaUtc(fim)!)}` : "Informe o início") : "Sem data de fim"}
          </div>
        )}
      </div>

      {temFim && (
        <div className="flex flex-wrap items-start gap-x-8 gap-y-4 border border-border p-4">
          <div className="flex items-start gap-3">
            <ChaveLiga ligada={c.renovacaoAutomatica} rotulo="Renova sozinho" onChange={(v) => set("renovacaoAutomatica", v)} />
            <div>
              <p className="text-body-sm font-semibold text-ink">Renova sozinho</p>
              <p className="text-caption text-ink-muted">Por igual período, se ninguém avisar antes.</p>
              {erros.renovacaoAutomatica && <p className="text-caption text-red-600 dark:text-red-400">{erros.renovacaoAutomatica}</p>}
            </div>
          </div>
          {c.renovacaoAutomatica && (
            <div className="w-48">
              <Input
                label="Aviso prévio (dias)"
                type="number"
                min="0"
                value={c.avisoPrevioDias}
                onChange={(e) => set("avisoPrevioDias", e.target.value)}
                error={erros.avisoPrevioDias}
              />
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="contrato-reajuste" className="label">
            Reajuste anual
          </label>
          <select id="contrato-reajuste" value={c.indiceReajuste} onChange={(e) => set("indiceReajuste", e.target.value)} className="input">
            <option value="">Sem reajuste</option>
            {INDICES_REAJUSTE.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </div>
        <Input label="Multa por rescisão" value={c.multaRescisao} onChange={(e) => set("multaRescisao", e.target.value)} placeholder="Ex.: 1 mensalidade" error={erros.multaRescisao} />
        <Input label="Responsável na empresa" value={c.responsavel} onChange={(e) => set("responsavel", e.target.value)} error={erros.responsavel} />
      </div>

      {mostrarLembretes && <PreviaLembretes c={c} />}
    </div>
  );
}
