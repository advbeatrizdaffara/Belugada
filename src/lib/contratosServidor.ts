import type { Session } from "next-auth";
import type { ContratoCivel, Empresa, ParteContrato, TemplateDocumento } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { mapearVariaveisContrato } from "@/lib/mapearVariaveis";
import { renderizarTemplate, TIPO_DOCX_GERADO, validarDadosDocumento } from "@/lib/gerarDocumento";
import { sanitizarNomeArquivo } from "@/lib/sanitizarNomeArquivo";
import { listarDocumentosEmpresa } from "@/lib/documentosEmpresa";
import { empresaComCnpj } from "@/lib/unidadesServidor";

/**
 * Empresa em nome da qual a sessão age: a própria (EMPRESA) ou a informada
 * (ADMIN, operando pela empresa). null = não pode.
 */
export function empresaDaSessao(session: Session | null, empresaIdInformado: unknown): string | null {
  if (!session) return null;
  if (session.user.papel === "EMPRESA") return session.user.empresaId ?? null;
  if (session.user.papel === "ADMIN" && typeof empresaIdInformado === "string" && empresaIdInformado) {
    return empresaIdInformado;
  }
  return null;
}

export async function carregarContrato(session: Session | null, id: string) {
  if (!session) return null;
  const contrato = await prisma.contratoCivel.findUnique({ where: { id }, include: { parte: true } });
  if (!contrato || !podeAgirPelaEmpresa(session, contrato.empresaId)) return null;
  return contrato;
}

export type ResultadoGeracao = { ok: true; documentoId: string } | { ok: false; erro: string; campos?: Record<string, string> };

/**
 * Gera uma minuta (contrato, aditivo, notificação...) para o contrato: confere
 * se o modelo é cível e liberado para a empresa, valida os campos do
 * formulário, monta o .docx e guarda.
 */
export async function gerarDocumentoContrato(p: {
  contrato: ContratoCivel & { parte: ParteContrato };
  empresa: Empresa;
  templateId: string;
  dadosDocumento: unknown;
  dataAssinatura: Date;
  usuarioId: string;
  /** ADMIN pode usar qualquer modelo da biblioteca. */
  comBiblioteca: boolean;
}): Promise<ResultadoGeracao> {
  const disponiveis = await listarDocumentosEmpresa(p.empresa.id, "CIVEL", { comBiblioteca: p.comBiblioteca });
  if (!disponiveis.some((d) => d.id === p.templateId)) return { ok: false, erro: "Modelo não disponível para esta empresa." };
  const template: TemplateDocumento | null = await prisma.templateDocumento.findUnique({ where: { id: p.templateId } });
  if (!template) return { ok: false, erro: "Modelo não encontrado." };

  const validacao = validarDadosDocumento(template, p.dadosDocumento);
  if (!validacao.ok) return { ok: false, erro: validacao.erro, campos: validacao.camposInvalidos };

  const empresa = await empresaComCnpj(p.empresa, p.contrato.unidadeId);
  if (!empresa) return { ok: false, erro: "O CNPJ deste contrato não foi encontrado." };

  const dados = mapearVariaveisContrato(p.contrato, empresa, {
    dataGeracao: new Date(),
    dataAssinatura: p.dataAssinatura,
    dadosDocumento: validacao.dados,
  });
  const montado = await renderizarTemplate(template, dados);
  if (!montado.ok) return montado;

  const arquivo = `contratos/${p.contrato.id}/${Date.now()}-${sanitizarNomeArquivo(template.nome)}.docx`;
  const { error } = await supabaseAdmin.storage
    .from("documentos-gerados")
    .upload(arquivo, montado.buffer, { contentType: TIPO_DOCX_GERADO });
  if (error) return { ok: false, erro: "Falha ao salvar o documento gerado." };

  const documento = await prisma.documentoContrato.create({
    data: {
      contratoId: p.contrato.id,
      templateId: template.id,
      nome: template.nome,
      arquivo,
      dadosEntrada: JSON.parse(JSON.stringify(validacao.dados)),
      usuarioId: p.usuarioId,
    },
    select: { id: true },
  });
  return { ok: true, documentoId: documento.id };
}

/** Apaga o contrato e os arquivos das minutas (arquivos primeiro, como no resto do sistema). */
export async function excluirContrato(id: string) {
  const documentos = await prisma.documentoContrato.findMany({ where: { contratoId: id }, select: { arquivo: true } });
  if (documentos.length > 0) {
    const { error } = await supabaseAdmin.storage.from("documentos-gerados").remove(documentos.map((d) => d.arquivo));
    if (error) throw new Error(`Storage: ${error.message}`);
  }
  await prisma.contratoCivel.delete({ where: { id } });
}
