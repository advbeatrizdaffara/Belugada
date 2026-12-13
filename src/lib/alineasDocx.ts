import type PizZip from "pizzip";

/** Separa as alíneas dentro do texto preenchido; some na divisão dos parágrafos. */
export const MARCA_ALINEA = "⁣";

const RECUO = '<w:ind w:left="720" w:firstLine="0"/>';
/** Elementos de w:pPr que vêm depois de w:ind no esquema do Word. */
const DEPOIS_DO_RECUO =
  /<w:(contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)\b/;

function comRecuo(pPr: string): string {
  const semRecuo = pPr.replace(/<w:ind\b[^>]*\/>/g, "");
  if (!semRecuo || semRecuo === "<w:pPr/>") return `<w:pPr>${RECUO}</w:pPr>`;
  const posicao = semRecuo.search(DEPOIS_DO_RECUO);
  if (posicao >= 0) return semRecuo.slice(0, posicao) + RECUO + semRecuo.slice(posicao);
  return semRecuo.replace("</w:pPr>", `${RECUO}</w:pPr>`);
}

const trecho = (rPr: string, texto: string) => `<w:r>${rPr}<w:t xml:space="preserve">${texto}</w:t></w:r>`;

function emNegrito(rPr: string): string {
  if (!rPr) return "<w:rPr><w:b/><w:bCs/></w:rPr>";
  if (/<w:b\/>/.test(rPr)) return rPr;
  // w:b vem logo depois de w:rStyle e w:rFonts
  const inicio = rPr.match(/^<w:rPr>(<w:rStyle\b[^>]*\/>)?(<w:rFonts\b[^>]*\/>)?/)?.[0] ?? "<w:rPr>";
  return `${inicio}<w:b/><w:bCs/>${rPr.slice(inicio.length)}`;
}

/** "a) texto" → "a)" em negrito, como nos modelos do escritório. */
function alinea(rPr: string, texto: string): string {
  const m = texto.match(/^([a-h]\))(\s[\s\S]*)$/);
  return m ? trecho(emNegrito(rPr), m[1]) + trecho(rPr, m[2]) : trecho(rPr, texto);
}

function dividirParagrafo(paragrafo: string): string {
  const abertura = paragrafo.match(/^<w:p\b[^>]*>/)![0];
  const pPr = paragrafo.slice(abertura.length).match(/^(<w:pPr\/>|<w:pPr>[\s\S]*?<\/w:pPr>)/)?.[0] ?? "";
  const miolo = paragrafo.slice(abertura.length + pPr.length, -"</w:p>".length);

  const runs = miolo.match(/<w:r\b[^>]*>(?:(?!<\/w:r>)[\s\S])*<\/w:r>/g) ?? [];
  const run = runs.find((r) => r.includes(MARCA_ALINEA));
  if (!run) return paragrafo;

  const rPr = run.match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] ?? "";
  const texto = [...run.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("");
  const posicao = miolo.indexOf(run);
  const antes = miolo.slice(0, posicao);
  const depois = miolo.slice(posicao + run.length);
  const itens = texto.split(MARCA_ALINEA);

  return itens
    .map((item, i) => {
      const inicio = i === 0 ? antes : "";
      const fim = i === itens.length - 1 ? depois : "";
      return `${abertura}${comRecuo(pPr)}${inicio}${alinea(rPr, item)}${fim}</w:p>`;
    })
    .join("");
}

/** Transforma cada parágrafo com MARCA_ALINEA em um parágrafo recuado por alínea. */
export function dividirAlineas(zip: PizZip): void {
  for (const parte of zip.file(/^word\/(document|header\d*|footer\d*)\.xml$/)) {
    const xml = parte.asText();
    if (!xml.includes(MARCA_ALINEA)) continue;
    const novo = xml.replace(/<w:p(?=[\s>])[^>]*(?<!\/)>(?:(?!<\/w:p>)[\s\S])*<\/w:p>/g, (p) =>
      p.includes(MARCA_ALINEA) ? dividirParagrafo(p) : p
    );
    zip.file(parte.name, novo);
  }
}
