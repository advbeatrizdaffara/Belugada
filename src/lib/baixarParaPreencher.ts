import JSZip from "jszip";
import type { DocumentoEmpresa } from "@/lib/documentosEmpresa";
import { NOME_SEM_PASTA, type PastaResumo } from "@/lib/pastas";
import { sanitizarNomeArquivo } from "@/lib/sanitizarNomeArquivo";

/** Download, no navegador, dos modelos com a empresa preenchida e lacunas grifadas. */

type Natureza = "TRABALHISTA" | "CIVEL";

async function buscar(empresaId: string, natureza: Natureza, doc: DocumentoEmpresa): Promise<Blob | string> {
  const consulta = new URLSearchParams({ templateId: doc.id, natureza });
  const res = await fetch(`/api/admin/empresas/${empresaId}/modelos-para-preencher?${consulta}`).catch(() => null);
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
  doc: DocumentoEmpresa
): Promise<string | null> {
  const res = await buscar(empresaId, natureza, doc);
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
  documentos: DocumentoEmpresa[],
  pastas: PastaResumo[],
  aoAvancar: (feitos: number) => void
): Promise<string | null> {
  const zip = new JSZip();
  const nomePasta = new Map(pastas.map((p) => [p.id, p.nome]));
  const usados = new Set<string>();
  const falhas: string[] = [];

  for (const [i, doc] of documentos.entries()) {
    const res = await buscar(empresaId, natureza, doc);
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
