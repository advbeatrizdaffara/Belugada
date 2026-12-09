"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/Card";
import { Button } from "./ui/Button";
import { BuscaInput } from "./ui/BuscaInput";
import { UploadTemplateDropzone, type VencimentoIndividual } from "./UploadTemplateDropzone";
import { ConfigurarVencimentoModal } from "./ConfigurarVencimentoModal";
import { LiberarEmpresasModal, type EmpresaAcesso } from "./LiberarEmpresasModal";
import { AvisoVariaveis } from "./documentos/AvisoVariaveis";
import { SelectPasta } from "./documentos/SelectPasta";
import { IconePasta } from "./documentos/IconePasta";
import { contemBusca } from "@/lib/normalizarTexto";
import { enviarViaXhr } from "@/lib/enviarViaXhr";
import { NOME_SEM_PASTA, ordenarPastas, type PastaResumo } from "@/lib/pastas";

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
  pastaId: string | null;
}

const MIME_ARRASTE = "application/x-pacta-template";
const CLASSE_CAIXA = "h-4.5 w-4.5 shrink-0 cursor-pointer accent-salvia-600 disabled:cursor-default disabled:opacity-40";

function rotuloAcesso(quantas: number, total: number): string {
  if (quantas === 0) return "Nenhuma empresa tem acesso";
  if (quantas === total && total > 1) return "Liberado para todas";
  return quantas === 1 ? "Liberado para 1 empresa" : `Liberado para ${quantas} empresas`;
}

function formatarData(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(iso));
}

function IconeDocx({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className ?? "h-5 w-5 shrink-0 text-salvia-600 dark:text-salvia-300"} aria-hidden="true">
      <path d="M6 2.5h8l4 4V21a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M14 2.5V6a1 1 0 0 0 1 1h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 12.5h7M8.5 15.5h7M8.5 18.5h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function IconeEditor() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5 shrink-0 text-areia-600 dark:text-areia-300" aria-hidden="true">
      <path d="M6 2.5h8l4 4V21a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M14 2.5V6a1 1 0 0 0 1 1h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 17.5l1-3.2 5.3-5.3a1 1 0 0 1 1.4 0l.8.8a1 1 0 0 1 0 1.4L12.2 16.5l-3.2 1z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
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

interface AcaoMenu {
  rotulo: string;
  onClick: () => void;
  tom?: "padrao" | "perigo";
}

function MenuAcoes({ acoes, rotulo }: { acoes: AcaoMenu[]; rotulo: string }) {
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
        onClick={(e) => {
          e.stopPropagation();
          setAberto((v) => !v);
        }}
        aria-label={rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        className="p-1.5 text-ink-muted transition-colors hover:bg-pedra-100 hover:text-ink dark:hover:bg-pedra-700"
      >
        <IconePontos />
      </button>
      {aberto && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-52 border border-border bg-surface shadow-pa-lg">
          {acoes.map((acao) => (
            <button
              key={acao.rotulo}
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation();
                setAberto(false);
                acao.onClick();
              }}
              className={[
                "block w-full px-3 py-2 text-left text-body-sm transition-colors hover:bg-pedra-50 dark:hover:bg-pedra-700",
                acao.tom === "perigo" ? "text-red-600 dark:text-red-400" : "text-ink",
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

function SeloVencimento({ t }: { t: TemplateBiblioteca }) {
  const texto = t.vencimentoIndividualData
    ? `Vence em ${formatarData(t.vencimentoIndividualData)}`
    : t.vencimentoIndividualDias
      ? `Vence ${t.vencimentoIndividualDias} dia(s) após gerado`
      : t.variavelVencimento
        ? `Vence: ${t.variavelVencimento}`
        : null;
  if (!texto) return null;
  return (
    <span className="shrink-0 rounded-pa-full bg-amber-50 px-2 py-0.5 text-caption text-amber-700 dark:bg-amber-950 dark:text-amber-300">
      {texto}
    </span>
  );
}

/** Campo de nome de pasta (criar e renomear), confirmado com Enter. */
function CampoNomePasta({
  inicial,
  rotulo,
  aoConfirmar,
  aoCancelar,
}: {
  inicial: string;
  rotulo: string;
  aoConfirmar: (nome: string) => Promise<string | null>;
  aoCancelar: () => void;
}) {
  const [nome, setNome] = useState(inicial);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function confirmar() {
    if (!nome.trim()) return setErro("Dê um nome para a pasta.");
    setSalvando(true);
    const falha = await aoConfirmar(nome);
    setSalvando(false);
    if (falha) setErro(falha);
  }

  return (
    <div className="flex flex-1 flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
      <input
        autoFocus
        value={nome}
        onChange={(e) => {
          setNome(e.target.value);
          setErro("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") confirmar();
          if (e.key === "Escape") aoCancelar();
        }}
        aria-label={rotulo}
        aria-invalid={!!erro}
        maxLength={60}
        className="min-w-48 flex-1 border border-salvia-600 bg-surface px-2.5 py-1.5 text-body text-ink outline-none"
      />
      <Button className="text-body-sm" onClick={confirmar} loading={salvando}>
        Salvar
      </Button>
      <Button variant="ghost" className="text-body-sm" onClick={aoCancelar} disabled={salvando}>
        Cancelar
      </Button>
      {erro && (
        <p role="alert" className="w-full text-caption text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}
    </div>
  );
}

export function BibliotecaTemplates({
  templatesIniciais,
  pastasIniciais,
  natureza = "TRABALHISTA",
  contagem: contagemNaturezas,
  empresas,
  acessosIniciais,
}: {
  templatesIniciais: TemplateBiblioteca[];
  pastasIniciais: PastaResumo[];
  /** Lado da biblioteca aberto: modelos trabalhistas ou cíveis (não se misturam). */
  natureza?: "TRABALHISTA" | "CIVEL";
  contagem?: { TRABALHISTA: number; CIVEL: number };
  empresas: EmpresaAcesso[];
  /** Por modelo: ids das empresas que têm acesso. */
  acessosIniciais: Record<string, string[]>;
}) {
  const router = useRouter();
  const [templates, setTemplates] = useState(templatesIniciais);
  const [pastas, setPastas] = useState(pastasIniciais);
  /** undefined = raiz da biblioteca; null = "Sem pasta"; id = pasta aberta. */
  const [pastaAberta, setPastaAberta] = useState<string | null | undefined>(undefined);
  const [busca, setBusca] = useState("");
  const [criandoPasta, setCriandoPasta] = useState(false);
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const [alvoArraste, setAlvoArraste] = useState<string | null>(null);
  const [templateConfigurando, setTemplateConfigurando] = useState<TemplateBiblioteca | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [acessos, setAcessos] = useState(acessosIniciais);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  /** Modelos da janela de acesso aberta; `editando` = um só, podendo retirar. */
  const [liberando, setLiberando] = useState<{ modelos: TemplateBiblioteca[]; editando: boolean } | null>(null);
  const [liberado, setLiberado] = useState("");

  const modelosMarcados = templates.filter((t) => marcados.has(t.id));

  const nomePasta = useMemo(() => new Map(pastas.map((p) => [p.id, p.nome])), [pastas]);
  const semPasta = templates.filter((t) => !t.pastaId || !nomePasta.has(t.pastaId));

  const buscando = busca.trim() !== "";
  const naRaiz = pastaAberta === undefined && !buscando;
  const aberta = pastas.find((p) => p.id === pastaAberta);
  const acima = pastas.find((p) => p.id === aberta?.paiId);
  /** Na raiz, as pastas; dentro de uma pasta, as subpastas dela. */
  const pastasVisiveis = buscando
    ? []
    : pastaAberta === undefined
      ? pastas.filter((p) => !p.paiId)
      : pastas.filter((p) => p.paiId === pastaAberta);
  /** Documentos da pasta, contando os das subpastas. */
  const documentosDaPasta = (id: string) => {
    const ids = new Set([id, ...pastas.filter((p) => p.paiId === id).map((p) => p.id)]);
    return templates.filter((t) => t.pastaId && ids.has(t.pastaId));
  };
  /** Dentro de uma pasta da raiz, "nova pasta" cria uma subpasta. */
  const criandoDentroDe = aberta && !aberta.paiId ? aberta : null;
  const documentosVisiveis = buscando
    ? templates.filter((t) => contemBusca(t.nome, busca))
    : pastaAberta === undefined
      ? semPasta
      : pastaAberta === null
        ? semPasta
        : templates.filter((t) => t.pastaId === pastaAberta);
  const tituloPasta = pastaAberta === null ? NOME_SEM_PASTA : pastaAberta ? nomePasta.get(pastaAberta) : null;

  // --- pastas ---
  async function criarPasta(nome: string): Promise<string | null> {
    const res = await fetch("/api/admin/pastas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, natureza, paiId: criandoDentroDe?.id }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) return data?.error || "Não foi possível criar a pasta.";
    setPastas((atual) => ordenarPastas([...atual, data.pasta]));
    setCriandoPasta(false);
    router.refresh();
    return null;
  }

  async function renomearPasta(id: string, nome: string): Promise<string | null> {
    const res = await fetch(`/api/admin/pastas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) return data?.error || "Não foi possível renomear.";
    const novoNome = nome.trim().replace(/\s+/g, " ");
    setPastas((atual) => ordenarPastas(atual.map((p) => (p.id === id ? { ...p, nome: novoNome, nomeCurto: novoNome } : p))));
    setRenomeando(null);
    return null;
  }

  async function apagarPasta(pasta: PastaResumo) {
    const subpastas = pastas.filter((p) => p.paiId === pasta.id);
    const total = documentosDaPasta(pasta.id).length;
    const junto = subpastas.length > 0 ? ` As ${subpastas.length} subpasta(s) dela também serão apagadas.` : "";
    const aviso = total > 0 ? ` Os ${total} documento(s) vão para "${NOME_SEM_PASTA}"; nenhum é apagado.` : "";
    if (!confirm(`Apagar a pasta "${pasta.nome}"?${junto}${aviso}`)) return;
    setErro("");
    const res = await fetch(`/api/admin/pastas/${pasta.id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) return setErro(`Não foi possível apagar "${pasta.nome}". Tente de novo.`);
    const apagadas = new Set([pasta.id, ...subpastas.map((p) => p.id)]);
    setPastas((atual) => atual.filter((p) => !apagadas.has(p.id)));
    setTemplates((atual) => atual.map((t) => (t.pastaId && apagadas.has(t.pastaId) ? { ...t, pastaId: null } : t)));
    if (pastaAberta && apagadas.has(pastaAberta)) setPastaAberta(pasta.paiId ?? undefined);
  }

  // --- documentos ---
  async function moverParaPasta(t: TemplateBiblioteca, pastaId: string | null) {
    if (t.pastaId === pastaId) return;
    const anterior = t.pastaId;
    const aplicar = (valor: string | null) =>
      setTemplates((atual) => atual.map((item) => (item.id === t.id ? { ...item, pastaId: valor } : item)));
    setErro("");
    aplicar(pastaId);
    const res = await fetch(`/api/admin/templates-padrao/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pastaId: pastaId ?? "" }),
    }).catch(() => null);
    if (!res?.ok) {
      aplicar(anterior);
      setErro(`Não foi possível mover "${t.nome}". Tente de novo.`);
    }
  }

  async function enviarTemplatePadrao(
    arquivo: File,
    vencimento: VencimentoIndividual,
    aoProgredir: (percentual: number) => void
  ) {
    const formData = new FormData();
    formData.append("nome", arquivo.name.replace(/\.docx$/i, ""));
    formData.append("arquivo", arquivo);
    formData.append("natureza", natureza);
    if (pastaAberta) formData.append("pastaId", pastaAberta);
    if (vencimento.tipo === "data" && vencimento.data) {
      formData.append("vencimentoIndividualData", vencimento.data);
    } else if (vencimento.tipo === "prazo" && vencimento.dias) {
      formData.append("vencimentoIndividualDias", vencimento.dias);
    }

    const { template, variaveisDesconhecidas } = await enviarViaXhr<{
      template: TemplateBiblioteca;
      variaveisDesconhecidas: string[];
    }>("/api/admin/templates-padrao", formData, aoProgredir);
    setTemplates((atual) => [{ ...template, pastaId: template.pastaId ?? pastaAberta ?? null }, ...atual]);
    // num envio com vários arquivos, o aviso junta as variáveis de todos
    setAviso((atuais) => [...new Set([...atuais, ...variaveisDesconhecidas])]);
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
    if (!res?.ok) return setErro(`Não foi possível remover "${t.nome}". Tente de novo.`);
    setTemplates((atual) => atual.filter((item) => item.id !== t.id));
  }

  function aplicarVencimentoAtualizado(
    id: string,
    atualizado: { variavelVencimento: string | null; diasAlertaVencimento: number[] }
  ) {
    setTemplates((atual) => atual.map((item) => (item.id === id ? { ...item, ...atualizado } : item)));
  }

  // --- acesso das empresas ---
  function marcar(ids: string[], marcar: boolean) {
    setLiberado("");
    setMarcados((atual) => {
      const novo = new Set(atual);
      for (const id of ids) {
        if (marcar) novo.add(id);
        else novo.delete(id);
      }
      return novo;
    });
  }

  async function salvarAcesso(adicionar: string[], remover: string[]): Promise<string | null> {
    if (!liberando) return null;
    const templateIds = liberando.modelos.map((t) => t.id);
    const res = await fetch("/api/admin/templates-padrao/liberacoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateIds, adicionar, remover }),
    }).catch(() => null);
    if (!res?.ok) {
      const data = await res?.json().catch(() => null);
      return data?.error || "Não foi possível salvar. Tente de novo.";
    }
    setAcessos((atual) => {
      const novo = { ...atual };
      for (const id of templateIds) {
        novo[id] = [...new Set([...(atual[id] ?? []), ...adicionar])].filter((e) => !remover.includes(e));
      }
      return novo;
    });
    setLiberado(liberando.editando ? "Acesso atualizado." : "Modelos liberados.");
    if (!liberando.editando) setMarcados(new Set());
    setLiberando(null);
    router.refresh();
    return null;
  }

  // --- arrastar documento para uma pasta ---
  function propsAlvo(pastaId: string | null) {
    const chave = pastaId ?? "__sem_pasta";
    return {
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes(MIME_ARRASTE)) return;
        e.preventDefault();
        setAlvoArraste(chave);
      },
      onDragLeave: () => setAlvoArraste((atual) => (atual === chave ? null : atual)),
      onDrop: (e: React.DragEvent) => {
        const id = e.dataTransfer.getData(MIME_ARRASTE);
        setAlvoArraste(null);
        const t = templates.find((item) => item.id === id);
        if (t) moverParaPasta(t, pastaId);
      },
      "data-alvo": alvoArraste === chave ? "sim" : undefined,
    };
  }

  const classeLinha =
    "flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 transition-colors";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-h1 text-ink">Biblioteca de documentos</h1>
          <p className="mt-1 max-w-prose text-body text-ink-muted">
            {natureza === "CIVEL"
              ? "Modelos de contrato com clientes, prestadores e fornecedores. Além das variáveis da empresa, use as da parte ([[parte_qualificacao]], [[parte_nome]]...) e do contrato ([[contrato_objeto]], [[contrato_valor]]...)."
              : "Modelos que servem para qualquer empresa, organizados em pastas. O documento exclusivo de um cliente fica na página dele, em Documentos."}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {natureza === "TRABALHISTA" && (
            <Button variant="secondary" className="text-body-sm" onClick={() => router.push("/admin/templates-personalizados/novo")}>
              Criar no editor
            </Button>
          )}
          <Button
            variant="secondary"
            className="text-body-sm"
            onClick={() => {
              if (!criandoDentroDe) setPastaAberta(undefined);
              setBusca("");
              setCriandoPasta(true);
            }}
          >
            {criandoDentroDe ? "Nova subpasta" : "Nova pasta"}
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

      <nav aria-label="Lado da biblioteca" className="flex gap-6 border-b border-border">
        {(["TRABALHISTA", "CIVEL"] as const).map((n) => (
          <Link
            key={n}
            href={`/admin/templates-padrao?natureza=${n}`}
            aria-current={natureza === n ? "page" : undefined}
            className={[
              "-mb-px border-b-2 pb-2 text-body-sm font-medium transition-colors",
              natureza === n ? "border-salvia-600 text-ink dark:border-salvia-300" : "border-transparent text-ink-muted hover:text-ink",
            ].join(" ")}
          >
            {n === "CIVEL" ? "Cível" : "Trabalhista"}
            {contagemNaturezas && <span className="ml-1.5 text-ink-muted">· {contagemNaturezas[n]}</span>}
          </Link>
        ))}
      </nav>

      {enviando && (
        <Card>
          <CardHeader>
            <CardTitle>{natureza === "CIVEL" ? "Novo modelo cível" : "Novo documento"}</CardTitle>
            <CardDescription>
              Envie um ou vários arquivos .docx com campos [[variavel]]. Eles entram em{" "}
              <strong className="font-semibold text-ink">{tituloPasta ?? NOME_SEM_PASTA}</strong>
              {pastaAberta === undefined && " — abra uma pasta antes para enviar direto nela"}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UploadTemplateDropzone aoEnviar={enviarTemplatePadrao} multiplo />
          </CardContent>
        </Card>
      )}

      <AvisoVariaveis variaveis={aviso} aoFechar={() => setAviso([])} />
      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Caminho" className="flex min-w-0 items-center gap-2 text-h3 text-ink">
          {naRaiz || buscando ? (
            <span>{buscando ? "Resultados da busca" : "Biblioteca"}</span>
          ) : (
            <>
              <button
                onClick={() => {
                  setCriandoPasta(false);
                  setPastaAberta(undefined);
                }}
                className="text-ink-muted transition-colors hover:text-ink"
                {...propsAlvo(null)}
              >
                Biblioteca
              </button>
              <span aria-hidden="true" className="text-ink-muted">
                /
              </span>
              {acima && (
                <>
                  <button
                    onClick={() => {
                      setCriandoPasta(false);
                      setPastaAberta(acima.id);
                    }}
                    className="truncate text-ink-muted transition-colors hover:text-ink"
                    {...propsAlvo(acima.id)}
                  >
                    {acima.nomeCurto ?? acima.nome}
                  </button>
                  <span aria-hidden="true" className="text-ink-muted">
                    /
                  </span>
                </>
              )}
              <span className="truncate">{aberta ? (aberta.nomeCurto ?? aberta.nome) : tituloPasta}</span>
            </>
          )}
        </nav>
        <BuscaInput
          value={busca}
          onChange={setBusca}
          placeholder="Buscar em todas as pastas..."
          aria-label="Buscar documento"
          className="w-full max-w-sm"
        />
      </div>

      {liberado && (
        <p role="status" className="text-body-sm text-green-700 dark:text-green-400">
          {liberado}
        </p>
      )}

      <div className="border border-border bg-surface">
        <div className="flex items-center gap-3 border-b border-border bg-surface-alt px-4 py-2 text-caption font-semibold uppercase tracking-wide text-ink-muted">
          <span className="w-4.5" aria-hidden="true" />
          <span className="flex-1">Nome</span>
          <span className="hidden w-28 md:block">Adicionado</span>
          <span className="hidden w-48 lg:block">Pasta</span>
          <span className="w-8" aria-hidden="true" />
        </div>

        {(naRaiz || (!buscando && criandoDentroDe)) && criandoPasta && (
          <div className={classeLinha}>
            <span className="w-4.5" aria-hidden="true" />
            <IconePasta />
            <CampoNomePasta
              inicial=""
              rotulo={criandoDentroDe ? "Nome da nova subpasta" : "Nome da nova pasta"}
              aoConfirmar={criarPasta}
              aoCancelar={() => setCriandoPasta(false)}
            />
          </div>
        )}

        {pastasVisiveis.map((p) => {
            const daPasta = documentosDaPasta(p.id).map((t) => t.id);
            const total = daPasta.length;
            const subpastas = pastas.filter((s) => s.paiId === p.id).length;
            const nome = p.nomeCurto ?? p.nome;
            const alvo = propsAlvo(p.id);
            const quantosMarcados = daPasta.filter((id) => marcados.has(id)).length;
            return (
              <div
                key={p.id}
                {...alvo}
                className={`${classeLinha} cursor-pointer hover:bg-pedra-50 data-[alvo=sim]:bg-salvia-50 data-[alvo=sim]:outline data-[alvo=sim]:outline-2 data-[alvo=sim]:outline-salvia-500 dark:hover:bg-pedra-700 dark:data-[alvo=sim]:bg-salvia-900`}
                onClick={() => {
                  if (renomeando === p.id) return;
                  setCriandoPasta(false);
                  setPastaAberta(p.id);
                }}
              >
                <input
                  type="checkbox"
                  className={CLASSE_CAIXA}
                  aria-label={`Marcar os documentos da pasta ${nome}`}
                  disabled={daPasta.length === 0}
                  checked={daPasta.length > 0 && quantosMarcados === daPasta.length}
                  ref={(el) => {
                    if (el) el.indeterminate = quantosMarcados > 0 && quantosMarcados < daPasta.length;
                  }}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => marcar(daPasta, e.target.checked)}
                />
                <IconePasta />
                {renomeando === p.id ? (
                  <CampoNomePasta
                    inicial={nome}
                    rotulo={`Novo nome para ${nome}`}
                    aoConfirmar={(novo) => renomearPasta(p.id, novo)}
                    aoCancelar={() => setRenomeando(null)}
                  />
                ) : (
                  <button
                    className="min-w-0 flex-1 truncate text-left text-body font-semibold text-ink"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCriandoPasta(false);
                      setPastaAberta(p.id);
                    }}
                  >
                    {nome}
                    <span className="ml-2 text-body-sm font-normal text-ink-muted">
                      {subpastas > 0 && (subpastas === 1 ? "1 subpasta · " : `${subpastas} subpastas · `)}
                      {total === 1 ? "1 documento" : `${total} documentos`}
                    </span>
                  </button>
                )}
                <span className="hidden w-28 md:block" />
                <span className="hidden w-48 lg:block" />
                <MenuAcoes
                  rotulo={`Ações da pasta ${nome}`}
                  acoes={[
                    { rotulo: "Abrir", onClick: () => setPastaAberta(p.id) },
                    { rotulo: "Renomear", onClick: () => setRenomeando(p.id) },
                    { rotulo: "Apagar pasta", onClick: () => apagarPasta(p), tom: "perigo" },
                  ]}
                />
              </div>
            );
          })}

        {documentosVisiveis.map((t) => (
          <div
            key={t.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(MIME_ARRASTE, t.id);
              e.dataTransfer.effectAllowed = "move";
            }}
            className={`${classeLinha} flex-wrap hover:bg-pedra-50 dark:hover:bg-pedra-700/40`}
          >
            <input
              type="checkbox"
              className={CLASSE_CAIXA}
              aria-label={`Marcar ${t.nome}`}
              checked={marcados.has(t.id)}
              onChange={(e) => marcar([t.id], e.target.checked)}
            />
            {t.origem === "UPLOAD" ? <IconeDocx /> : <IconeEditor />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-body text-ink">{t.nome}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                {t.tipo === "PERSONALIZADO" && (
                  <span className="text-caption text-areia-700 dark:text-areia-300">Criado no editor</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setLiberado("");
                    setLiberando({ modelos: [t], editando: true });
                  }}
                  aria-label={`${rotuloAcesso(acessos[t.id]?.length ?? 0, empresas.length)}. Ver empresas de ${t.nome}`}
                  className={[
                    "text-caption font-semibold underline underline-offset-2",
                    acessos[t.id]?.length ? "text-salvia-700 dark:text-salvia-300" : "text-ink-muted",
                  ].join(" ")}
                >
                  {rotuloAcesso(acessos[t.id]?.length ?? 0, empresas.length)}
                </button>
                <SeloVencimento t={t} />
                {buscando && (
                  <span className="text-caption text-ink-muted">
                    em {t.pastaId ? (nomePasta.get(t.pastaId) ?? NOME_SEM_PASTA) : NOME_SEM_PASTA}
                  </span>
                )}
              </div>
            </div>
            <span className="hidden w-28 text-body-sm text-ink-muted md:block">{formatarData(t.createdAt)}</span>
            <SelectPasta
              pastas={pastas}
              valor={t.pastaId}
              rotulo={`Pasta de ${t.nome}`}
              onChange={(nova) => moverParaPasta(t, nova)}
              className="w-full sm:w-48"
            />
            <MenuAcoes
              rotulo={`Ações de ${t.nome}`}
              acoes={[
                ...(t.origem === "UPLOAD" && t.arquivoOriginalUrl
                  ? [{ rotulo: "Baixar arquivo original", onClick: () => baixarArquivo(t) }]
                  : []),
                { rotulo: "Configurar vencimento", onClick: () => setTemplateConfigurando(t) },
                { rotulo: "Remover", onClick: () => removerTemplate(t), tom: "perigo" as const },
              ]}
            />
          </div>
        ))}

        {!naRaiz && documentosVisiveis.length === 0 && pastasVisiveis.length === 0 && !criandoPasta && (
          <p className="px-4 py-10 text-center text-body-sm text-ink-muted">
            {buscando
              ? "Nenhum documento encontrado."
              : "Pasta vazia. Envie um documento com a pasta aberta ou arraste um documento até ela."}
          </p>
        )}
        {naRaiz && pastas.length === 0 && semPasta.length === 0 && !criandoPasta && (
          <p className="px-4 py-10 text-center text-body-sm text-ink-muted">
            Nenhum documento ainda. Crie uma pasta e envie um arquivo .docx.
          </p>
        )}
      </div>

      {naRaiz && semPasta.length > 0 && pastas.length > 0 && (
        <p className="text-caption text-ink-muted">
          Os documentos soltos aparecem abaixo das pastas. Arraste um documento até uma pasta, ou use o seletor da
          linha, para mover.
        </p>
      )}

      {modelosMarcados.length > 0 && (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border border-ink bg-surface px-4 py-3">
          <p className="text-body-sm font-semibold text-ink" role="status">
            {modelosMarcados.length === 1 ? "1 modelo marcado" : `${modelosMarcados.length} modelos marcados`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="text-body-sm" onClick={() => setMarcados(new Set())}>
              Limpar seleção
            </Button>
            <Button className="text-body-sm" onClick={() => setLiberando({ modelos: modelosMarcados, editando: false })}>
              Liberar para empresas
            </Button>
          </div>
        </div>
      )}

      {liberando && (
        <LiberarEmpresasModal
          titulo={
            liberando.editando
              ? liberando.modelos[0].nome
              : liberando.modelos.length === 1
                ? "Liberar 1 modelo"
                : `Liberar ${liberando.modelos.length} modelos`
          }
          empresas={empresas}
          comAcesso={liberando.editando ? (acessos[liberando.modelos[0].id] ?? []) : []}
          editando={liberando.editando}
          aoSalvar={salvarAcesso}
          aoFechar={() => setLiberando(null)}
        />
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
