import type { Empresa, Funcionario, TemplateDocumento } from "@prisma/client";
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { mapearVariaveis } from "@/lib/mapearVariaveis";
import { renderizarTemplateEditor, type TipTapNode } from "@/lib/renderizar-template-editor";
import { sanitizarNomeArquivo } from "@/lib/sanitizarNomeArquivo";
import { empresaComCnpj } from "@/lib/unidadesServidor";
import { resolverDataVencimento } from "@/lib/obterDataVencimento";
import { criarDocumentoGeradoComAuditoria, hashConteudo } from "@/lib/auditoriaDocumento";
import { criarSchemaDocumento } from "@/lib/schemas/documentoDinamico";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";
import { CHAVE_HORARIO } from "@/lib/horario";
import { dividirAlineas, MARCA_ALINEA } from "@/lib/alineasDocx";
import { resolverPeriodosFerias, validarFracionamentoFerias, type PeriodoFeriasInput } from "@/lib/listasDocumento";

const TIPO_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * [[campo]] e [[CAMPO]] são a mesma variável; escrita em maiúsculas, o valor
 * sai em maiúsculas ("[[FUNCIONARIO_NOME]]" → "MARIA DA SILVA").
 */
function parserTag(tag: string) {
  const nome = tag.trim();
  const chave = nome.toLowerCase();
  const emMaiusculas = nome !== chave && nome === nome.toUpperCase();
  return {
    get(escopo: unknown) {
      if (nome === ".") return escopo;
      const valor = (escopo as Record<string, unknown> | null | undefined)?.[chave];
      return emMaiusculas && typeof valor === "string" ? valor.toLocaleUpperCase("pt-BR") : valor;
    },
  };
}

export type ValidacaoDocumento =
  | { ok: true; dados: Record<string, unknown> }
  | { ok: false; erro: string; camposInvalidos?: Record<string, string> };

/**
 * Valida os campos de escopo "documento" (formulário de emissão) contra o
 * catálogo — o schema sai de variaveisDetectadas, sem nada fixo por documento.
 */
export function validarDadosDocumento(template: TemplateDocumento, dadosEntrada: unknown): ValidacaoDocumento {
  const validacao = criarSchemaDocumento(template.variaveisDetectadas).safeParse(dadosEntrada ?? {});
  if (!validacao.success) {
    return {
      ok: false,
      erro: primeiraMensagemDeErro(validacao.error) || "Dados do formulário inválidos.",
      camposInvalidos: mensagensPorCampo(validacao.error),
    };
  }

  const dados: Record<string, unknown> = { ...validacao.data };
  if (Array.isArray(dados.ferias_periodos)) {
    const erro = validarFracionamentoFerias(resolverPeriodosFerias(dados.ferias_periodos as PeriodoFeriasInput[]));
    if (erro) return { ok: false, erro };
  }
  return { ok: true, dados };
}

export interface GerarDocumentoParams {
  template: TemplateDocumento;
  funcionario: Funcionario;
  empresa: Empresa;
  /** Já validado por validarDadosDocumento. */
  dadosDocumento: Record<string, unknown>;
  dataGeracao: Date;
  dataAssinatura: Date;
  usuarioId: string;
  usuarioNome: string | null;
  /** Texto do horário ajustado só neste documento; não muda o cadastro. */
  horarioAjustado?: string;
}

export type ResultadoGerarDocumento = { ok: true; documentoId: string } | { ok: false; erro: string };

export const TIPO_DOCX_GERADO = TIPO_DOCX;

/**
 * Monta o .docx de um template com as variáveis já resolvidas. Serve ao
 * trabalhista (funcionário) e ao cível (contrato).
 */
export async function renderizarTemplate(
  template: TemplateDocumento,
  dados: Record<string, unknown>
): Promise<{ ok: true; buffer: Buffer; templateHash: string } | { ok: false; erro: string }> {
  let buffer: Buffer;
  let templateHash: string;

  const horario = String(dados[CHAVE_HORARIO] ?? "");
  const emAlineas = horario.includes("\n");
  // .docx: cada alínea vira um parágrafo (ver dividirAlineas). No editor, segue corrido.
  if (emAlineas) {
    dados = { ...dados, [CHAVE_HORARIO]: horario.replaceAll("\n", template.origem === "EDITOR" ? " " : MARCA_ALINEA) };
  }

  if (template.origem === "EDITOR") {
    // Templates criados no site (TipTap), sem arquivo .docx
    if (!template.conteudo) return { ok: false, erro: "Template sem conteúdo salvo." };
    try {
      const html = renderizarTemplateEditor(template.conteudo as unknown as TipTapNode, dados);
      // @ts-expect-error - html-to-docx não tem tipos oficiais
      const HTMLtoDOCX = (await import("html-to-docx")).default;
      buffer = await HTMLtoDOCX(`<div>${html}</div>`, undefined, { table: { row: { cantSplit: true } } });
      templateHash = hashConteudo(JSON.stringify(template.conteudo));
    } catch (err) {
      console.error("Erro ao converter template do editor em .docx:", err);
      return { ok: false, erro: "Erro ao gerar o documento a partir do editor." };
    }
  } else {
    if (!template.arquivoOriginalUrl) return { ok: false, erro: "Template sem arquivo original vinculado." };

    const { data: arquivoOriginal, error } = await supabaseAdmin.storage
      .from("templates")
      .download(template.arquivoOriginalUrl);
    if (error || !arquivoOriginal) return { ok: false, erro: "Falha ao baixar o template original." };

    const original = Buffer.from(await arquivoOriginal.arrayBuffer());
    try {
      const doc = new Docxtemplater(new PizZip(original), {
        delimiters: { start: "[[", end: "]]" },
        paragraphLoop: true,
        linebreaks: true,
        parser: parserTag,
      });
      doc.render(dados);
      const zip = doc.getZip();
      if (emAlineas) dividirAlineas(zip);
      buffer = zip.generate({ type: "nodebuffer" });
      templateHash = hashConteudo(original);
    } catch {
      return { ok: false, erro: "Erro ao preencher variáveis. Confira se o template usa [[campo]] corretamente." };
    }
  }
  return { ok: true, buffer, templateHash };
}

/**
 * Preenche um template para um funcionário, salva o .docx no Storage e
 * registra o DocumentoGerado com auditoria. Não mexe no status do funcionário
 * nem notifica — quem chama decide (geração individual ou em lote).
 */
export async function gerarDocumento(p: GerarDocumentoParams): Promise<ResultadoGerarDocumento> {
  const { template, funcionario, dadosDocumento } = p;
  // sai com os dados do CNPJ em que a pessoa está contratada
  const empresa = await empresaComCnpj(p.empresa, funcionario.unidadeId);
  if (!empresa) return { ok: false, erro: "O CNPJ de contratação deste funcionário não foi encontrado." };
  const dados = mapearVariaveis(funcionario, empresa, {
    dataGeracao: p.dataGeracao,
    dataAssinatura: p.dataAssinatura,
    dadosDocumento,
  });
  const ajustado = p.horarioAjustado?.trim().slice(0, 2000);
  if (ajustado && template.variaveisDetectadas.includes(CHAVE_HORARIO)) dados[CHAVE_HORARIO] = ajustado;

  const montado = await renderizarTemplate(template, dados);
  if (!montado.ok) return montado;
  const { buffer, templateHash } = montado;

  const caminhoSaida = `${funcionario.id}/${Date.now()}-${sanitizarNomeArquivo(template.nome)}.docx`;
  const { error: erroUpload } = await supabaseAdmin.storage
    .from("documentos-gerados")
    .upload(caminhoSaida, buffer, { contentType: TIPO_DOCX });
  if (erroUpload) return { ok: false, erro: "Falha ao salvar o documento gerado." };

  const documento = await criarDocumentoGeradoComAuditoria({
    funcionarioId: funcionario.id,
    templateId: template.id,
    templateNome: template.nome,
    templateHash,
    urlPdf: caminhoSaida, // guarda o caminho do .docx
    dataVencimento: resolverDataVencimento(template, funcionario, p.dataGeracao),
    variaveisUsadas: dados,
    // Snapshot pronto pra Json do Prisma — Date vira ISO string.
    dadosEntrada: JSON.parse(JSON.stringify(dadosDocumento)),
    usuarioId: p.usuarioId,
    usuarioNome: p.usuarioNome,
  });

  return { ok: true, documentoId: documento.id };
}
