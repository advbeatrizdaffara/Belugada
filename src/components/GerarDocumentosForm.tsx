"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { OperationProgress } from "@/components/ui/OperationProgress";
import { useOperacaoEmEtapas } from "@/hooks/useOperacaoEmEtapas";
import { FormularioDocumento, type ValoresDocumento } from "@/components/FormularioDocumento";
import { obterCamposDocumento } from "@/lib/schemas/documentoDinamico";
import { contemBusca } from "@/lib/normalizarTexto";
import { dataIsoParaUtc, formatarDataExtenso, hojeEmBrasilia } from "@/lib/formatadores";
import { agruparPorPasta, NOME_SEM_PASTA, type PastaResumo } from "@/lib/pastas";
import { IconePasta } from "@/components/documentos/IconePasta";
import { SemLiberacao } from "@/components/documentos/SemLiberacao";
import { ConferirHorarios, ConfirmarAvisos, avisosDaPessoa } from "@/components/horario/ConferirHorarios";
import { CHAVE_HORARIO, type Jornada } from "@/lib/horario";

interface Template {
  id: string;
  nome: string;
  /** Pasta da biblioteca (só organiza); null = Sem pasta. */
  pastaId: string | null;
  /** false = da biblioteca, não liberado para a empresa (só o admin recebe). */
  liberado: boolean;
  variaveisDetectadas: string[];
  /** Data (já formatada) da última geração pra este funcionário, se houver. */
  geradoEm: string | null;
}

interface ResultadoGeracao {
  template: string;
  documentoId?: string;
  erro?: string;
  ok?: boolean;
}

const ETAPAS_GERACAO = ["Preenchendo dados...", "Compilando documento...", "Quase lá..."];
const ETAPAS_BAIXAR_TODOS = ["Baixando documentos...", "Compactando .zip..."];
const MINIMO_PARA_BUSCA = 6;

export default function GerarDocumentosForm({
  funcionarioId,
  templatesDisponiveis,
  pastas,
  nomeFuncionario,
  jornada,
}: {
  nomeFuncionario: string;
  jornada: Jornada | null;
  funcionarioId: string;
  templatesDisponiveis: Template[];
  pastas: PastaResumo[];
}) {
  const router = useRouter();
  const [ajustes, setAjustes] = useState<Record<string, string>>({});
  const [confirmando, setConfirmando] = useState(false);
  // As pastas só organizam: nada vem marcado, escolhe-se o que precisar.
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [dataAssinatura, setDataAssinatura] = useState(hojeEmBrasilia);
  const [resultados, setResultados] = useState<ResultadoGeracao[]>([]);
  const [valoresPorTemplate, setValoresPorTemplate] = useState<Record<string, ValoresDocumento>>({});
  const geracao = useOperacaoEmEtapas(ETAPAS_GERACAO);
  const download = useOperacaoEmEtapas(ETAPAS_BAIXAR_TODOS);

  const gerados = resultados.filter((r) => r.ok);
  const idsParaGerar = selecionados;
  const usamDataAssinatura = templatesDisponiveis.filter(
    (t) => idsParaGerar.includes(t.id) && t.variaveisDetectadas.includes("data_assinatura")
  ).length;
  const dataAssinaturaUtc = dataIsoParaUtc(dataAssinatura);

  const usaHorario = templatesDisponiveis.some(
    (t) => idsParaGerar.includes(t.id) && t.variaveisDetectadas.includes(CHAVE_HORARIO)
  );
  const pessoa = { id: funcionarioId, nome: nomeFuncionario, jornada };

  const camposPorTemplate = useMemo(() => {
    const mapa: Record<string, ReturnType<typeof obterCamposDocumento>> = {};
    for (const t of templatesDisponiveis) mapa[t.id] = obterCamposDocumento(t.variaveisDetectadas);
    return mapa;
  }, [templatesDisponiveis]);

  function alternar(id: string) {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function gerar(semConfirmar = false) {
    if (!semConfirmar && usaHorario && avisosDaPessoa(pessoa).length > 0) return setConfirmando(true);
    setConfirmando(false);
    geracao.executar(async () => {
      setResultados([]);

      const res = await fetch(`/api/empresa/funcionarios/${funcionarioId}/gerar-documentos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templates: idsParaGerar.map((id) => ({ templateId: id, dadosEntrada: valoresPorTemplate[id] ?? {} })),
          dataAssinatura,
          horarioAjustado: ajustes[funcionarioId],
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao gerar documentos.");

      setResultados(data.resultados || []);
      router.refresh();
    });
  }

  async function baixar(documentoId: string) {
    const res = await fetch(`/api/documentos/${documentoId}/download`);
    const data = await res.json();
    if (data.url) window.open(data.url, "_blank");
  }

  function baixarTodos() {
    download.executar(async () => {
      const res = await fetch(`/api/empresa/funcionarios/${funcionarioId}/baixar-todos`);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Erro ao montar o arquivo .zip.");

      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      for (const arquivo of data.arquivos as { nome: string; url: string }[]) {
        const r = await fetch(arquivo.url);
        // melhor avisar do que entregar o pacote faltando um documento
        if (!r.ok) throw new Error(`Não foi possível baixar "${arquivo.nome}". Tente de novo.`);
        zip.file(arquivo.nome, await r.arrayBuffer());
      }

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = data.nomeZip || "documentos.zip";

      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    });
  }

  function campos(t: Template) {
    const lista = camposPorTemplate[t.id] ?? [];
    if (lista.length === 0) return null;
    return (
      <div className="mt-2 ml-6 rounded-pa-md border border-border bg-surface-alt p-3">
        <FormularioDocumento
          campos={lista}
          valores={valoresPorTemplate[t.id] ?? {}}
          onChange={(v) => setValoresPorTemplate((atual) => ({ ...atual, [t.id]: v }))}
        />
      </div>
    );
  }

  function itemCheckbox(t: Template) {
    const selecionado = selecionados.includes(t.id);
    return (
      <li key={t.id}>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id={`gerar-${t.id}`}
            checked={selecionado}
            onChange={() => alternar(t.id)}
            className="accent-salvia-600"
          />
          <label htmlFor={`gerar-${t.id}`} className="text-body-sm text-ink">
            {t.nome}
          </label>
          <SemLiberacao liberado={t.liberado} />
          <JaGerado data={t.geradoEm} />
        </div>
        {selecionado && campos(t)}
      </li>
    );
  }

  const visiveis = templatesDisponiveis.filter((t) => selecionados.includes(t.id) || contemBusca(t.nome, busca));
  const grupos = agruparPorPasta(visiveis, pastas);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gerar documentos</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {templatesDisponiveis.length === 0 && (
          <p className="text-body-sm text-ink-muted">Nenhum documento disponível para esta empresa ainda.</p>
        )}

        {templatesDisponiveis.length >= MINIMO_PARA_BUSCA && (
          <BuscaInput value={busca} onChange={setBusca} placeholder="Buscar documento..." aria-label="Buscar documento" />
        )}
        {templatesDisponiveis.length > 0 && grupos.length === 0 && (
          <p className="text-body-sm text-ink-muted">Nenhum documento encontrado para &quot;{busca}&quot;.</p>
        )}

        <div className="space-y-4">
          {grupos.map(({ pasta, itens }) => {
            const ids = itens.map((t) => t.id);
            const todos = ids.every((x) => selecionados.includes(x));
            return (
              <fieldset key={pasta?.id ?? "sem-pasta"} className="border border-border">
                <legend className="sr-only">{pasta?.nome ?? NOME_SEM_PASTA}</legend>
                <div className="flex items-center gap-2.5 border-b border-border bg-surface-alt px-3 py-2">
                  <IconePasta />
                  <span className="flex-1 text-body-sm font-semibold text-ink">
                    {pasta?.nome ?? NOME_SEM_PASTA}
                    <span className="ml-1.5 font-normal text-ink-muted">({itens.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelecionados((s) => (todos ? s.filter((x) => !ids.includes(x)) : [...new Set([...s, ...ids])]))
                    }
                    className="text-caption font-semibold text-salvia-600 hover:underline dark:text-salvia-300"
                  >
                    {todos ? "Desmarcar todos" : "Marcar todos"}
                  </button>
                </div>
                <ul className="space-y-3 px-3 py-3">{itens.map(itemCheckbox)}</ul>
              </fieldset>
            );
          })}
        </div>

        {usamDataAssinatura > 0 && (
          <div className="flex flex-col gap-1">
            <label htmlFor="data-assinatura" className="text-label font-semibold text-ink">
              Data da assinatura
            </label>
            <input
              id="data-assinatura"
              type="date"
              value={dataAssinatura}
              onChange={(e) => setDataAssinatura(e.target.value)}
              aria-describedby="data-assinatura-ajuda"
              className="w-fit rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
            />
            <p id="data-assinatura-ajuda" className="text-caption text-ink-muted">
              {dataAssinaturaUtc
                ? `Sai como "${formatarDataExtenso(dataAssinaturaUtc)}" em ${usamDataAssinatura} documento(s).`
                : "Escolha uma data válida."}
            </p>
          </div>
        )}

        {usaHorario && <ConferirHorarios pessoas={[pessoa]} ajustes={ajustes} aoAjustar={setAjustes} />}
        {confirmando && (
          <ConfirmarAvisos pessoas={[pessoa]} aoVoltar={() => setConfirmando(false)} aoGerar={() => gerar(true)} />
        )}

        {templatesDisponiveis.length > 0 && (
          <Button
            variant="primary"
            className="text-body-sm"
            onClick={() => gerar()}
            disabled={
              geracao.estado === "andamento" ||
              idsParaGerar.length === 0 ||
              (usamDataAssinatura > 0 && !dataAssinaturaUtc)
            }
            loading={geracao.estado === "andamento"}
          >
            {geracao.estado === "andamento"
              ? `Gerando ${idsParaGerar.length} documento(s)...`
              : `Gerar ${idsParaGerar.length} documento(s)`}
          </Button>
        )}

        {geracao.estado !== "ocioso" && (
          <OperationProgress
            etapas={ETAPAS_GERACAO}
            etapaAtual={geracao.etapaAtual}
            estado={geracao.estado}
            tituloConcluido="Documentos gerados com sucesso"
            descricaoConcluido="Seus documentos foram gerados."
            tituloErro="Erro ao gerar documentos"
            mensagemErro={geracao.mensagemErro}
            onBaixar={gerados.length > 0 ? baixarTodos : undefined}
            onTentarNovamente={geracao.resetar}
          />
        )}

        {resultados.length > 0 && (
          <div className="space-y-2 border-t border-border pt-4">
            <div className="mb-2 flex justify-end">
              <Button
                variant="secondary"
                className="text-body-sm"
                onClick={baixarTodos}
                disabled={gerados.length === 0 || download.estado === "andamento"}
              >
                {download.estado === "andamento" ? "Montando .zip..." : "Baixar todos"}
              </Button>
            </div>

            {download.estado !== "ocioso" && (
              <OperationProgress
                etapas={ETAPAS_BAIXAR_TODOS}
                etapaAtual={download.etapaAtual}
                estado={download.estado}
                tituloConcluido="Download pronto"
                descricaoConcluido="O arquivo .zip foi baixado."
                tituloErro="Erro ao baixar documentos"
                mensagemErro={download.mensagemErro}
                onTentarNovamente={download.resetar}
              />
            )}

            {resultados.map((r, i) => (
              <div key={i} className="flex items-center justify-between text-body-sm">
                <span className="text-ink">{r.template}</span>
                {r.ok && r.documentoId ? (
                  <button
                    onClick={() => baixar(r.documentoId!)}
                    className="text-salvia-600 hover:text-salvia-700 dark:text-salvia-300 dark:hover:text-salvia-200 hover:underline"
                  >
                    Baixar
                  </button>
                ) : (
                  <span className="text-caption text-red-600 dark:text-red-400">{r.erro}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function JaGerado({ data }: { data: string | null }) {
  if (!data) return null;
  return <span className="text-caption text-ink-muted">Gerado em {data}</span>;
}
