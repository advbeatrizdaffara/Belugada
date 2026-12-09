"use client";

import { useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ProgressBar } from "./ui/ProgressBar";
import { Button } from "./ui/Button";

type Fase = "ocioso" | "selecionado" | "enviando" | "sucesso" | "erro";
type TipoVencimento = "nenhum" | "data" | "prazo";

const EXTENSAO_VALIDA = ".docx";

export interface VencimentoIndividual {
  tipo: TipoVencimento;
  /** ISO yyyy-mm-dd, só quando tipo === "data" */
  data: string;
  /** dias a partir da geração do documento, só quando tipo === "prazo" */
  dias: string;
}

const VENCIMENTO_VAZIO: VencimentoIndividual = { tipo: "nenhum", data: "", dias: "" };

function validarArquivo(arquivo: File): string | null {
  if (!arquivo.name.toLowerCase().endsWith(EXTENSAO_VALIDA)) {
    return "Envie um arquivo .docx — outros formatos não são aceitos.";
  }
  return null;
}

function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function IconeNuvemUpload() {
  return (
    <svg viewBox="0 0 40 40" fill="none" className="h-9 w-9 text-ink-muted" aria-hidden="true">
      <path
        d="M12 28h-1.5A6.5 6.5 0 0 1 4 21.5c0-3.31 2.44-6.05 5.63-6.45A8 8 0 0 1 25 13.06 6.5 6.5 0 0 1 28.5 26H27"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M20 32V19m0 0l-4.5 4.5M20 19l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconeSoltarAqui() {
  return (
    <svg viewBox="0 0 40 40" fill="none" className="h-9 w-9 text-salvia-600 dark:text-salvia-400" aria-hidden="true">
      <rect x="7" y="21" width="26" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M20 6v16m0 0l-5-5m5 5l5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconeDocumento({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className ?? "h-8 w-8 text-salvia-600 dark:text-salvia-400"} aria-hidden="true">
      <path
        d="M6 2.5h8l4 4V21a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M14 2.5V6a1 1 0 0 0 1 1h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 12.5h7M8.5 15.5h7M8.5 18.5h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function IconeCheckCirculo() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5 shrink-0 text-green-600" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="currentColor" opacity="0.15" />
      <path d="M6 10.5l2.5 2.5L14 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconeX() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
      <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export interface UploadTemplateDropzoneProps {
  /**
   * Executa o upload de verdade. Chame `aoProgredir(percentual)` conforme o
   * envio avança (0-100) — a barra de progresso reflete isso ao vivo.
   * Resolva a promise quando terminar; rejeite com um Error para mostrar a
   * mensagem de erro. Ainda não fornecida pela biblioteca de templates —
   * a integração real fica pro caller passar essa função depois.
   */
  aoEnviar?: (
    arquivo: File,
    vencimento: VencimentoIndividual,
    aoProgredir: (percentual: number) => void
  ) => Promise<void>;
  /** Chamado quando um arquivo válido é escolhido (ex.: sugerir o nome). */
  aoSelecionar?: (arquivo: File) => void;
  /** Aceita vários arquivos de uma vez; `aoEnviar` é chamado um por vez, com o mesmo vencimento. */
  multiplo?: boolean;
  /** Campos extras exibidos junto do arquivo escolhido, antes de enviar. */
  campos?: React.ReactNode;
  className?: string;
}

/**
 * Dropzone de upload de templates (.docx) — arrastar/soltar ou clicar,
 * validação de extensão, preview do arquivo antes de enviar, e progresso
 * via `ProgressBar` (Prompt 3) durante o envio. Isolado por enquanto: não
 * está plugado na página real da biblioteca de templates.
 */
export function UploadTemplateDropzone({ aoEnviar, aoSelecionar, multiplo = false, campos, className }: UploadTemplateDropzoneProps) {
  const idInput = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [fase, setFase] = useState<Fase>("ocioso");
  const [arquivos, setArquivos] = useState<{ arquivo: File; erro?: string }[]>([]);
  // posição do arquivo em envio e quantos já foram
  const [atual, setAtual] = useState(0);
  const [enviados, setEnviados] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [erroValidacao, setErroValidacao] = useState("");
  const [vencimento, setVencimento] = useState<VencimentoIndividual>(VENCIMENTO_VAZIO);

  function processarArquivos(lista: FileList | null) {
    const escolhidos = Array.from(lista ?? []).slice(0, multiplo ? undefined : 1);
    if (escolhidos.length === 0) return;
    const validos = escolhidos.filter((a) => !validarArquivo(a));
    const recusados = escolhidos.filter((a) => validarArquivo(a));
    setErroValidacao(
      recusados.length === 0
        ? ""
        : multiplo
          ? `Ficaram de fora (só .docx): ${recusados.map((a) => a.name).join(", ")}.`
          : validarArquivo(recusados[0])!
    );
    if (validos.length === 0) return;
    setArquivos(validos.map((arquivo) => ({ arquivo })));
    setEnviados(0);
    setFase("selecionado");
    aoSelecionar?.(validos[0]);
  }

  function aoSoltar(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setArrastando(false);
    processarArquivos(e.dataTransfer.files);
  }

  function aoSelecionarViaInput(e: React.ChangeEvent<HTMLInputElement>) {
    processarArquivos(e.target.files);
    e.target.value = "";
  }

  function remover() {
    setArquivos([]);
    setFase("ocioso");
    setProgresso(0);
    setEnviados(0);
    setErroValidacao("");
    setVencimento(VENCIMENTO_VAZIO);
  }

  function tirar(indice: number) {
    if (arquivos.length === 1) remover();
    else setArquivos((lista) => lista.filter((_, i) => i !== indice));
  }

  async function iniciarEnvio() {
    if (arquivos.length === 0) return;
    setFase("enviando");
    setProgresso(0);

    const total = arquivos.length;
    const falhas: { arquivo: File; erro: string }[] = [];
    // um por vez: a falha de um não impede os outros
    for (const [i, { arquivo }] of arquivos.entries()) {
      setAtual(i + 1);
      try {
        if (!aoEnviar) throw new Error("Upload ainda não conectado a nenhuma rota — passe a prop `aoEnviar`.");
        await aoEnviar(arquivo, vencimento, (p) => setProgresso((i * 100 + p) / total));
      } catch (e) {
        falhas.push({ arquivo, erro: e instanceof Error ? e.message : "Erro ao enviar o arquivo." });
      }
    }

    // na lista de erro ficam só os que falharam, para não enviar os outros de novo
    setEnviados((n) => n + total - falhas.length);
    if (falhas.length === 0) {
      setFase("sucesso");
    } else {
      setArquivos(falhas);
      setFase("erro");
    }
  }

  return (
    <div className={className}>
      {fase === "ocioso" && (
        <label
          htmlFor={idInput}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setArrastando(false);
          }}
          onDrop={aoSoltar}
          className={[
            "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-pa-lg border-2 border-dashed p-10 text-center transition-colors duration-150",
            arrastando
              ? "border-salvia-500 bg-salvia-50 dark:bg-salvia-900"
              : "border-border bg-surface-alt hover:border-pedra-300 dark:hover:border-pedra-600",
          ].join(" ")}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={arrastando ? "soltar" : "upload"}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              {arrastando ? <IconeSoltarAqui /> : <IconeNuvemUpload />}
            </motion.div>
          </AnimatePresence>
          <div>
            <p className="text-body font-medium text-ink">
              {multiplo
                ? arrastando
                  ? "Solte os arquivos aqui"
                  : "Arraste os arquivos ou clique aqui"
                : arrastando
                  ? "Solte o arquivo aqui"
                  : "Arraste o arquivo ou clique aqui"}
            </p>
            <p className="mt-1 text-body-sm text-ink-muted">
              Apenas arquivos .docx{multiplo ? " · pode escolher vários" : ""}
            </p>
          </div>
          <input
            ref={inputRef}
            id={idInput}
            type="file"
            accept=".docx"
            multiple={multiplo}
            onChange={aoSelecionarViaInput}
            className="sr-only"
          />
        </label>
      )}

      {erroValidacao && (
        <p role="alert" className="mt-2 text-caption text-red-600">
          {erroValidacao}
        </p>
      )}

      {arquivos.length > 0 && fase !== "ocioso" && (
        <div className="rounded-pa-lg border border-border bg-surface p-4">
          <ul className="max-h-72 space-y-3 overflow-y-auto">
            {arquivos.map((item, i) => (
              <li key={`${item.arquivo.name}-${i}`} className="flex items-center gap-3">
                <IconeDocumento />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-medium text-ink">{item.arquivo.name}</p>
                  <p className="text-body-sm text-ink-muted">{formatarTamanho(item.arquivo.size)}</p>
                  {fase === "erro" && item.erro && (
                    <p role="alert" className="mt-1 text-caption text-red-600">
                      {item.erro}
                    </p>
                  )}
                </div>
                {fase === "selecionado" && (
                  <button
                    onClick={() => tirar(i)}
                    aria-label={`Remover ${item.arquivo.name}`}
                    className="shrink-0 text-ink-muted transition-colors hover:text-ink"
                  >
                    <IconeX />
                  </button>
                )}
                {fase === "sucesso" && <IconeCheckCirculo />}
              </li>
            ))}
          </ul>

          {fase === "enviando" && (
            <div className="mt-3">
              <ProgressBar value={progresso} variant="primary" aria-label="Enviando" />
              <p className="mt-1 text-caption text-ink-muted">
                {arquivos.length > 1 ? `Enviando ${atual} de ${arquivos.length} · ` : ""}
                {Math.round(progresso)}%
              </p>
            </div>
          )}

          {fase === "erro" && enviados > 0 && (
            <p role="status" className="mt-3 text-body-sm text-ink">
              {enviados} arquivo(s) enviado(s). Ficaram só os que falharam.
            </p>
          )}

          {(fase === "selecionado" || fase === "erro") && campos && (
            <div className="mt-4 border-t border-border pt-3">{campos}</div>
          )}

          {fase === "selecionado" && (
            <div className="mt-4 border-t border-border pt-3">
              <label htmlFor={`${idInput}-vencimento`} className="text-label text-ink-muted">
                {arquivos.length > 1 ? `Vencimento destes ${arquivos.length} documentos (opcional)` : "Vencimento deste documento (opcional)"}
              </label>
              <p className="mt-0.5 text-caption text-ink-muted">
                {arquivos.length > 1
                  ? "O que for escolhido aqui vale para todos deste envio. Documento com validade diferente, envie separado."
                  : "Deixe em branco se o documento não tiver validade. Se definido aqui, vale pra este documento mesmo que o tipo tenha uma configuração de prazo padrão."}
              </p>
              <select
                id={`${idInput}-vencimento`}
                value={vencimento.tipo}
                onChange={(e) => setVencimento((v) => ({ ...v, tipo: e.target.value as TipoVencimento }))}
                className="mt-2 rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
              >
                <option value="nenhum">Sem vencimento</option>
                <option value="data">Data específica</option>
                <option value="prazo">Prazo em dias após a geração</option>
              </select>

              {vencimento.tipo === "data" && (
                <input
                  type="date"
                  value={vencimento.data}
                  onChange={(e) => setVencimento((v) => ({ ...v, data: e.target.value }))}
                  className="mt-2 block rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
                />
              )}

              {vencimento.tipo === "prazo" && (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={vencimento.dias}
                    onChange={(e) => setVencimento((v) => ({ ...v, dias: e.target.value }))}
                    placeholder="Ex: 365"
                    className="w-28 rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
                  />
                  <span className="text-body-sm text-ink-muted">dias</span>
                </div>
              )}
            </div>
          )}

          {fase === "selecionado" && (
            <div className="mt-3 flex gap-2">
              <Button variant="primary" onClick={iniciarEnvio} className="text-body-sm">
                {arquivos.length > 1 ? `Enviar ${arquivos.length} arquivos` : "Enviar arquivo"}
              </Button>
              <Button variant="secondary" onClick={remover} className="text-body-sm">
                Cancelar
              </Button>
            </div>
          )}

          {fase === "erro" && (
            <div className="mt-3 flex gap-2">
              <Button variant="primary" onClick={iniciarEnvio} className="text-body-sm">
                Tentar novamente
              </Button>
              <Button variant="secondary" onClick={remover} className="text-body-sm">
                Cancelar
              </Button>
            </div>
          )}

          {fase === "sucesso" && (
            <div className="mt-3">
              <Button variant="secondary" onClick={remover} className="text-body-sm">
                {multiplo ? "Enviar mais arquivos" : "Enviar outro arquivo"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
