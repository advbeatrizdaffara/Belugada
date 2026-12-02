"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { gerarModeloPlanilha, lerPlanilha, MAX_LINHAS_PLANILHA, type LeituraPlanilha } from "@/lib/planilhaFuncionarios";

interface ResultadoLinha {
  linha: number;
  nome: string;
  cpf: string;
  ok: boolean;
  erros: string[];
  faltando: string[];
}

type Etapa = "escolher" | "conferindo" | "previa" | "importando" | "pronto";

function formatarCpf(cpf: string): string {
  const d = cpf.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : cpf;
}

export function ImportarFuncionarios({ empresaId, hrefLista }: { empresaId: string; hrefLista: string }) {
  const router = useRouter();
  const inputArquivo = useRef<HTMLInputElement>(null);
  const [etapa, setEtapa] = useState<Etapa>("escolher");
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [leitura, setLeitura] = useState<LeituraPlanilha | null>(null);
  const [resultados, setResultados] = useState<ResultadoLinha[]>([]);
  const [criados, setCriados] = useState(0);
  const [erro, setErro] = useState("");
  const [baixandoModelo, setBaixandoModelo] = useState(false);

  const prontas = resultados.filter((r) => r.ok);
  const comErro = resultados.filter((r) => !r.ok);
  const incompletas = prontas.filter((r) => r.faltando.length > 0).length;

  async function baixarModelo() {
    setBaixandoModelo(true);
    try {
      const blob = await gerarModeloPlanilha();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "modelo-funcionarios.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setBaixandoModelo(false);
    }
  }

  async function enviar(linhas: LeituraPlanilha["entradas"], importar: boolean) {
    const res = await fetch(`/api/empresas/${empresaId}/funcionarios/importar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linhas, importar }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    return { ok: !!res?.ok, data: data ?? {} };
  }

  async function escolherArquivo(arquivo: File | undefined) {
    if (!arquivo) return;
    setErro("");
    setNomeArquivo(arquivo.name);
    setEtapa("conferindo");
    try {
      const lida = await lerPlanilha(arquivo);
      if (lida.faltamObrigatorias.length > 0) {
        throw new Error(
          `A planilha precisa das colunas ${lida.faltamObrigatorias.join(" e ")}. Use o modelo para conferir os nomes das colunas.`
        );
      }
      if (lida.entradas.length === 0) throw new Error("A planilha não tem nenhum funcionário preenchido.");
      if (lida.entradas.length > MAX_LINHAS_PLANILHA) {
        throw new Error(`São ${lida.entradas.length} linhas. Envie até ${MAX_LINHAS_PLANILHA} por vez.`);
      }

      const { ok, data } = await enviar(lida.entradas, false);
      if (!ok) throw new Error(data.error || "Não foi possível conferir a planilha.");
      setLeitura(lida);
      setResultados(data.resultados ?? []);
      setEtapa("previa");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível ler a planilha.");
      setEtapa("escolher");
    } finally {
      if (inputArquivo.current) inputArquivo.current.value = "";
    }
  }

  async function importar() {
    if (!leitura) return;
    setErro("");
    setEtapa("importando");
    const { ok, data } = await enviar(leitura.entradas, true);
    if (!ok) {
      setErro(data.error || "Não foi possível importar. Tente de novo.");
      if (data.resultados) setResultados(data.resultados);
      setEtapa("previa");
      return;
    }
    setCriados(data.criados ?? 0);
    setEtapa("pronto");
    router.refresh();
  }

  function recomecar() {
    setEtapa("escolher");
    setLeitura(null);
    setResultados([]);
    setErro("");
    setNomeArquivo("");
  }

  if (etapa === "pronto") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Importação concluída</CardTitle>
          <CardDescription>{criados} funcionário(s) cadastrado(s).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {incompletas > 0 && (
            <p className="text-body-sm text-ink">
              {incompletas} ficaram com o cadastro incompleto. Na lista eles aparecem marcados; abra cada um e use
              &quot;Editar&quot; para completar o que faltar.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Link href={hrefLista}>
              <Button variant="primary" className="text-body-sm">
                Ver funcionários
              </Button>
            </Link>
            <Button variant="secondary" className="text-body-sm" onClick={recomecar}>
              Importar outra planilha
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Baixe o modelo</CardTitle>
          <CardDescription>
            Só Nome completo e CPF são obrigatórios. Preencha o que tiver; o resto dá para completar depois, um por um.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="secondary" className="text-body-sm" onClick={baixarModelo} loading={baixandoModelo}>
            Baixar modelo (.xlsx)
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Envie a planilha</CardTitle>
          <CardDescription>
            Excel (.xlsx) ou .csv, até {MAX_LINHAS_PLANILHA} funcionários. Nada é salvo antes de você conferir.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <input
            ref={inputArquivo}
            type="file"
            accept=".xlsx,.csv"
            aria-label="Planilha de funcionários"
            onChange={(e) => escolherArquivo(e.target.files?.[0])}
            disabled={etapa === "conferindo" || etapa === "importando"}
            className="block w-full text-body-sm text-ink file:mr-3 file:rounded-pa-md file:border file:border-border file:bg-surface file:px-3 file:py-2 file:text-body-sm file:text-ink hover:file:bg-surface-alt"
          />
          {etapa === "conferindo" && (
            <p className="text-body-sm text-ink-muted" role="status">
              Conferindo {nomeArquivo}...
            </p>
          )}
          {erro && etapa === "escolher" && (
            <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
              {erro}
            </p>
          )}
        </CardContent>
      </Card>

      {(etapa === "previa" || etapa === "importando") && leitura && (
        <Card>
          <CardHeader>
            <CardTitle>3. Confira e importe</CardTitle>
            <CardDescription>
              {nomeArquivo}: {prontas.length} pronto(s) para importar
              {comErro.length > 0 && `, ${comErro.length} com erro (ficam de fora)`}
              {incompletas > 0 && ` · ${incompletas} com cadastro incompleto`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {leitura.colunasIgnoradas.length > 0 && (
              <p className="text-caption text-ink-muted">
                Colunas não reconhecidas, ignoradas: {leitura.colunasIgnoradas.join(", ")}.
              </p>
            )}

            <div className="max-h-[28rem] overflow-auto rounded-pa-md border border-border">
              <table className="w-full text-left text-body-sm">
                <thead className="sticky top-0 bg-surface">
                  <tr className="border-b border-border text-ink-muted">
                    <th className="px-3 py-2 font-medium">Linha</th>
                    <th className="px-3 py-2 font-medium">Nome</th>
                    <th className="px-3 py-2 font-medium">CPF</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {resultados.map((r) => (
                    <tr key={r.linha} className="border-b border-border align-top last:border-0">
                      <td className="px-3 py-2 text-ink-muted">{r.linha}</td>
                      <td className="px-3 py-2 text-ink">{r.nome || "-"}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-ink">{formatarCpf(r.cpf) || "-"}</td>
                      <td className="px-3 py-2">
                        {r.ok ? (
                          <>
                            <span className="text-green-700 dark:text-green-400">Pronto</span>
                            {r.faltando.length > 0 && (
                              <span className="block text-caption text-ink-muted">
                                Falta: {r.faltando.join(", ")}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-red-600 dark:text-red-400">{r.erros.join(" ")}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {erro && (
              <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                {erro}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                className="text-body-sm"
                onClick={importar}
                disabled={prontas.length === 0}
                loading={etapa === "importando"}
              >
                {prontas.length === 0 ? "Nada para importar" : `Importar ${prontas.length} funcionário(s)`}
              </Button>
              <Button variant="secondary" className="text-body-sm" onClick={recomecar} disabled={etapa === "importando"}>
                Escolher outro arquivo
              </Button>
            </div>
            {comErro.length > 0 && (
              <p className="text-caption text-ink-muted">
                Para incluir as linhas com erro, corrija a planilha e envie de novo: quem já foi importado aparece como
                &quot;Já cadastrado nesta empresa&quot; e não é duplicado.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
