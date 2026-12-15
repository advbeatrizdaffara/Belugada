import PizZip from "pizzip";
import { VARIAVEIS_DISPONIVEIS } from "@/lib/variaveis-disponiveis";

const CONHECIDAS = new Set([
  ...VARIAVEIS_DISPONIVEIS.map((v) => v.key),
  // colunas das listas (ex: [[linha]] dentro de [[#trajeto_linhas]])
  ...VARIAVEIS_DISPONIVEIS.flatMap((v) => v.itens ?? []),
]);

/**
 * Lê as variáveis [[campo]] de um .docx. Remove as tags antes de procurar: o
 * Word costuma partir "[[campo]]" em vários trechos, e o docxtemplater as
 * preenche mesmo assim. Inclui cabeçalho/rodapé e blocos [[#lista]].
 * Lança se o arquivo não for um .docx legível.
 */
export function lerVariaveisDocx(buffer: Buffer): string[] {
  const zip = new PizZip(buffer);
  if (!zip.file("word/document.xml")) throw new Error("Arquivo .docx inválido.");

  const variaveis = new Set<string>();
  for (const parte of zip.file(/^word\/(document|header\d*|footer\d*)\.xml$/)) {
    const texto = parte.asText().replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");
    // [[EMPRESA_RAZAO_SOCIAL]] é a mesma variável, só que em maiúsculas (ver parserTag)
    for (const m of texto.matchAll(/\[\[[#^/]?\s*([a-zA-Z0-9_]+)\s*\]\]/g)) variaveis.add(m[1].toLowerCase());
  }
  return [...variaveis];
}

/** Variáveis que o sistema não sabe preencher — provável erro de digitação. */
export function variaveisDesconhecidas(variaveis: string[]): string[] {
  return variaveis.filter((v) => !CONHECIDAS.has(v));
}
