import JSZip from "jszip";
import type { DocumentoEmpresa } from "@/lib/documentosEmpresa";

/** Download, no navegador, dos modelos com a empresa preenchida e lacunas grifadas. */

type Natureza = "TRABALHISTA" | "CIVEL";
type Modelo = Pick<DocumentoEmpresa, "id" | "nome">;
type Baixado = { blob: Blob; nome: string; empresa: string };

/** Pergunta antes de baixar quando faltam dados no cadastro da empresa. */
export function confirmarDadosEmFalta(faltam: string[]): boolean {
  if (faltam.length === 0) return true;
  const quebra = String.fromCharCode(10);
  return confirm(
    [
      "Faltam dados no cadastro desta empresa:",
      faltam.map((f) => `- ${f}`).join(quebra),
      "Eles vão sair como XXXXX grifado em amarelo. Baixar assim mesmo?",
    ].join(quebra + quebra)
  );
}

async function buscar(empresaId: string, natureza: Natureza, doc: Modelo, unidadeId: string): Promise<Baixado | string> {
  const consulta = new URLSearchParams({ empresaId, templateId: doc.id, natureza, ...(unidadeId ? { unidadeId } : {}) });
  const res = await fetch(`/api/modelos-para-preencher?${consulta}`).catch(() => null);
  if (res?.ok) {
    const cabecalho = (nome: string) => decodeURIComponent(res.headers.get(nome) ?? "");
    return {
      blob: await res.blob(),
      nome: cabecalho("X-Nome-Arquivo") || doc.nome,
      empresa: cabecalho("X-Nome-Empresa"),
    };
  }
  const data = await res?.json().catch(() => null);
  return data?.error || "Não foi possível baixar. Tente de novo.";
}

function salvar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Devolve a mensagem de erro, ou null se baixou. */
export async function baixarModeloParaPreencher(
  empresaId: string,
  natureza: Natureza,
  doc: Modelo,
  /** "" = CNPJ principal */
  unidadeId = ""
): Promise<string | null> {
  const res = await buscar(empresaId, natureza, doc, unidadeId);
  if (typeof res === "string") return `${doc.nome}: ${res}`;
  salvar(res.blob, `${res.nome}.docx`);
  return null;
}

/**
 * Um .zip "Modelos - Empresa" com todos os arquivos juntos, sem subpastas.
 * Busca um documento por vez: a Vercel limita o tamanho de cada resposta.
 */
export async function baixarTodosParaPreencher(
  empresaId: string,
  natureza: Natureza,
  documentos: Modelo[],
  aoAvancar: (feitos: number) => void,
  unidadeId = ""
): Promise<string | null> {
  const zip = new JSZip();
  const usados = new Set<string>();
  const falhas: string[] = [];
  let empresa = "";

  for (const [i, doc] of documentos.entries()) {
    const res = await buscar(empresaId, natureza, doc, unidadeId);
    if (typeof res === "string") {
      falhas.push(`${doc.nome} (${res})`);
    } else {
      empresa = res.empresa;
      let arquivo = `${res.nome}.docx`;
      for (let n = 2; usados.has(arquivo.toLowerCase()); n++) arquivo = `${res.nome} (${n}).docx`;
      usados.add(arquivo.toLowerCase());
      zip.file(arquivo, res.blob);
    }
    aoAvancar(i + 1);
  }

  if (usados.size > 0) {
    salvar(await zip.generateAsync({ type: "blob" }), empresa ? `Modelos - ${empresa}.zip` : "Modelos.zip");
  }
  return falhas.length ? `Ficaram de fora: ${falhas.join("; ")}` : null;
}
