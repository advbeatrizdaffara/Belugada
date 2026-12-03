import PizZip from "pizzip";

// Caracteres de uso privado: cercam a lacuna durante o preenchimento e somem no
// arquivo final. Assim só o que o sistema inseriu é grifado, nunca um "XXXXX"
// que já estivesse no texto do modelo.
const INICIO = "";
const FIM = "";

export const LACUNA = `${INICIO}XXXXX${FIM}`;

const PARTES_COM_TEXTO = /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/;
// um trecho de texto (w:r) que não contém outro dentro
const TRECHO = /<w:r(?=[\s>])[^>]*(?<!\/)>(?:(?!<w:r[\s>])[\s\S])*?<\/w:r>/g;
// elementos que, no formato do Word, vêm depois do grifo dentro de w:rPr
const DEPOIS_DO_GRIFO = /<w:(u|effect|bdr|shd|fitText|vertAlign|rtl|cs|em|lang|eastAsianLayout|specVanish|oMath|rPrChange)(?=[\s/>])/;

function comGrifo(propriedades: string): string {
  const interno = propriedades
    .replace(/^<w:rPr\s*\/>$|^<w:rPr[^>]*>|<\/w:rPr>$/g, "")
    .replace(/<w:highlight[^>]*\/>/g, "");
  const grifo = '<w:highlight w:val="yellow"/>';
  const posicao = interno.search(DEPOIS_DO_GRIFO);
  const novo = posicao < 0 ? interno + grifo : interno.slice(0, posicao) + grifo + interno.slice(posicao);
  return `<w:rPr>${novo}</w:rPr>`;
}

/** Divide o trecho para que cada lacuna fique sozinha, com fundo amarelo. */
function dividirTrecho(trecho: string): string {
  if (!trecho.includes(INICIO)) return trecho;
  const abertura = trecho.match(/^<w:r[^>]*>/)![0];
  let corpo = trecho.slice(abertura.length, -"</w:r>".length);
  const propriedades = corpo.match(/^\s*(<w:rPr\s*\/>|<w:rPr[\s>][\s\S]*?<\/w:rPr>)/)?.[0] ?? "";
  corpo = corpo.slice(propriedades.length);
  const normal = propriedades.trim();

  const saida: string[] = [];
  let pendente = "";
  const fechar = () => {
    if (pendente) saida.push(`${abertura}${normal}${pendente}</w:r>`);
    pendente = "";
  };

  const filhos = corpo.split(/(<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>)/);
  for (const filho of filhos) {
    const texto = filho.match(/^<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>$/)?.[1];
    if (texto === undefined) {
      pendente += filho;
      continue;
    }
    for (const pedaco of texto.split(new RegExp(`(${INICIO}[^${FIM}]*${FIM})`))) {
      if (!pedaco) continue;
      const lacuna = pedaco.startsWith(INICIO);
      const limpo = pedaco.replaceAll(INICIO, "").replaceAll(FIM, "");
      const elemento = `<w:t xml:space="preserve">${limpo}</w:t>`;
      if (!lacuna) {
        pendente += elemento;
        continue;
      }
      fechar();
      saida.push(`${abertura}${comGrifo(normal || "<w:rPr/>")}${elemento}</w:r>`);
    }
  }
  fechar();
  return saida.join("");
}

export function destacarLacunas(docx: Buffer): Buffer {
  const zip = new PizZip(docx);
  for (const nome of Object.keys(zip.files).filter((n) => PARTES_COM_TEXTO.test(n))) {
    const xml = zip.files[nome].asText();
    if (!xml.includes(INICIO)) continue;
    const novo = xml.replace(TRECHO, dividirTrecho).replaceAll(INICIO, "").replaceAll(FIM, "");
    zip.file(nome, novo);
  }
  return zip.generate({ type: "nodebuffer", compression: "DEFLATE" });
}
