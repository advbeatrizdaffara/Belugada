"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { UploadTemplateDropzone, type VencimentoIndividual } from "@/components/UploadTemplateDropzone";
import { AvisoVariaveis } from "@/components/documentos/AvisoVariaveis";
import { SelectPasta } from "@/components/documentos/SelectPasta";
import { IconePasta } from "@/components/documentos/IconePasta";
import type { DocumentoEmpresa } from "@/lib/documentosEmpresa";
import { agruparPorPasta, NOME_SEM_PASTA, type PastaResumo } from "@/lib/pastas";
import { enviarViaXhr } from "@/lib/enviarViaXhr";
import { contemBusca } from "@/lib/normalizarTexto";
import { baixarModeloParaPreencher, baixarTodosParaPreencher, confirmarDadosEmFalta } from "@/lib/baixarParaPreencher";
import { SeletorCnpj } from "@/components/SeletorCnpj";
import type { OpcaoCnpj } from "@/lib/unidades";

interface TemplateBibliotecaResumo {
  id: string;
  nome: string;
  pastaId: string | null;
}

type Painel = "nenhum" | "enviar" | "biblioteca";

export function DocumentosEmpresa({
  empresaId,
  documentos,
  biblioteca,
  pastas,
  natureza = "TRABALHISTA",
  cnpjs,
}: {
  empresaId: string;
  documentos: DocumentoEmpresa[];
  /** Principal primeiro. emFalta: por documento, o que ele pede e falta naquele CNPJ. */
  cnpjs: (OpcaoCnpj & { emFalta: Record<string, string[]> })[];
  biblioteca: TemplateBibliotecaResumo[];
  pastas: PastaResumo[];
  /** Lado mostrado: modelos trabalhistas ou cíveis. */
  natureza?: "TRABALHISTA" | "CIVEL";
}) {
  const router = useRouter();
  const [unidadeId, setUnidadeId] = useState("");
  const cnpjAtual = cnpjs.find((c) => c.id === unidadeId) ?? cnpjs[0];
  const emFalta = cnpjAtual.emFalta;
  const [painel, setPainel] = useState<Painel>("nenhum");
  const [aviso, setAviso] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  // Mudança otimista de pasta (só exclusivos); o servidor confirma via router.refresh().
  const [pastaLocal, setPastaLocal] = useState<Record<string, string | null>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);

  const [preparando, setPreparando] = useState<string | null>(null);
  const [progresso, setProgresso] = useState(0);

  const base = `/api/admin/empresas/${empresaId}/documentos`;
  const comPasta = documentos.map((d) => (d.id in pastaLocal ? { ...d, pastaId: pastaLocal[d.id] } : d));
  const grupos = agruparPorPasta(comPasta, pastas);

  async function moverExclusivo(doc: DocumentoEmpresa, pastaId: string | null) {
    setErro("");
    const anterior = doc.id in pastaLocal ? pastaLocal[doc.id] : doc.pastaId;
    setPastaLocal((p) => ({ ...p, [doc.id]: pastaId }));
    const res = await fetch(`${base}/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pastaId: pastaId ?? "" }),
    }).catch(() => null);
    if (!res?.ok) {
      setPastaLocal((p) => ({ ...p, [doc.id]: anterior }));
      setErro(`Não foi possível mover "${doc.nome}". Tente de novo.`);
      return;
    }
    router.refresh();
  }

  async function remover(doc: DocumentoEmpresa) {
    const pergunta = doc.exclusivo
      ? `Remover "${doc.nome}"? Ele é só desta empresa. Os documentos já gerados continuam disponíveis.`
      : `Tirar "${doc.nome}" desta empresa? Ele continua na biblioteca.`;
    if (!confirm(pergunta)) return;

    setErro("");
    setOcupado(doc.id);
    const res = await fetch(`${base}/${doc.id}`, { method: "DELETE" }).catch(() => null);
    setOcupado(null);
    if (!res?.ok) {
      setErro(`Não foi possível remover "${doc.nome}". Tente de novo.`);
      return;
    }
    router.refresh();
  }

  async function baixar(doc: DocumentoEmpresa) {
    if (!doc.arquivoOriginalUrl) return;
    const res = await fetch(
      `/api/admin/templates-padrao/download?caminho=${encodeURIComponent(doc.arquivoOriginalUrl)}`
    );
    const data = await res.json();
    if (data.url) window.open(data.url, "_blank");
  }

  const faltamNoCadastro = [...new Set(documentos.flatMap((d) => emFalta[d.id] ?? []))];

  async function paraPreencher(doc: DocumentoEmpresa) {
    if (!confirmarDadosEmFalta(emFalta[doc.id] ?? [])) return;
    setErro("");
    setPreparando(doc.id);
    const falha = await baixarModeloParaPreencher(empresaId, natureza, doc, cnpjAtual.id);
    setPreparando(null);
    if (falha) setErro(falha);
  }

  async function todosParaPreencher() {
    if (!confirmarDadosEmFalta(faltamNoCadastro)) return;
    setErro("");
    setProgresso(0);
    setPreparando("todos");
    const falha = await baixarTodosParaPreencher(empresaId, natureza, comPasta, pastas, setProgresso, cnpjAtual.id);
    setPreparando(null);
    if (falha) setErro(falha);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={painel === "enviar" ? "secondary" : "primary"}
          className="text-body-sm"
          aria-expanded={painel === "enviar"}
          onClick={() => setPainel((p) => (p === "enviar" ? "nenhum" : "enviar"))}
        >
          {painel === "enviar" ? "Fechar envio" : "Enviar documento"}
        </Button>
        <Button
          variant="secondary"
          className="text-body-sm"
          aria-expanded={painel === "biblioteca"}
          onClick={() => setPainel((p) => (p === "biblioteca" ? "nenhum" : "biblioteca"))}
        >
          {painel === "biblioteca" ? "Fechar biblioteca" : "Usar da biblioteca"}
        </Button>
        {documentos.length > 0 && (
          <Button
            variant="secondary"
            className="text-body-sm"
            onClick={todosParaPreencher}
            loading={preparando === "todos"}
            disabled={preparando !== null}
          >
            {preparando === "todos" ? `Preparando ${progresso}/${documentos.length}` : "Baixar todos para preencher"}
          </Button>
        )}
      </div>
      {documentos.length > 0 && (
        <p className="text-caption text-ink-muted">
          &quot;Para preencher&quot; baixa o Word com os dados desta empresa. Os campos referentes aos dados do funcionário não
          serão preenchidos.
        </p>
      )}
      {cnpjs.length > 1 && documentos.length > 0 && (
        <div className="max-w-md">
          <SeletorCnpj opcoes={cnpjs} valor={cnpjAtual.id} onChange={setUnidadeId} rotulo='"Para preencher" com os dados de qual CNPJ?' />
        </div>
      )}
      {faltamNoCadastro.length > 0 && (
        <p className="text-body-sm text-ink">
          Faltam dados no cadastro que estes documentos usam: {faltamNoCadastro.join(", ")}.{" "}
          <Link href={`/admin/empresas/${empresaId}?aba=dados`} className="underline">
            Completar cadastro
          </Link>
        </p>
      )}

      {painel === "enviar" && (
        <PainelEnviar
          base={base}
          natureza={natureza}
          pastas={pastas}
          aoConcluir={(desconhecidas) => {
            setAviso(desconhecidas);
            router.refresh();
          }}
        />
      )}

      {painel === "biblioteca" && (
        <PainelBiblioteca
          base={base}
          pastas={pastas}
          disponiveis={biblioteca.filter((t) => !documentos.some((d) => d.id === t.id))}
          aoConcluir={() => {
            setPainel("nenhum");
            router.refresh();
          }}
        />
      )}

      <AvisoVariaveis variaveis={aviso} aoFechar={() => setAviso([])} />
      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}

      {grupos.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-body-sm text-ink-muted">
            {natureza === "CIVEL"
              ? "Nenhum modelo de contrato liberado para esta empresa ainda. Envie um só dela ou use da biblioteca cível."
              : "Nenhum documento liberado para esta empresa ainda. Envie um documento só dela ou use da biblioteca."}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {grupos.map(({ pasta, itens }) => (
          <Card key={pasta?.id ?? "sem-pasta"}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2.5">
                <IconePasta />
                {pasta?.nome ?? NOME_SEM_PASTA}
                <span className="text-body-sm font-normal text-ink-muted">({itens.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border border-t border-border">
                {itens.map((doc) => (
                  <li key={doc.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="text-body-sm font-medium text-ink">{doc.nome}</p>
                      <p className="text-caption text-ink-muted">{doc.exclusivo ? "Só desta empresa" : "Da biblioteca"}</p>
                    </div>
                    {doc.exclusivo && (
                      <SelectPasta
                        pastas={pastas}
                        valor={doc.pastaId}
                        rotulo={`Pasta de ${doc.nome}`}
                        onChange={(nova) => moverExclusivo(doc, nova)}
                      />
                    )}
                    <div className="flex gap-3 text-body-sm">
                      <button
                        onClick={() => paraPreencher(doc)}
                        disabled={preparando !== null}
                        aria-label={`Baixar ${doc.nome} para preencher`}
                        className="text-salvia-600 hover:text-salvia-700 hover:underline disabled:opacity-50 dark:text-salvia-300 dark:hover:text-salvia-200"
                      >
                        {preparando === doc.id ? "Preparando..." : "Para preencher"}
                      </button>
                      {doc.arquivoOriginalUrl && (
                        <button
                          onClick={() => baixar(doc)}
                          aria-label={`Baixar o original de ${doc.nome}`}
                          className="text-salvia-600 hover:text-salvia-700 hover:underline dark:text-salvia-300 dark:hover:text-salvia-200"
                        >
                          Original
                        </button>
                      )}
                      <button
                        onClick={() => remover(doc)}
                        disabled={ocupado === doc.id}
                        aria-label={`Remover ${doc.nome}`}
                        className="text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                      >
                        {ocupado === doc.id ? "Removendo..." : "Remover"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
      {grupos.length > 0 && (
        <p className="text-caption text-ink-muted">
          As pastas dos documentos da biblioteca são definidas na Biblioteca de documentos e valem para todos os
          clientes.
        </p>
      )}
    </div>
  );
}

function PainelEnviar({
  base,
  natureza,
  pastas,
  aoConcluir,
}: {
  base: string;
  natureza: "TRABALHISTA" | "CIVEL";
  pastas: PastaResumo[];
  aoConcluir: (desconhecidas: string[]) => void;
}) {
  const id = useId();
  const [nome, setNome] = useState("");
  const [pastaId, setPastaId] = useState<string | null>(pastas[0]?.id ?? null);

  async function enviar(arquivo: File, vencimento: VencimentoIndividual, aoProgredir: (p: number) => void) {
    if (!nome.trim()) throw new Error("Informe o nome do documento.");
    const formData = new FormData();
    formData.append("nome", nome.trim());
    formData.append("natureza", natureza);
    if (pastaId) formData.append("pastaId", pastaId);
    formData.append("arquivo", arquivo);
    if (vencimento.tipo === "data" && vencimento.data) {
      formData.append("vencimentoIndividualData", vencimento.data);
    } else if (vencimento.tipo === "prazo" && vencimento.dias) {
      formData.append("vencimentoIndividualDias", vencimento.dias);
    }
    const r = await enviarViaXhr<{ variaveisDesconhecidas: string[] }>(base, formData, aoProgredir);
    aoConcluir(r.variaveisDesconhecidas);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Enviar documento só para esta empresa</CardTitle>
        <CardDescription>
          {natureza === "CIVEL"
            ? "Modelo de contrato só desta empresa (ex.: pedido personalizado). Os dados da empresa, da parte e do contrato podem ficar como [[variavel]]."
            : "Ele não aparece na biblioteca nem para outros clientes. Os dados do funcionário e da empresa podem ficar como [[variavel]]."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <UploadTemplateDropzone
          aoEnviar={enviar}
          aoSelecionar={(arquivo) => setNome(arquivo.name.replace(/\.docx$/i, ""))}
          campos={
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-nome`} className="text-label text-ink-muted">
                  Nome do documento
                </label>
                <input
                  id={`${id}-nome`}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="border border-border bg-surface px-3 py-2 text-body-sm text-ink"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-pasta`} className="text-label text-ink-muted">
                  Pasta
                </label>
                <SelectPasta id={`${id}-pasta`} pastas={pastas} valor={pastaId} onChange={setPastaId} />
              </div>
            </div>
          }
        />
      </CardContent>
    </Card>
  );
}

function PainelBiblioteca({
  base,
  pastas,
  disponiveis,
  aoConcluir,
}: {
  base: string;
  pastas: PastaResumo[];
  disponiveis: TemplateBibliotecaResumo[];
  aoConcluir: () => void;
}) {
  const id = useId();
  const [busca, setBusca] = useState("");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const filtrados = useMemo(() => disponiveis.filter((t) => contemBusca(t.nome, busca)), [disponiveis, busca]);
  const grupos = agruparPorPasta(filtrados, pastas);

  function alternar(ids: string[], marcar: boolean) {
    setSelecionados((s) => (marcar ? [...new Set([...s, ...ids])] : s.filter((x) => !ids.includes(x))));
  }

  async function adicionar() {
    setErro("");
    setSalvando(true);
    const res = await fetch(`${base}/biblioteca`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateIds: selecionados }),
    }).catch(() => null);
    setSalvando(false);
    if (!res?.ok) {
      setErro("Não foi possível adicionar. Tente de novo.");
      return;
    }
    aoConcluir();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usar da biblioteca</CardTitle>
        <CardDescription>Marque documentos soltos ou uma pasta inteira. Cada um entra na sua pasta.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {disponiveis.length === 0 ? (
          <p className="text-body-sm text-ink-muted">Esta empresa já usa todos os documentos da biblioteca.</p>
        ) : (
          <>
            <BuscaInput value={busca} onChange={setBusca} placeholder="Buscar por nome..." aria-label="Buscar na biblioteca" />
            {filtrados.length === 0 ? (
              <p className="text-body-sm text-ink-muted">Nenhum documento encontrado para &quot;{busca}&quot;.</p>
            ) : (
              <div className="max-h-96 space-y-4 overflow-y-auto">
                {grupos.map(({ pasta, itens }) => {
                  const ids = itens.map((t) => t.id);
                  const todos = ids.every((x) => selecionados.includes(x));
                  const chave = pasta?.id ?? "sem-pasta";
                  return (
                    <fieldset key={chave} className="border border-border">
                      <legend className="sr-only">{pasta?.nome ?? NOME_SEM_PASTA}</legend>
                      <div className="flex items-center gap-3 border-b border-border bg-surface-alt px-3 py-2">
                        <input
                          type="checkbox"
                          id={`${id}-pasta-${chave}`}
                          checked={todos}
                          onChange={() => alternar(ids, !todos)}
                          className="accent-salvia-600"
                        />
                        <IconePasta />
                        <label htmlFor={`${id}-pasta-${chave}`} className="flex-1 text-body-sm font-semibold text-ink">
                          {pasta?.nome ?? NOME_SEM_PASTA}
                          <span className="ml-1.5 font-normal text-ink-muted">(pasta inteira, {ids.length})</span>
                        </label>
                      </div>
                      <ul className="divide-y divide-border">
                        {itens.map((t) => (
                          <li key={t.id} className="flex items-center gap-3 py-2 pl-9 pr-3">
                            <input
                              type="checkbox"
                              id={`${id}-${t.id}`}
                              checked={selecionados.includes(t.id)}
                              onChange={() => alternar([t.id], !selecionados.includes(t.id))}
                              className="accent-salvia-600"
                            />
                            <label htmlFor={`${id}-${t.id}`} className="min-w-0 flex-1 text-body-sm text-ink">
                              {t.nome}
                            </label>
                          </li>
                        ))}
                      </ul>
                    </fieldset>
                  );
                })}
              </div>
            )}
            {erro && (
              <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                {erro}
              </p>
            )}
            <Button
              variant="primary"
              className="text-body-sm"
              onClick={adicionar}
              disabled={selecionados.length === 0}
              loading={salvando}
            >
              {salvando ? "Adicionando..." : `Adicionar ${selecionados.length || ""}`.trim()}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
