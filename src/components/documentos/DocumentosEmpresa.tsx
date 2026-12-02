"use client";

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { FinalidadeDocumento } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { UploadTemplateDropzone, type VencimentoIndividual } from "@/components/UploadTemplateDropzone";
import { AvisoVariaveis } from "@/components/documentos/AvisoVariaveis";
import { SelectFinalidade } from "@/components/documentos/SelectFinalidade";
import type { DocumentoEmpresa } from "@/lib/documentosEmpresa";
import { DESCRICOES_FINALIDADE, FINALIDADES, ROTULOS_FINALIDADE } from "@/lib/finalidadeDocumento";
import { enviarViaXhr } from "@/lib/enviarViaXhr";
import { contemBusca } from "@/lib/normalizarTexto";

interface TemplateBibliotecaResumo {
  id: string;
  nome: string;
  finalidade: FinalidadeDocumento;
}

type Painel = "nenhum" | "enviar" | "biblioteca";

export function DocumentosEmpresa({
  empresaId,
  documentos,
  biblioteca,
}: {
  empresaId: string;
  documentos: DocumentoEmpresa[];
  biblioteca: TemplateBibliotecaResumo[];
}) {
  const router = useRouter();
  const [painel, setPainel] = useState<Painel>("nenhum");
  const [aviso, setAviso] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  // Mudança otimista: o servidor confirma via router.refresh().
  const [finalidades, setFinalidades] = useState<Record<string, FinalidadeDocumento>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);

  const base = `/api/admin/empresas/${empresaId}/documentos`;
  const finalidadeDe = (d: DocumentoEmpresa) => finalidades[d.id] ?? d.finalidade;

  async function mudarFinalidade(doc: DocumentoEmpresa, finalidade: FinalidadeDocumento) {
    setErro("");
    const anterior = finalidadeDe(doc);
    setFinalidades((f) => ({ ...f, [doc.id]: finalidade }));
    const res = await fetch(`${base}/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ finalidade }),
    }).catch(() => null);
    if (!res?.ok) {
      setFinalidades((f) => ({ ...f, [doc.id]: anterior }));
      setErro(`Não foi possível mudar "${doc.nome}". Tente de novo.`);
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
      </div>

      {painel === "enviar" && (
        <PainelEnviar
          base={base}
          aoConcluir={(desconhecidas) => {
            setAviso(desconhecidas);
            router.refresh();
          }}
        />
      )}

      {painel === "biblioteca" && (
        <PainelBiblioteca
          base={base}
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

      {FINALIDADES.map((finalidade) => {
        const doGrupo = documentos.filter((d) => finalidadeDe(d) === finalidade);
        return (
          <Card key={finalidade}>
            <CardHeader>
              <CardTitle>
                {finalidade === "PACK" ? ROTULOS_FINALIDADE.PACK : `${ROTULOS_FINALIDADE[finalidade]}s`}{" "}
                <span className="text-body-sm font-normal text-ink-muted">({doGrupo.length})</span>
              </CardTitle>
              <CardDescription>{DESCRICOES_FINALIDADE[finalidade]}</CardDescription>
            </CardHeader>
            <CardContent>
              {doGrupo.length === 0 ? (
                <p className="text-body-sm text-ink-muted">Nenhum documento aqui ainda.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {doGrupo.map((doc) => (
                    <li key={doc.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="text-body-sm font-medium text-ink">{doc.nome}</p>
                        <p className="text-caption text-ink-muted">
                          {doc.exclusivo ? "Só desta empresa" : "Da biblioteca"}
                        </p>
                      </div>
                      <SelectFinalidade
                        valor={finalidade}
                        rotulo={`Grupo de ${doc.nome}`}
                        onChange={(nova) => mudarFinalidade(doc, nova)}
                      />
                      <div className="flex gap-3 text-body-sm">
                        {doc.arquivoOriginalUrl && (
                          <button
                            onClick={() => baixar(doc)}
                            aria-label={`Baixar ${doc.nome}`}
                            className="text-navy-600 hover:text-navy-700 hover:underline dark:text-navy-300 dark:hover:text-navy-200"
                          >
                            Baixar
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
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function PainelEnviar({ base, aoConcluir }: { base: string; aoConcluir: (desconhecidas: string[]) => void }) {
  const id = useId();
  const [nome, setNome] = useState("");
  const [finalidade, setFinalidade] = useState<FinalidadeDocumento>("AVULSO");

  async function enviar(arquivo: File, vencimento: VencimentoIndividual, aoProgredir: (p: number) => void) {
    if (!nome.trim()) throw new Error("Informe o nome do documento.");
    const formData = new FormData();
    formData.append("nome", nome.trim());
    formData.append("finalidade", finalidade);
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
          Ele não aparece na biblioteca nem para outros clientes. Os dados do funcionário e da empresa podem ficar
          como [[variavel]].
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
                  className="rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-finalidade`} className="text-label text-ink-muted">
                  Grupo
                </label>
                <SelectFinalidade id={`${id}-finalidade`} valor={finalidade} onChange={setFinalidade} />
                <p className="text-caption text-ink-muted">{DESCRICOES_FINALIDADE[finalidade]}</p>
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
  disponiveis,
  aoConcluir,
}: {
  base: string;
  disponiveis: TemplateBibliotecaResumo[];
  aoConcluir: () => void;
}) {
  const id = useId();
  const [busca, setBusca] = useState("");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const filtrados = useMemo(() => disponiveis.filter((t) => contemBusca(t.nome, busca)), [disponiveis, busca]);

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
        <CardDescription>Escolha o que esta empresa vai usar. Cada um entra no grupo sugerido na biblioteca.</CardDescription>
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
              <ul className="max-h-72 divide-y divide-border overflow-y-auto">
                {filtrados.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2">
                    <input
                      type="checkbox"
                      id={`${id}-${t.id}`}
                      checked={selecionados.includes(t.id)}
                      onChange={() =>
                        setSelecionados((s) => (s.includes(t.id) ? s.filter((x) => x !== t.id) : [...s, t.id]))
                      }
                      className="accent-navy-600"
                    />
                    <label htmlFor={`${id}-${t.id}`} className="min-w-0 flex-1 text-body-sm text-ink">
                      {t.nome}
                    </label>
                    <span className="shrink-0 text-caption text-ink-muted">{ROTULOS_FINALIDADE[t.finalidade]}</span>
                  </li>
                ))}
              </ul>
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
