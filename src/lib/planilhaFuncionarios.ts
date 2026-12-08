/**
 * Planilha de funcionários: gera o modelo (.xlsx) e lê o que a empresa
 * devolver (.xlsx ou .csv), no navegador. O .xlsx é um zip de XML, então
 * basta o JSZip que o projeto já usa — sem biblioteca de planilha.
 *
 * Saída da leitura: uma entrada por linha, com as chaves do funcionarioSchema
 * e valores já no formato do formulário (datas "AAAA-MM-DD", salário "1500.00").
 */

type Tipo = "texto" | "data" | "numeroTexto" | "dinheiro" | "estadoCivil" | "tipoContrato";

export interface ColunaPlanilha {
  campo: string;
  titulo: string;
  tipo: Tipo;
  obrigatoria?: boolean;
  exemplo: string;
  /** Para números que o Excel estragaria (zero à esquerda): CPF, CEP, PIS. */
  digitos?: number;
  outrosNomes?: string[];
}

export const COLUNAS_PLANILHA: ColunaPlanilha[] = [
  { campo: "nomeCompleto", titulo: "Nome completo", tipo: "texto", obrigatoria: true, exemplo: "Maria da Silva", outrosNomes: ["nome", "funcionario", "colaborador"] },
  { campo: "cpf", titulo: "CPF", tipo: "numeroTexto", obrigatoria: true, exemplo: "529.982.247-25", digitos: 11 },
  { campo: "rg", titulo: "RG", tipo: "texto", exemplo: "12.345.678-9" },
  { campo: "dataNascimento", titulo: "Data de nascimento", tipo: "data", exemplo: "15/03/1990", outrosNomes: ["nascimento"] },
  { campo: "estadoCivil", titulo: "Estado civil", tipo: "estadoCivil", exemplo: "Solteiro" },
  { campo: "nacionalidade", titulo: "Nacionalidade", tipo: "texto", exemplo: "Brasileira" },
  { campo: "cep", titulo: "CEP", tipo: "numeroTexto", exemplo: "85851-000", digitos: 8 },
  { campo: "logradouro", titulo: "Logradouro", tipo: "texto", exemplo: "Rua das Flores", outrosNomes: ["endereco", "rua"] },
  { campo: "numero", titulo: "Número", tipo: "texto", exemplo: "120", outrosNomes: ["n", "no", "nro"] },
  { campo: "complemento", titulo: "Complemento", tipo: "texto", exemplo: "Apto 3" },
  { campo: "bairro", titulo: "Bairro", tipo: "texto", exemplo: "Centro" },
  { campo: "cidade", titulo: "Cidade", tipo: "texto", exemplo: "Foz do Iguaçu", outrosNomes: ["municipio"] },
  { campo: "uf", titulo: "UF", tipo: "texto", exemplo: "PR", outrosNomes: ["estado"] },
  { campo: "telefone", titulo: "Telefone", tipo: "numeroTexto", exemplo: "(45) 99999-0000", outrosNomes: ["celular", "whatsapp"] },
  { campo: "email", titulo: "E-mail", tipo: "texto", exemplo: "maria@email.com" },
  { campo: "cargo", titulo: "Cargo", tipo: "texto", exemplo: "Vendedora", outrosNomes: ["funcao"] },
  { campo: "departamento", titulo: "Setor", tipo: "texto", exemplo: "Vendas", outrosNomes: ["departamento"] },
  { campo: "dataAdmissao", titulo: "Data de admissão", tipo: "data", exemplo: "01/12/2026", outrosNomes: ["admissao"] },
  { campo: "tipoContrato", titulo: "Tipo de contrato", tipo: "tipoContrato", exemplo: "CLT" },
  { campo: "salarioBase", titulo: "Salário", tipo: "dinheiro", exemplo: "1.800,00", outrosNomes: ["salario base", "salario fixo", "salario mensal", "remuneracao"] },
  { campo: "ctpsNumero", titulo: "CTPS número", tipo: "texto", exemplo: "1234567", outrosNomes: ["ctps"] },
  { campo: "ctpsSerie", titulo: "CTPS série", tipo: "texto", exemplo: "0012" },
  { campo: "pisNis", titulo: "PIS", tipo: "numeroTexto", exemplo: "120.12345.67-8", outrosNomes: ["pis/nis", "nis", "pis nis"] },
  { campo: "matriculaInterna", titulo: "Matrícula", tipo: "texto", exemplo: "0042", outrosNomes: ["matricula interna"] },
  // em branco: CNPJ principal e, no local de trabalho, o endereço dele
  { campo: "cnpjContratacao", titulo: "CNPJ de contratação", tipo: "numeroTexto", exemplo: "", digitos: 14, outrosNomes: ["cnpj"] },
  { campo: "localTrabalhoLogradouro", titulo: "Local de trabalho - logradouro", tipo: "texto", exemplo: "" },
  { campo: "localTrabalhoNumero", titulo: "Local de trabalho - número", tipo: "texto", exemplo: "" },
  { campo: "localTrabalhoComplemento", titulo: "Local de trabalho - complemento", tipo: "texto", exemplo: "" },
  { campo: "localTrabalhoBairro", titulo: "Local de trabalho - bairro", tipo: "texto", exemplo: "" },
  { campo: "localTrabalhoCidade", titulo: "Local de trabalho - cidade", tipo: "texto", exemplo: "" },
  { campo: "localTrabalhoUf", titulo: "Local de trabalho - UF", tipo: "texto", exemplo: "" },
  { campo: "localTrabalhoCep", titulo: "Local de trabalho - CEP", tipo: "numeroTexto", exemplo: "", digitos: 8 },
];

export const MAX_LINHAS_PLANILHA = 500;

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[*:.º°]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const COLUNA_POR_NOME = new Map<string, ColunaPlanilha>();
for (const c of COLUNAS_PLANILHA) {
  for (const nome of [c.titulo, c.campo, ...(c.outrosNomes ?? [])]) COLUNA_POR_NOME.set(normalizar(nome), c);
}

/* ------------------------------------------------------------------ *
 * Conversões
 * ------------------------------------------------------------------ */

/** Data do Excel (número de dias desde 30/12/1899), "dd/mm/aaaa" ou "aaaa-mm-dd" → "aaaa-mm-dd". */
function converterData(valor: string): string {
  const v = valor.trim();
  if (!v) return "";
  if (/^\d+(\.\d+)?$/.test(v)) {
    const serial = Math.floor(Number(v));
    if (serial > 0 && serial < 80000) return new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000).toISOString().slice(0, 10);
  }
  // aceita hora junto ("01/12/2026 00:00:00"), que algumas planilhas trazem
  const br = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[ T].*)?$/);
  if (br) {
    // ano com 2 dígitos: "90" é 1990, "26" é 2026
    const anoAtual = new Date().getFullYear() % 100;
    const ano = br[3].length === 2 ? `${Number(br[3]) > anoAtual ? 19 : 20}${br[3]}` : br[3];
    return `${ano}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;
  }
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return v; // deixa como veio: a validação do servidor aponta o erro
}

/** "R$ 1.800,00", "1800,5" ou 1800 → "1800.00". */
function converterDinheiro(valor: string): string {
  let v = valor.replace(/[R$\s]/g, "");
  if (!v) return "";
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : valor;
}

function converterEstadoCivil(valor: string): string {
  const v = normalizar(valor);
  if (!v) return "";
  if (v.startsWith("solteir")) return "SOLTEIRO";
  if (v.startsWith("casad")) return "CASADO";
  if (v.startsWith("divorc") || v.startsWith("separad")) return "DIVORCIADO";
  if (v.startsWith("viuv")) return "VIUVO";
  return valor.trim().toUpperCase();
}

function converterTipoContrato(valor: string): string {
  const v = normalizar(valor);
  if (!v) return "CLT";
  if (v.startsWith("estag")) return "ESTAGIO";
  if (v.startsWith("tempor")) return "TEMPORARIO";
  if (v === "pj") return "PJ";
  return "CLT";
}

function converter(coluna: ColunaPlanilha, bruto: string): string {
  const valor = bruto.trim();
  switch (coluna.tipo) {
    case "data":
      return converterData(valor);
    case "dinheiro":
      return converterDinheiro(valor);
    case "estadoCivil":
      return converterEstadoCivil(valor);
    case "tipoContrato":
      return converterTipoContrato(valor);
    case "numeroTexto": {
      // O Excel guarda CPF/CEP como número e come o zero à esquerda.
      if (coluna.digitos && /^\d+(\.0+)?$/.test(valor)) {
        const digitos = valor.replace(/\.0+$/, "");
        if (digitos.length < coluna.digitos) return digitos.padStart(coluna.digitos, "0");
      }
      return valor;
    }
    default:
      return valor.replace(/\s+/g, " ");
  }
}

const EXEMPLO_NOME = COLUNAS_PLANILHA.find((c) => c.campo === "nomeCompleto")!.exemplo;
const EXEMPLO_CPF = COLUNAS_PLANILHA.find((c) => c.campo === "cpf")!.exemplo.replace(/\D/g, "");

function ehLinhaDeExemplo(dados: Record<string, string>): boolean {
  return dados.nomeCompleto === EXEMPLO_NOME && (dados.cpf ?? "").replace(/\D/g, "") === EXEMPLO_CPF;
}

export interface LeituraPlanilha {
  /** Uma por linha com conteúdo; `linha` é o número da linha na planilha (cabeçalho = 1). */
  entradas: { linha: number; dados: Record<string, string> }[];
  colunasIgnoradas: string[];
  faltamObrigatorias: string[];
}

/** Matriz de células (primeira linha = cabeçalho) → entradas no formato do formulário. */
export function interpretarMatriz(matriz: string[][]): LeituraPlanilha {
  const [cabecalho = [], ...linhas] = matriz;
  const colunas = cabecalho.map((t) => COLUNA_POR_NOME.get(normalizar(t ?? "")) ?? null);
  const colunasIgnoradas = cabecalho.filter((t, i) => (t ?? "").trim() !== "" && !colunas[i]);
  const presentes = new Set(colunas.filter(Boolean).map((c) => c!.campo));
  const faltamObrigatorias = COLUNAS_PLANILHA.filter((c) => c.obrigatoria && !presentes.has(c.campo)).map((c) => c.titulo);

  const entradas: LeituraPlanilha["entradas"] = [];
  linhas.forEach((celulas, i) => {
    if (!celulas.some((c) => (c ?? "").trim() !== "")) return; // linha em branco
    const dados: Record<string, string> = {};
    colunas.forEach((coluna, j) => {
      if (coluna) dados[coluna.campo] = converter(coluna, celulas[j] ?? "");
    });
    if (!dados.tipoContrato) dados.tipoContrato = "CLT";
    if (ehLinhaDeExemplo(dados)) return; // esqueceram a linha de exemplo do modelo
    entradas.push({ linha: i + 2, dados });
  });

  return { entradas, colunasIgnoradas, faltamObrigatorias };
}

/* ------------------------------------------------------------------ *
 * Leitura de arquivo
 * ------------------------------------------------------------------ */

/** "AB12" → índice de coluna 27. */
function indiceColuna(ref: string): number {
  const letras = ref.replace(/\d+/g, "");
  let n = 0;
  for (const l of letras) n = n * 26 + (l.charCodeAt(0) - 64);
  return n - 1;
}

function textoDe(no: Element | null | undefined): string {
  if (!no) return "";
  // <si> pode ter vários <t> (texto com formatação misturada)
  return Array.from(no.getElementsByTagName("t"))
    .map((t) => t.textContent ?? "")
    .join("");
}

async function lerXlsx(arquivo: File): Promise<string[][]> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(await arquivo.arrayBuffer());
  const parser = new DOMParser();
  const xml = async (caminho: string) => {
    const f = zip.file(caminho);
    return f ? parser.parseFromString(await f.async("string"), "application/xml") : null;
  };

  // primeira aba, pelo caminho que o workbook declara
  const workbook = await xml("xl/workbook.xml");
  const rels = await xml("xl/_rels/workbook.xml.rels");
  const primeira = workbook?.getElementsByTagName("sheet")[0];
  const relId = primeira?.getAttribute("r:id") ?? primeira?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const alvo = Array.from(rels?.getElementsByTagName("Relationship") ?? [])
    .find((r) => r.getAttribute("Id") === relId)
    ?.getAttribute("Target");
  const caminhoAba = alvo ? (alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo}`) : "xl/worksheets/sheet1.xml";

  const [aba, compartilhadas] = await Promise.all([xml(caminhoAba), xml("xl/sharedStrings.xml")]);
  if (!aba) throw new Error("Não encontrei a primeira aba da planilha.");
  const textos = Array.from(compartilhadas?.getElementsByTagName("si") ?? []).map(textoDe);

  const matriz: string[][] = [];
  for (const linha of Array.from(aba.getElementsByTagName("row"))) {
    const numero = Number(linha.getAttribute("r")) - 1;
    const celulas: string[] = [];
    for (const c of Array.from(linha.getElementsByTagName("c"))) {
      const tipo = c.getAttribute("t");
      const v = c.getElementsByTagName("v")[0]?.textContent ?? "";
      const valor =
        tipo === "s" ? (textos[Number(v)] ?? "") : tipo === "inlineStr" ? textoDe(c.getElementsByTagName("is")[0]) : v;
      celulas[indiceColuna(c.getAttribute("r") ?? "A")] = valor;
    }
    matriz[numero >= 0 ? numero : matriz.length] = Array.from(celulas, (x) => x ?? "");
  }
  return Array.from(matriz, (l) => l ?? []);
}

/** CSV com ";" (Excel em português) ou ",", aspas para valores com separador. */
function lerCsv(texto: string): string[][] {
  const primeiraLinha = texto.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeiraLinha.match(/;/g)?.length ?? 0) >= (primeiraLinha.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) {
      if (ch === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) {
      linha.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += ch;
  }
  if (campo !== "" || linha.length > 0) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas;
}

export async function lerPlanilha(arquivo: File): Promise<LeituraPlanilha> {
  const nome = arquivo.name.toLowerCase();
  let matriz: string[][];
  if (nome.endsWith(".xlsx")) {
    matriz = await lerXlsx(arquivo);
  } else if (nome.endsWith(".csv") || nome.endsWith(".txt")) {
    matriz = lerCsv((await arquivo.text()).replace(/^﻿/, ""));
  } else {
    throw new Error("Envie a planilha em .xlsx (Excel) ou .csv.");
  }
  return interpretarMatriz(matriz);
}

/* ------------------------------------------------------------------ *
 * Modelo para baixar
 * ------------------------------------------------------------------ */

function escaparXml(texto: string): string {
  return texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function letraColuna(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** .xlsx com cabeçalho em negrito, uma linha de exemplo e CPF/CEP/PIS/telefone como texto. */
export async function gerarModeloPlanilha(): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  // sem entradas de pasta no zip: o Excel às vezes pede para "reparar" o arquivo
  const arquivo = (caminho: string, conteudo: string) => zip.file(caminho, conteudo, { createFolders: false });

  const celula = (col: number, linha: number, texto: string, estilo: number) =>
    `<c r="${letraColuna(col)}${linha}" t="inlineStr" s="${estilo}"><is><t>${escaparXml(texto)}</t></is></c>`;
  const ESTILO_CABECALHO = 1;
  const ESTILO_TEXTO = 2;

  const colunasXml = COLUNAS_PLANILHA.map(
    (c, i) =>
      `<col min="${i + 1}" max="${i + 1}" width="${Math.max(14, c.titulo.length + 4, c.exemplo.length + 2)}" customWidth="1"${c.tipo === "numeroTexto" ? ` style="${ESTILO_TEXTO}"` : ""}/>`
  ).join("");
  const cabecalho = COLUNAS_PLANILHA.map((c, i) => celula(i, 1, c.obrigatoria ? `${c.titulo} *` : c.titulo, ESTILO_CABECALHO)).join("");
  const exemplo = COLUNAS_PLANILHA.map((c, i) => celula(i, 2, c.exemplo, c.tipo === "numeroTexto" ? ESTILO_TEXTO : 0)).join("");

  arquivo(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`
  );
  arquivo(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
  );
  arquivo(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Funcionarios" sheetId="1" r:id="rId1"/></sheets></workbook>`
  );
  arquivo(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
  );
  arquivo(
    "xl/styles.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`
  );
  arquivo(
    "xl/worksheets/sheet1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${colunasXml}</cols><sheetData><row r="1">${cabecalho}</row><row r="2">${exemplo}</row></sheetData></worksheet>`
  );

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
