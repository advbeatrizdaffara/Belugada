import PizZip from "pizzip";

/**
 * Junta vários .docx em um só, para imprimir de uma vez. Cada via é uma seção:
 * começa em folha nova, com o próprio cabeçalho, rodapé, estilos e numeração.
 * Roda no navegador.
 */

export interface OpcoesImpressao {
  vias: number;
  /** true = cada via começa em página ímpar, para não dividir folha com outra. */
  frenteEVerso: boolean;
}

const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const TIPO_PARTE = "application/vnd.openxmlformats-officedocument.wordprocessingml";

const ORDEM_SECAO = [
  "headerReference", "footerReference", "footnotePr", "endnotePr", "type", "pgSz", "pgMar", "paperSrc", "pgBorders",
  "lnNumType", "pgNumType", "cols", "formProt", "vAlign", "noEndnote", "titlePg", "textDirection", "bidi", "rtlGutter",
  "docGrid", "printerSettings", "sectPrChange",
];
const ORDEM_TEXTO = [
  "rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike", "dstrike", "outline", "shadow", "emboss",
  "imprint", "noProof", "snapToGrid", "vanish", "webHidden", "color", "spacing", "w", "kern", "position", "sz", "szCs",
  "highlight", "u", "effect", "bdr", "shd", "fitText", "vertAlign", "rtl", "cs", "em", "lang", "eastAsianLayout",
  "specVanish", "oMath",
];
const ORDEM_PARAGRAFO = [
  "pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr", "suppressLineNumbers", "pBdr",
  "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap", "overflowPunct", "topLinePunct", "autoSpaceDE",
  "autoSpaceDN", "bidi", "adjustRightInd", "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents",
  "suppressOverlap", "jc", "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle",
  "rPr", "sectPr", "pPrChange",
];

function escapar(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Elementos filhos diretos de um trecho de XML. */
function filhos(xml: string): { nome: string; xml: string }[] {
  const lista: { nome: string; xml: string }[] = [];
  const marca = /<(\/?)([A-Za-z_][\w:.-]*)((?:[^<>"]|"[^"]*")*?)(\/?)>/g;
  let nivel = 0;
  let inicio = 0;
  let nome = "";
  for (let m = marca.exec(xml); m; m = marca.exec(xml)) {
    const [tudo, fecha, tag, , sozinho] = m;
    if (fecha) {
      if (--nivel === 0) lista.push({ nome, xml: xml.slice(inicio, m.index + tudo.length) });
    } else if (sozinho) {
      if (nivel === 0) lista.push({ nome: tag, xml: tudo });
    } else if (nivel++ === 0) {
      inicio = m.index;
      nome = tag;
    }
  }
  return lista;
}

/** Conteúdo de um elemento, sem a tag de abertura e a de fechamento. */
function miolo(xml: string): string {
  if (/^<[^>]*\/>$/.test(xml)) return "";
  return xml.slice(xml.indexOf(">") + 1, xml.lastIndexOf("</"));
}

function ordenar(itens: { nome: string; xml: string }[], ordem: string[]): string {
  const posicao = (nome: string) => {
    const i = ordem.indexOf(nome.replace(/^w:/, ""));
    return i < 0 ? ordem.length : i;
  };
  return [...itens].sort((a, b) => posicao(a.nome) - posicao(b.nome)).map((i) => i.xml).join("");
}

const ler = (zip: PizZip, caminho: string) => zip.file(caminho)?.asText() ?? "";

interface Relacao {
  id: string;
  tipo: string;
  alvo: string;
  externa: boolean;
}

function relacoes(xml: string): Relacao[] {
  return [...xml.matchAll(/<Relationship\b[^>]*\/?>/g)].map((m) => {
    const atributo = (n: string) => m[0].match(new RegExp(`\\b${n}="([^"]*)"`))?.[1] ?? "";
    return { id: atributo("Id"), tipo: atributo("Type"), alvo: atributo("Target"), externa: atributo("TargetMode") === "External" };
  });
}

const xmlDaRelacao = (r: Relacao) =>
  `<Relationship Id="${r.id}" Type="${r.tipo}" Target="${r.alvo}"${r.externa ? ' TargetMode="External"' : ""}/>`;

/** "media/a.png" (relativo a word/) → "word/media/a.png". */
const caminhoDe = (alvo: string) => (alvo.startsWith("/") ? alvo.slice(1) : `word/${alvo}`);

class Destino {
  private tipos: string;
  private rels: string;
  estilos: string;
  numeracoesAbstratas: string[] = [];
  numeracoes: string[] = [];
  private novaRelacao = 0;

  readonly zip: PizZip;

  constructor(zip: PizZip) {
    this.zip = zip;
    this.tipos = ler(zip, "[Content_Types].xml");
    this.rels = ler(zip, "word/_rels/document.xml.rels");
    this.estilos = ler(zip, "word/styles.xml");
  }

  relacionar(tipo: string, alvo: string, externa = false): string {
    const id = `rIdJ${++this.novaRelacao}`;
    this.rels = this.rels.replace("</Relationships>", `${xmlDaRelacao({ id, tipo, alvo, externa })}</Relationships>`);
    return id;
  }

  declararParte(caminho: string, tipo: string) {
    if (!this.tipos.includes(`PartName="/${caminho}"`)) {
      this.tipos = this.tipos.replace("</Types>", `<Override PartName="/${caminho}" ContentType="${tipo}"/></Types>`);
    }
  }

  declararExtensoes(tipos: string) {
    for (const m of tipos.matchAll(/<Default\b[^>]*Extension="([^"]+)"[^>]*\/>/g)) {
      if (!new RegExp(`Extension="${escapar(m[1])}"`, "i").test(this.tipos)) {
        this.tipos = this.tipos.replace("</Types>", `${m[0]}</Types>`);
      }
    }
  }

  gravar() {
    if (this.numeracoes.length) {
      const atual = ler(this.zip, "word/numbering.xml");
      const abertura = atual.match(/^[\s\S]*?<w:numbering\b[^>]*>/)?.[0] ??
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="${W}" xmlns:r="${REL}">`;
      this.zip.file("word/numbering.xml", `${abertura}${this.numeracoesAbstratas.join("")}${this.numeracoes.join("")}</w:numbering>`);
      this.declararParte("word/numbering.xml", `${TIPO_PARTE}.numbering+xml`);
      if (!relacoes(this.rels).some((r) => r.tipo === `${REL}/numbering`)) this.relacionar(`${REL}/numbering`, "numbering.xml");
    }
    if (this.estilos) this.zip.file("word/styles.xml", this.estilos);
    this.zip.file("[Content_Types].xml", this.tipos);
    this.zip.file("word/_rels/document.xml.rels", this.rels);
  }
}

/** Um documento de origem, já adaptado para conviver com os outros. */
interface Origem {
  /** Conteúdo do corpo, sem a última seção. */
  corpo: string;
  secaoFinal: string;
  numeracaoAbstrata: string[];
  numeracao: string[];
}

interface Estilos {
  padroesTexto: string;
  padroesParagrafo: string;
  lista: { id: string; xml: string }[];
}

function lerEstilos(xml: string): Estilos {
  return {
    padroesTexto: miolo(xml.match(/<w:rPrDefault\b[^>]*?(?:\/>|>[\s\S]*?<\/w:rPrDefault>)/)?.[0] ?? "<w:x/>"),
    padroesParagrafo: miolo(xml.match(/<w:pPrDefault\b[^>]*?(?:\/>|>[\s\S]*?<\/w:pPrDefault>)/)?.[0] ?? "<w:x/>"),
    lista: [...xml.matchAll(/<w:style\b[^>]*?(?:\/>|>[\s\S]*?<\/w:style>)/g)].map((m) => ({
      id: m[0].match(/w:styleId="([^"]*)"/)?.[1] ?? "",
      xml: m[0],
    })),
  };
}

/** Acrescenta ao w:rPr/w:pPr do estilo o que os padrões do documento definiam. */
function comPadroes(estilo: string, tag: "w:rPr" | "w:pPr", padroes: string, ordem: string[]): string {
  const herdados = filhos(miolo(padroes || "<w:x/>"));
  if (herdados.length === 0) return estilo;
  const partes = filhos(miolo(estilo));
  const atual = partes.find((p) => p.nome === tag);
  const proprios = atual ? filhos(miolo(atual.xml)) : [];
  const nomes = new Set(proprios.map((p) => p.nome));
  const novo = `<${tag}>${ordenar([...proprios, ...herdados.filter((h) => !nomes.has(h.nome))], ordem)}</${tag}>`;
  const demais = partes.filter((p) => p.nome !== tag);
  // w:pPr e w:rPr vêm antes de tblPr, trPr, tcPr e tblStylePr
  let posicao = demais.findIndex((p) => /^w:(tblPr|trPr|tcPr|tblStylePr)$/.test(p.nome) || (tag === "w:pPr" && p.nome === "w:rPr"));
  if (posicao < 0) posicao = demais.length;
  demais.splice(posicao, 0, { nome: tag, xml: novo });
  const abertura = estilo.match(/^<w:style\b[^>]*?>/)![0].replace(/\/>$/, ">");
  return `${abertura}${demais.map((d) => d.xml).join("")}</w:style>`;
}

/**
 * Traz os estilos da origem para o destino. Estilo igual é reaproveitado;
 * diferente entra com outro nome. Devolve como trocar as referências.
 */
function juntarEstilos(destino: Destino, base: Estilos, origem: Estilos, n: number) {
  const padroesDiferentes =
    origem.padroesTexto !== base.padroesTexto || origem.padroesParagrafo !== base.padroesParagrafo;
  const naBase = new Map(base.lista.map((e) => [e.id, e.xml]));
  const novos = new Map<string, string>();
  for (const e of origem.lista) {
    if (!naBase.has(e.id)) novos.set(e.id, e.id);
    else if (padroesDiferentes || naBase.get(e.id) !== e.xml) novos.set(e.id, `${e.id}_j${n}`);
  }
  const trocar = (xml: string) =>
    xml.replace(/<w:(pStyle|rStyle|tblStyle|basedOn|link|next|styleLink|numStyleLink) w:val="([^"]*)"/g, (tudo, tag, id) =>
      novos.has(id) ? `<w:${tag} w:val="${novos.get(id)}"` : tudo
    );

  let paragrafoPadrao = "";
  const acrescentar = origem.lista
    .filter((e) => novos.has(e.id))
    .map((e) => {
      const id = novos.get(e.id)!;
      const ehParagrafo = /w:type="paragraph"/.test(e.xml);
      const ehPadrao = /w:default="(1|true)"/.test(e.xml);
      let xml = e.xml;
      if (padroesDiferentes && ehParagrafo && !xml.includes("<w:basedOn ")) {
        xml = comPadroes(xml, "w:pPr", origem.padroesParagrafo, ORDEM_PARAGRAFO);
        xml = comPadroes(xml, "w:rPr", origem.padroesTexto, ORDEM_TEXTO);
      }
      if (ehParagrafo && ehPadrao && id !== e.id) paragrafoPadrao = id;
      xml = trocar(xml)
        .replace(/ w:default="[^"]*"/, "")
        .replace(`w:styleId="${e.id}"`, `w:styleId="${id}"`);
      return id === e.id ? xml : xml.replace(/<w:name w:val="([^"]*)"/, `<w:name w:val="$1 (${n})"`);
    });
  if (acrescentar.length) destino.estilos = destino.estilos.replace("</w:styles>", `${acrescentar.join("")}</w:styles>`);

  /** Parágrafo sem estilo usaria o padrão do primeiro documento. */
  const marcarParagrafos = (xml: string) => {
    if (!paragrafoPadrao) return xml;
    const estilo = `<w:pStyle w:val="${paragrafoPadrao}"/>`;
    return xml
      .replace(/<w:p(\s[^>]*)?\/>/g, (_, a) => `<w:p${a ?? ""}><w:pPr>${estilo}</w:pPr></w:p>`)
      .replace(/<w:p(\s[^>]*)?>(?!<w:pPr)/g, (tudo) => `${tudo}<w:pPr>${estilo}</w:pPr>`)
      .replace(/<w:pPr\/>/g, `<w:pPr>${estilo}</w:pPr>`)
      .replace(/<w:pPr>(?!<w:pStyle )/g, `<w:pPr>${estilo}`);
  };

  return (xml: string) => marcarParagrafos(trocar(xml));
}

/** Tira o que não pode se repetir dentro de um mesmo arquivo. */
function limpar(xml: string): string {
  return xml
    .replace(/<w:(bookmarkStart|bookmarkEnd|commentRangeStart|commentRangeEnd|commentReference)\b[^>]*\/>/g, "")
    .replace(/ w14:(paraId|textId)="[^"]*"/g, "");
}

/** Total de páginas passa a ser o do documento, não o do arquivo juntado. */
const porSecao = (xml: string) =>
  xml.replace(/(<w:instrText\b[^>]*>[^<]*)NUMPAGES/g, "$1SECTIONPAGES").replace(/(w:instr="[^"]*)NUMPAGES/g, "$1SECTIONPAGES");

/** Prefixos de XML declarados na raiz de cada origem precisam existir no destino. */
function juntarNamespaces(raiz: string, outra: string): string {
  let nova = raiz;
  for (const m of outra.matchAll(/ xmlns:(\w+)="[^"]*"/g)) {
    if (!nova.includes(` xmlns:${m[1]}=`)) nova = nova.replace(/>$/, `${m[0]}>`);
  }
  return nova;
}

/** Copia cabeçalhos, rodapés, imagens e links da origem; devolve os novos ids. */
function copiarRelacoes(destino: Destino, zip: PizZip, corpo: string, n: number, adaptar: (xml: string) => string) {
  const ids = new Map<string, string>();
  const copiarArquivo = (alvo: string) => {
    const nome = alvo.replace(/([^/]+)$/, `j${n}_$1`);
    const arquivo = zip.file(caminhoDe(alvo));
    if (arquivo) destino.zip.file(caminhoDe(nome), arquivo.asUint8Array(), { binary: true });
    return nome;
  };

  for (const r of relacoes(ler(zip, "word/_rels/document.xml.rels"))) {
    if (!new RegExp(`r:(id|embed|link|pict|dm|lo|qs|cs)="${escapar(r.id)}"`).test(corpo)) continue;
    if (r.externa) {
      ids.set(r.id, destino.relacionar(r.tipo, r.alvo, true));
    } else if (/\/(header|footer)$/.test(r.tipo)) {
      const nome = r.alvo.replace(/([^/]+)$/, `j${n}_$1`);
      destino.zip.file(caminhoDe(nome), adaptar(ler(zip, caminhoDe(r.alvo))));
      destino.declararParte(caminhoDe(nome), `${TIPO_PARTE}.${r.tipo.split("/").pop()}+xml`);
      // imagens usadas dentro do cabeçalho
      const relsDaParte = ler(zip, caminhoDe(r.alvo).replace(/([^/]+)$/, "_rels/$1.rels"));
      if (relsDaParte) {
        const novas = relacoes(relsDaParte).map((x) => xmlDaRelacao(x.externa ? x : { ...x, alvo: copiarArquivo(x.alvo) }));
        destino.zip.file(
          caminhoDe(nome).replace(/([^/]+)$/, "_rels/$1.rels"),
          relsDaParte.replace(/<Relationships\b([^>]*)>[\s\S]*<\/Relationships>/, (_, a) => `<Relationships${a}>${novas.join("")}</Relationships>`)
        );
      }
      ids.set(r.id, destino.relacionar(r.tipo, nome));
    } else {
      ids.set(r.id, destino.relacionar(r.tipo, copiarArquivo(r.alvo)));
    }
  }
  return ids;
}

function separarCorpo(documento: string) {
  const inicio = documento.indexOf("<w:body>");
  const fim = documento.lastIndexOf("</w:body>");
  if (inicio < 0 || fim < 0) throw new Error("Um dos documentos não pôde ser lido.");
  const itens = filhos(documento.slice(inicio + "<w:body>".length, fim));
  const ultimo = itens[itens.length - 1];
  const secaoFinal = ultimo?.nome === "w:sectPr" ? itens.pop()!.xml : "<w:sectPr/>";
  return {
    raiz: documento.slice(0, inicio).match(/<w:document\b[^>]*>/)![0],
    antes: documento.slice(0, inicio),
    corpo: itens.map((i) => i.xml).join(""),
    secaoFinal,
  };
}

function prepararNumeracao(xml: string) {
  const sem = (e: string) => e.replace(/<w:(nsid|tmpl)\b[^>]*\/>/g, "");
  return {
    abstratas: [...xml.matchAll(/<w:abstractNum\b[^>]*>[\s\S]*?<\/w:abstractNum>/g)].map((m) => sem(m[0])),
    numeros: [...xml.matchAll(/<w:num\b[^>]*(?<!\/)>[\s\S]*?<\/w:num>/g)].map((m) => m[0]),
  };
}

/** Cada via tem a própria numeração automática, começando do início. */
function renumerar(origem: Origem, via: number) {
  const soma = (id: string) => Number(id) + via * 1000;
  const referencias = (xml: string) =>
    xml.replace(/<w:numId w:val="(\d+)"/g, (tudo, id) => (id === "0" ? tudo : `<w:numId w:val="${soma(id)}"`));
  return {
    corpo: referencias(origem.corpo),
    abstratas: origem.numeracaoAbstrata.map((a) =>
      a.replace(/w:abstractNumId="(\d+)"/, (_, id) => `w:abstractNumId="${soma(id)}"`)
    ),
    numeros: origem.numeracao.map((x) =>
      x
        .replace(/w:numId="(\d+)"/, (_, id) => `w:numId="${soma(id)}"`)
        .replace(/<w:abstractNumId w:val="(\d+)"/, (_, id) => `<w:abstractNumId w:val="${soma(id)}"`)
    ),
  };
}

/** Ajusta a primeira seção de cada via: onde começa, numeração e cabeçalho próprio. */
function abrirSecao(secao: string, mudancas: { tipo: string; reiniciar: boolean; vazios: Record<string, string> }): string {
  const partes = filhos(miolo(secao));
  const semTipo = partes.filter((p) => p.nome !== "w:type");
  semTipo.push({ nome: "w:type", xml: `<w:type w:val="${mudancas.tipo}"/>` });
  if (mudancas.reiniciar && !semTipo.some((p) => p.nome === "w:pgNumType" && p.xml.includes("w:start="))) {
    const i = semTipo.findIndex((p) => p.nome === "w:pgNumType");
    if (i >= 0) semTipo[i] = { nome: "w:pgNumType", xml: semTipo[i].xml.replace("<w:pgNumType", '<w:pgNumType w:start="1"') };
    else semTipo.push({ nome: "w:pgNumType", xml: '<w:pgNumType w:start="1"/>' });
  }
  // sem referência própria, a seção herdaria o cabeçalho do documento anterior
  const primeiraDiferente = semTipo.some((p) => p.nome === "w:titlePg");
  for (const [chave, id] of Object.entries(mudancas.vazios)) {
    const [parte, tipo] = chave.split(":");
    const nome = `w:${parte}Reference`;
    if (tipo === "first" && !primeiraDiferente) continue;
    if (!semTipo.some((p) => p.nome === nome && p.xml.includes(`w:type="${tipo}"`))) {
      semTipo.push({ nome, xml: `<${nome} w:type="${tipo}" r:id="${id}"/>` });
    }
  }
  return `<w:sectPr>${ordenar(semTipo, ORDEM_SECAO)}</w:sectPr>`;
}

/** Fecha a via com a seção dela, presa ao último parágrafo para não sobrar folha. */
function fecharVia(corpo: string, secao: string): string {
  const itens = filhos(corpo);
  const ultimo = itens[itens.length - 1];
  if (ultimo?.nome !== "w:p" || ultimo.xml.includes("<w:sectPr")) return `${corpo}<w:p><w:pPr>${secao}</w:pPr></w:p>`;

  const abertura = ultimo.xml.match(/^<w:p\b[^>]*?\/?>/)![0].replace(/\/>$/, ">");
  const conteudo = filhos(miolo(ultimo.xml));
  const pPr = conteudo.find((c) => c.nome === "w:pPr");
  const propriedades = [...(pPr ? filhos(miolo(pPr.xml)) : []), { nome: "w:sectPr", xml: secao }];
  const resto = conteudo.filter((c) => c !== pPr).map((c) => c.xml).join("");
  const novo = `${abertura}<w:pPr>${ordenar(propriedades, ORDEM_PARAGRAFO)}</w:pPr>${resto}</w:p>`;
  return itens.slice(0, -1).map((i) => i.xml).join("") + novo;
}

export function juntarDocx(documentos: ArrayBuffer[] | Uint8Array[], opcoes: OpcoesImpressao): Uint8Array {
  if (documentos.length === 0) throw new Error("Nenhum documento para juntar.");
  const zips = documentos.map((d) => new PizZip(d));
  const destino = new Destino(new PizZip(documentos[0]));
  const base = lerEstilos(destino.estilos);
  const temCampoPagina = zips.some((z) =>
    // cabeçalhos e rodapés podem ter qualquer nome de arquivo
    z.file(/^word\/[^/]*\.xml$/).some((f) => /(<w:instrText\b[^>]*>|w:instr=")\s*PAGE\b/.test(f.asText()))
  );

  // o Word não insere a folha em branco quando a numeração reinicia: recusa em vez de misturar folhas
  if (opcoes.frenteEVerso && temCampoPagina && (documentos.length > 1 || opcoes.vias > 1)) {
    throw new Error("Há documento com número de página, e em frente e verso as folhas poderiam se misturar. Escolha só frente.");
  }

  const primeiro = separarCorpo(ler(zips[0], "word/document.xml"));
  let raiz = primeiro.raiz;

  const origens: Origem[] = zips.map((zip, n) => {
    const lido = separarCorpo(ler(zip, "word/document.xml"));
    raiz = juntarNamespaces(raiz, lido.raiz);
    if (n > 0 && /<w:(footnote|endnote)Reference\b/.test(lido.corpo)) {
      throw new Error("Há documento com nota de rodapé, que ainda não dá para juntar. Use o .zip.");
    }
    const numeracao = prepararNumeracao(ler(zip, "word/numbering.xml"));
    if (n === 0) {
      if (temCampoPagina) {
        for (const f of destino.zip.file(/^word\/[^/]*\.xml$/)) {
          if (f.asText().includes("NUMPAGES")) destino.zip.file(f.name, porSecao(f.asText()));
        }
      }
      return {
        corpo: porSecao(limpar(lido.corpo)),
        secaoFinal: lido.secaoFinal,
        numeracaoAbstrata: numeracao.abstratas,
        numeracao: numeracao.numeros,
      };
    }

    destino.declararExtensoes(ler(zip, "[Content_Types].xml"));
    const trocar = juntarEstilos(destino, base, lerEstilos(ler(zip, "word/styles.xml")), n);
    const adaptar = (xml: string) => porSecao(limpar(trocar(xml)));
    const ids = copiarRelacoes(destino, zip, lido.corpo + lido.secaoFinal, n, adaptar);
    const comIds = (xml: string) =>
      xml.replace(/\br:(id|embed|link|pict|dm|lo|qs|cs)="([^"]*)"/g, (tudo, atributo, id) =>
        ids.has(id) ? `r:${atributo}="${ids.get(id)}"` : tudo
      );
    // ids de numeração de origens diferentes não podem colidir
    const faixa = (xml: string) =>
      xml.replace(
        /(w:abstractNumId="|<w:abstractNumId w:val="|w:numId="|<w:numId w:val=")(\d+)/g,
        // numId 0 quer dizer "sem numeração"; abstractNumId 0 é um id como outro
        (tudo, a, id) => (a === '<w:numId w:val="' && id === "0" ? tudo : `${a}${Number(id) + n * 100000}`)
      );
    return {
      corpo: faixa(comIds(adaptar(lido.corpo))),
      secaoFinal: comIds(lido.secaoFinal),
      numeracaoAbstrata: numeracao.abstratas.map((x) => faixa(trocar(x))),
      numeracao: numeracao.numeros.map(faixa),
    };
  });

  // cabeçalho e rodapé vazios para quem não tem, se algum dos outros tiver
  const vazios: Record<string, string> = {};
  for (const parte of ["header", "footer"] as const) {
    if (!origens.some((o) => (o.corpo + o.secaoFinal).includes(`<w:${parte}Reference`))) continue;
    const tag = parte === "header" ? "w:hdr" : "w:ftr";
    destino.zip.file(`word/${parte}Vazio.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><${tag} xmlns:w="${W}"><w:p/></${tag}>`);
    destino.declararParte(`word/${parte}Vazio.xml`, `${TIPO_PARTE}.${parte}+xml`);
    const id = destino.relacionar(`${REL}/${parte}`, `${parte}Vazio.xml`);
    vazios[`${parte}:default`] = id;
    vazios[`${parte}:first`] = id;
  }

  const vias = Math.max(1, Math.floor(opcoes.vias) || 1);
  const tipo = opcoes.frenteEVerso ? "oddPage" : "nextPage";
  const total = origens.length * vias;
  let corpo = "";
  let secaoFinal = "";

  for (let k = 0; k < total; k++) {
    const origem = origens[Math.floor(k / vias)];
    const via = renumerar(origem, k % vias === 0 ? 0 : k % vias);
    destino.numeracoesAbstratas.push(...via.abstratas);
    destino.numeracoes.push(...via.numeros);

    const mudancas = { tipo, reiniciar: temCampoPagina, vazios };
    let conteudo = via.corpo;
    let secao = origem.secaoFinal;
    // documento com mais de uma seção: quem abre a via é a primeira delas
    const interna = conteudo.match(/<w:sectPr\b[^>]*?(?:\/>|>[\s\S]*?<\/w:sectPr>)/)?.[0];
    if (interna) conteudo = conteudo.replace(interna, abrirSecao(interna, mudancas));
    else secao = abrirSecao(secao, mudancas);

    if (k < total - 1) corpo += fecharVia(conteudo, secao);
    else {
      corpo += conteudo;
      secaoFinal = secao;
    }
  }

  let contador = 0;
  corpo = corpo.replace(/(<wp:docPr\b[^>]*?\bid=")\d+"/g, (_, inicio) => `${inicio}${++contador}"`);

  const antes = primeiro.antes.replace(primeiro.raiz, raiz);
  destino.zip.file("word/document.xml", `${antes}<w:body>${corpo}${secaoFinal}</w:body></w:document>`);
  destino.gravar();
  return destino.zip.generate({ type: "uint8array", compression: "DEFLATE" });
}
