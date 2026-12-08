import JSZip from "jszip";
import type { DocumentoEmpresa } from "@/lib/documentosEmpresa";
import { NOME_SEM_PASTA, type PastaResumo } from "@/lib/pastas";
import { sanitizarNomeArquivo } from "@/lib/sanitizarNomeArquivo";

/** Download, no navegador, dos modelos com a empresa preenchida e lacunas grifadas. */

type Natureza = "TRABALHISTA" | "CIVEL";
type Modelo = Pick<DocumentoEmpresa, "id" | "nome" | "pastaId">;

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

async function buscar(empresaId: string, natureza: Natureza, doc: Modelo, unidadeId: string): Promise<Blob | string> {
  const consulta = new URLSearchParams({ empresaId, templateId: doc.id, natureza, ...(unidadeId ? { unidadeId } : {}) });
  const res = await fetch(`/api/modelos-para-preencher?${consulta}`).catch(() => null);
  if (res?.ok) return res.blob();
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

const nomeArquivo = (nome: string) => sanitizarNomeArquivo(nome) || "modelo";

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
  salvar(res, `${nomeArquivo(doc.nome)}.docx`);
  return null;
}

/**
 * Um .zip com uma pasta por pasta da biblioteca. Busca um documento por vez:
 * a Vercel limita o tamanho de cada resposta.
 */
export async function baixarTodosParaPreencher(
  empresaId: string,
  natureza: Natureza,
  documentos: Modelo[],
  pastas: PastaResumo[],
  aoAvancar: (feitos: number) => void,
  unidadeId = ""
): Promise<string | null> {
  const zip = new JSZip();
  const nomePasta = new Map(pastas.map((p) => [p.id, p.nome]));
  const usados = new Set<string>();
  const falhas: string[] = [];

  for (const [i, doc] of documentos.entries()) {
    const res = await buscar(empresaId, natureza, doc, unidadeId);
    if (typeof res === "string") {
      falhas.push(`${doc.nome} (${res})`);
    } else {
      const pasta = nomeArquivo((doc.pastaId && nomePasta.get(doc.pastaId)) || NOME_SEM_PASTA);
      const base = `${pasta}/${nomeArquivo(doc.nome)}`;
      let caminho = `${base}.docx`;
      for (let n = 2; usados.has(caminho.toLowerCase()); n++) caminho = `${base}-${n}.docx`;
      usados.add(caminho.toLowerCase());
      zip.file(caminho, res);
    }
    aoAvancar(i + 1);
  }

  if (usados.size > 0) salvar(await zip.generateAsync({ type: "blob" }), "modelos-para-preencher.zip");
  return falhas.length ? `Ficaram de fora: ${falhas.join("; ")}` : null;
}
