import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const LOTE_STORAGE = 500;

async function removerDoStorage(bucket: string, caminhos: string[]) {
  for (let i = 0; i < caminhos.length; i += LOTE_STORAGE) {
    const { error } = await supabaseAdmin.storage.from(bucket).remove(caminhos.slice(i, i + LOTE_STORAGE));
    if (error) throw new Error(`Storage (${bucket}): ${error.message}`);
  }
}

/**
 * Apaga a empresa e tudo que é dela: funcionários, documentos gerados (e os
 * arquivos), documentos exclusivos, logins da empresa e notificações.
 * Mesma ordem da exclusão de funcionário: arquivos primeiro — se o Storage
 * falhar, nada é apagado do banco. AuditoriaDocumento não tem FK e fica,
 * como em toda exclusão (trilha append-only).
 */
export async function excluirEmpresa(empresaId: string) {
  const [documentosGerados, exclusivos, usuarios, minutasContrato] = await Promise.all([
    prisma.documentoGerado.findMany({
      where: { funcionario: { empresaId } },
      select: { urlPdf: true },
    }),
    prisma.templateDocumento.findMany({ where: { empresaId }, select: { id: true, arquivoOriginalUrl: true } }),
    prisma.usuario.findMany({ where: { empresaId }, select: { id: true } }),
    prisma.documentoContrato.findMany({ where: { contrato: { empresaId } }, select: { arquivo: true } }),
  ]);

  await removerDoStorage(
    "documentos-gerados",
    documentosGerados.map((d) => d.urlPdf).filter((c): c is string => !!c)
  );
  await removerDoStorage(
    "documentos-gerados",
    minutasContrato.map((d) => d.arquivo)
  );
  await removerDoStorage(
    "templates",
    exclusivos.map((t) => t.arquivoOriginalUrl).filter((c): c is string => !!c)
  );

  const idsExclusivos = exclusivos.map((t) => t.id);
  const idsUsuarios = usuarios.map((u) => u.id);

  await prisma.$transaction([
    // documentos gerados desta empresa e, por segurança, qualquer um feito a
    // partir de um documento exclusivo dela (FKs sem cascade no schema)
    prisma.documentoGerado.deleteMany({
      where: { OR: [{ funcionario: { empresaId } }, { templateId: { in: idsExclusivos } }] },
    }),
    prisma.funcionario.deleteMany({ where: { empresaId } }),
    // cível: minutas, contratos e partes (minutas antes, por causa do modelo exclusivo)
    prisma.documentoContrato.deleteMany({
      where: { OR: [{ contrato: { empresaId } }, { templateId: { in: idsExclusivos } }] },
    }),
    prisma.contratoCivel.deleteMany({ where: { empresaId } }),
    prisma.parteContrato.deleteMany({ where: { empresaId } }),
    prisma.empresaTemplatePadrao.deleteMany({
      where: { OR: [{ empresaId }, { templateId: { in: idsExclusivos } }] },
    }),
    prisma.empresaTemplatePersonalizado.deleteMany({
      where: { OR: [{ empresaId }, { templateId: { in: idsExclusivos } }] },
    }),
    prisma.templateDocumento.deleteMany({ where: { empresaId } }),
    prisma.notificacao.deleteMany({ where: { empresaId } }),
    // vínculos opcionais dos logins da empresa em registros que não são dela
    prisma.notificacao.updateMany({ where: { usuarioId: { in: idsUsuarios } }, data: { usuarioId: null } }),
    prisma.consentimentoCookies.updateMany({
      where: { usuarioId: { in: idsUsuarios } },
      data: { usuarioId: null },
    }),
    prisma.notaFeedback.deleteMany({ where: { usuarioId: { in: idsUsuarios } } }),
    // sessões e log de acesso saem junto (onDelete: Cascade)
    prisma.usuario.deleteMany({ where: { empresaId } }),
    prisma.empresa.delete({ where: { id: empresaId } }),
  ]);

  return { documentosGerados: documentosGerados.length };
}
