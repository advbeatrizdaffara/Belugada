"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FinalidadeDocumento } from "@prisma/client";
import { motion, useReducedMotion } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/Card";
import { Button } from "./ui/Button";
import { BuscaInput } from "./ui/BuscaInput";
import { UploadTemplateDropzone, type VencimentoIndividual } from "./UploadTemplateDropzone";
import { ConfigurarVencimentoModal } from "./ConfigurarVencimentoModal";
import { AvisoVariaveis } from "./documentos/AvisoVariaveis";
import { SelectFinalidade } from "./documentos/SelectFinalidade";
import { contemBusca } from "@/lib/normalizarTexto";
import { enviarViaXhr } from "@/lib/enviarViaXhr";
import { FINALIDADES, ROTULOS_FINALIDADE } from "@/lib/finalidadeDocumento";

export interface TemplateBiblioteca {
  id: string;
  nome: string;
  tipo: "PADRAO" | "PERSONALIZADO";
  origem: "UPLOAD" | "EDITOR";
  arquivoOriginalUrl: string | null;
  variaveisDetectadas: string[];
  variavelVencimento: string | null;
  diasAlertaVencimento: number[];
  vencimentoIndividualData: string | null; // ISO
  vencimentoIndividualDias: number | null;
  createdAt: string; // ISO — serializado do server component
  finalidade: FinalidadeDocumento;
}

type Visualizacao = "grid" | "lista";
const CHAVE_SESSAO = "biblioteca-templates-visualizacao";

function formatarData(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(iso));
}

function IconeDocx({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className ?? "h-6 w-6 text-navy-600 dark:text-navy-400"} aria-hidden="true">
      <path d="M6 2.5h8l4 4V21a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M14 2.5V6a1 1 0 0 0 1 1h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 12.5h7M8.5 15.5h7M8.5 18.5h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function IconeEditor({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className ?? "h-6 w-6 text-teal-600 dark:text-teal-400"} aria-hidden="true">
      <path d="M6 2.5h8l4 4V21a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M14 2.5V6a1 1 0 0 0 1 1h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 17.5l1-3.2 5.3-5.3a1 1 0 0 1 1.4 0l.8.8a1 1 0 0 1 0 1.4L12.2 16.5l-3.2 1z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function IconeGrade({ ativo }: { ativo: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
      <rect x="3" y="3" width="6" height="6" rx="1" fill={ativo ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
      <rect x="11" y="3" width="6" height="6" rx="1" fill={ativo ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
      <rect x="3" y="11" width="6" height="6" rx="1" fill={ativo ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
      <rect x="11" y="11" width="6" height="6" rx="1" fill={ativo ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function IconeLista({ ativo }: { ativo: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
      <rect x="3" y="4" width="14" height="2.4" rx="1" fill={ativo ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2" />
      <rect x="3" y="8.8" width="14" height="2.4" rx="1" fill={ativo ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2" />
      <rect x="3" y="13.6" width="14" height="2.4" rx="1" fill={ativo ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function IconePontos() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <circle cx="10" cy="4" r="1.4" />
      <circle cx="10" cy="10" r="1.4" />
      <circle cx="10" cy="16" r="1.4" />
    </svg>
  );
}

function Distintivo({ tipo }: { tipo: TemplateBiblioteca["tipo"] }) {
  return (
    <span
      className={[
        "shrink-0 rounded-pa-full px-2 py-0.5 text-caption font-medium",
        tipo === "PADRAO"
          ? "bg-navy-50 text-navy-700 dark:bg-navy-900 dark:text-navy-200"
          : "bg-teal-50 text-teal-700 dark:bg-teal-900 dark:text-teal-200",
      ].join(" ")}
    >
      {tipo === "PADRAO" ? "Padrão" : "Personalizado"}
    </span>
  );
}

interface AcaoMenu {
  rotulo: string;
  onClick: () => void;
  tom?: "padrao" | "perigo";
}

function MenuAcoes({ acoes }: { acoes: AcaoMenu[] }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function aoClicarFora(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    }
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    document.addEventListener("mousedown", aoClicarFora);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicarFora);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [aberto]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setAberto((v) => !v)}
        aria-label="Ações do template"
        aria-haspopup="menu"
        aria-expanded={aberto}
        className="rounded-pa-md p-1.5 text-ink-muted transition-colors hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-700"
      >
        <IconePontos />
      </button>
      {aberto && (
        <div
          role="menu"
          className="absolute right-0 z-10 mt-1 w-48 overflow-hidden rounded-pa-md border border-border bg-surface shadow-pa-md"
        >
          {acoes.map((acao) => (
            <button
              key={acao.rotulo}
              role="menuitem"
              onClick={() => {
                setAberto(false);
                acao.onClick();
              }}
              className={[
                "block w-full px-3 py-2 text-left text-body-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-700",
                acao.tom === "perigo" ? "text-red-600" : "text-ink",
              ].join(" ")}
            >
              {acao.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function acoesPara(
  t: TemplateBiblioteca,
  aoBaixar: () => void,
  aoRemover: () => void,
  aoConfigurarVencimento: () => void
): AcaoMenu[] {
  const acoes: AcaoMenu[] = [];
  if (t.origem === "UPLOAD" && t.arquivoOriginalUrl) {
    acoes.push({ rotulo: "Baixar arquivo original", onClick: aoBaixar });
  }
  acoes.push({ rotulo: "Configurar vencimento", onClick: aoConfigurarVencimento });
  acoes.push({ rotulo: "Remover", onClick: aoRemover, tom: "perigo" });
  return acoes;
}

function DistintivoVencimento({ variavel }: { variavel: string | null }) {
  if (!variavel) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-pa-full bg-amber-50 px-2 py-0.5 text-caption font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-300">
      Vence: {variavel}
    </span>
  );
}

function DistintivoVencimentoIndividual({ t }: { t: TemplateBiblioteca }) {
  if (t.vencimentoIndividualData) {
    return (
      <span className="inline-flex items-center gap-1 rounded-pa-full bg-amber-50 px-2 py-0.5 text-caption font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-300">
        Vence em: {formatarData(t.vencimentoIndividualData)}
      </span>
    );
  }
  if (t.vencimentoIndividualDias) {
    return (
      <span className="inline-flex items-center gap-1 rounded-pa-full bg-amber-50 px-2 py-0.5 text-caption font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-300">
        Vence {t.vencimentoIndividualDias} dia(s) após gerado
      </span>
    );
  }
  return null;
}

interface AcoesTemplate {
  aoBaixar: () => void;
  aoRemover: () => void;
  aoConfigurarVencimento: () => void;
  aoMudarFinalidade: (finalidade: FinalidadeDocumento) => void;
}

function CartaoTemplate({ t, aoBaixar, aoRemover, aoConfigurarVencimento, aoMudarFinalidade }: { t: TemplateBiblioteca } & AcoesTemplate) {
  return (
    <Card className="flex h-full flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        {t.origem === "UPLOAD" ? <IconeDocx /> : <IconeEditor />}
        <MenuAcoes acoes={acoesPara(t, aoBaixar, aoRemover, aoConfigurarVencimento)} />
      </div>
      <p className="mt-3 line-clamp-2 text-body font-medium text-ink">{t.nome}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Distintivo tipo={t.tipo} />
        {t.vencimentoIndividualData || t.vencimentoIndividualDias ? (
          <DistintivoVencimentoIndividual t={t} />
        ) : (
          <DistintivoVencimento variavel={t.variavelVencimento} />
        )}
      </div>
      <div className="mt-auto flex flex-col gap-1 pt-4 text-body-sm text-ink-muted">
        <span>{formatarData(t.createdAt)}</span>
        <SelectFinalidade valor={t.finalidade} rotulo={`Grupo sugerido de ${t.nome}`} onChange={aoMudarFinalidade} />
      </div>
    </Card>
  );
}

function LinhaTemplate({ t, aoBaixar, aoRemover, aoConfigurarVencimento, aoMudarFinalidade }: { t: TemplateBiblioteca } & AcoesTemplate) {
  return (
    <Card className="flex flex-wrap items-center gap-3 px-4 py-3">
      {t.origem === "UPLOAD" ? (
        <IconeDocx className="h-5 w-5 shrink-0 text-navy-600 dark:text-navy-400" />
      ) : (
        <IconeEditor className="h-5 w-5 shrink-0 text-teal-600 dark:text-teal-400" />
      )}
      <p className="min-w-0 flex-1 truncate text-body font-medium text-ink">{t.nome}</p>
      <Distintivo tipo={t.tipo} />
      {t.vencimentoIndividualData || t.vencimentoIndividualDias ? (
        <DistintivoVencimentoIndividual t={t} />
      ) : (
        <DistintivoVencimento variavel={t.variavelVencimento} />
      )}
      <span className="w-24 shrink-0 text-body-sm text-ink-muted">{formatarData(t.createdAt)}</span>
      <SelectFinalidade valor={t.finalidade} rotulo={`Grupo sugerido de ${t.nome}`} onChange={aoMudarFinalidade} />
      <MenuAcoes acoes={acoesPara(t, aoBaixar, aoRemover, aoConfigurarVencimento)} />
    </Card>
  );
}

export function BibliotecaTemplates({ templatesIniciais }: { templatesIniciais: TemplateBiblioteca[] }) {
  const router = useRouter();
  const reduzMovimento = useReducedMotion();
  const [templates, setTemplates] = useState(templatesIniciais);
  const [visualizacao, setVisualizacao] = useState<Visualizacao>("grid");
  const [templateConfigurando, setTemplateConfigurando] = useState<TemplateBiblioteca | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<FinalidadeDocumento | "TODOS">("TODOS");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string[]>([]);
  const [erro, setErro] = useState("");

  const templatesFiltrados = useMemo(
    () => templates.filter((t) => (filtro === "TODOS" || t.finalidade === filtro) && contemBusca(t.nome, busca)),
    [templates, busca, filtro]
  );

  useEffect(() => {
    const salva = sessionStorage.getItem(CHAVE_SESSAO);
    if (salva === "grid" || salva === "lista") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com sessionStorage, só existe no client
      setVisualizacao(salva);
    }
  }, []);

  function trocarVisualizacao(nova: Visualizacao) {
    setVisualizacao(nova);
    sessionStorage.setItem(CHAVE_SESSAO, nova);
  }

  async function enviarTemplatePadrao(
    arquivo: File,
    vencimento: VencimentoIndividual,
    aoProgredir: (percentual: number) => void
  ) {
    const nome = arquivo.name.replace(/\.docx$/i, "");
    const formData = new FormData();
    formData.append("nome", nome);
    formData.append("arquivo", arquivo);
    if (vencimento.tipo === "data" && vencimento.data) {
      formData.append("vencimentoIndividualData", vencimento.data);
    } else if (vencimento.tipo === "prazo" && vencimento.dias) {
      formData.append("vencimentoIndividualDias", vencimento.dias);
    }

    const { template, variaveisDesconhecidas } = await enviarViaXhr<{
      template: TemplateBiblioteca;
      variaveisDesconhecidas: string[];
    }>("/api/admin/templates-padrao", formData, aoProgredir);
    setTemplates((atual) => [template, ...atual]);
    setAviso(variaveisDesconhecidas);
    router.refresh();
  }

  async function baixarArquivo(t: TemplateBiblioteca) {
    if (!t.arquivoOriginalUrl) return;
    const res = await fetch(`/api/admin/templates-padrao/download?caminho=${encodeURIComponent(t.arquivoOriginalUrl)}`);
    const data = await res.json();
    if (data.url) window.open(data.url, "_blank");
  }

  async function removerTemplate(t: TemplateBiblioteca) {
    if (!confirm(`Remover "${t.nome}" da biblioteca? Ele também sai das empresas que o usam.`)) return;
    setErro("");
    const res = await fetch(`/api/admin/templates-padrao/${t.id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setErro(`Não foi possível remover "${t.nome}". Tente de novo.`);
      return;
    }
    setTemplates((atual) => atual.filter((item) => item.id !== t.id));
  }

  async function mudarFinalidade(t: TemplateBiblioteca, finalidade: FinalidadeDocumento) {
    const aplicar = (valor: FinalidadeDocumento) =>
      setTemplates((atual) => atual.map((item) => (item.id === t.id ? { ...item, finalidade: valor } : item)));
    setErro("");
    aplicar(finalidade);
    const res = await fetch(`/api/admin/templates-padrao/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ finalidade }),
    }).catch(() => null);
    if (!res?.ok) {
      aplicar(t.finalidade);
      setErro(`Não foi possível mudar "${t.nome}". Tente de novo.`);
    }
  }

  function aplicarVencimentoAtualizado(
    id: string,
    atualizado: { variavelVencimento: string | null; diasAlertaVencimento: number[] }
  ) {
    setTemplates((atual) => atual.map((item) => (item.id === id ? { ...item, ...atualizado } : item)));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-h1 text-ink">Biblioteca de documentos</h1>
          <p className="mt-1 max-w-prose text-body text-ink-muted">
            Modelos que servem para qualquer empresa. O documento de um cliente só fica na página dele, em
            Documentos.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" className="text-body-sm" onClick={() => router.push("/admin/templates-personalizados/novo")}>
            Criar no editor
          </Button>
          <Button
            variant={enviando ? "secondary" : "primary"}
            className="text-body-sm"
            aria-expanded={enviando}
            onClick={() => setEnviando((v) => !v)}
          >
            {enviando ? "Fechar envio" : "Enviar documento"}
          </Button>
        </div>
      </div>

      {enviando && (
        <Card>
          <CardHeader>
            <CardTitle>Novo documento padrão</CardTitle>
            <CardDescription>Envie um arquivo .docx com campos [[variavel]].</CardDescription>
          </CardHeader>
          <CardContent>
            <UploadTemplateDropzone aoEnviar={enviarTemplatePadrao} />
          </CardContent>
        </Card>
      )}

      <AvisoVariaveis variaveis={aviso} aoFechar={() => setAviso([])} />
      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex overflow-hidden rounded-pa-md border border-border">
          <button
            onClick={() => trocarVisualizacao("grid")}
            aria-label="Ver em grade"
            aria-pressed={visualizacao === "grid"}
            className={`p-2 transition-colors ${visualizacao === "grid" ? "bg-navy-600 text-white" : "bg-surface text-ink-muted hover:bg-slate-50 dark:hover:bg-slate-700"}`}
          >
            <IconeGrade ativo={visualizacao === "grid"} />
          </button>
          <button
            onClick={() => trocarVisualizacao("lista")}
            aria-label="Ver em lista"
            aria-pressed={visualizacao === "lista"}
            className={`p-2 transition-colors ${visualizacao === "lista" ? "bg-navy-600 text-white" : "bg-surface text-ink-muted hover:bg-slate-50 dark:hover:bg-slate-700"}`}
          >
            <IconeLista ativo={visualizacao === "lista"} />
          </button>
        </div>

        <BuscaInput
          value={busca}
          onChange={setBusca}
          placeholder="Buscar por nome..."
          aria-label="Buscar template"
          className="max-w-sm flex-1"
        />

        <select
          value={filtro}
          onChange={(e) => setFiltro(e.target.value as FinalidadeDocumento | "TODOS")}
          aria-label="Filtrar por grupo"
          className="rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
        >
          <option value="TODOS">Todos os grupos</option>
          {FINALIDADES.map((f) => (
            <option key={f} value={f}>
              {ROTULOS_FINALIDADE[f]}
            </option>
          ))}
        </select>
      </div>

      {templates.length === 0 ? (
        <p className="rounded-pa-lg border border-dashed border-border bg-surface-alt p-8 text-center text-body-sm text-ink-muted">
          Nenhum documento ainda. Envie um arquivo .docx ou crie um pelo editor.
        </p>
      ) : templatesFiltrados.length === 0 ? (
        <p className="rounded-pa-lg border border-dashed border-border bg-surface-alt p-8 text-center text-body-sm text-ink-muted">
          Nenhum documento encontrado com esse filtro.
        </p>
      ) : (
        <div className={visualizacao === "grid" ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" : "flex flex-col gap-2"}>
          {templatesFiltrados.map((t) => (
            <motion.div key={t.id} layout transition={{ duration: reduzMovimento ? 0 : 0.3, ease: "easeOut" }}>
              {visualizacao === "grid" ? (
                <CartaoTemplate
                  t={t}
                  aoBaixar={() => baixarArquivo(t)}
                  aoRemover={() => removerTemplate(t)}
                  aoConfigurarVencimento={() => setTemplateConfigurando(t)}
                  aoMudarFinalidade={(f) => mudarFinalidade(t, f)}
                />
              ) : (
                <LinhaTemplate
                  t={t}
                  aoBaixar={() => baixarArquivo(t)}
                  aoRemover={() => removerTemplate(t)}
                  aoConfigurarVencimento={() => setTemplateConfigurando(t)}
                  aoMudarFinalidade={(f) => mudarFinalidade(t, f)}
                />
              )}
            </motion.div>
          ))}
        </div>
      )}

      {templateConfigurando && (
        <ConfigurarVencimentoModal
          template={templateConfigurando}
          onFechar={() => setTemplateConfigurando(null)}
          onSalvar={aplicarVencimentoAtualizado}
        />
      )}
    </div>
  );
}
