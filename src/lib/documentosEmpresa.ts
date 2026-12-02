import { prisma } from "@/lib/prisma";
import type { PastaResumo } from "@/lib/pastas";

export interface DocumentoEmpresa {
  id: string; // id do TemplateDocumento
  nome: string;
  /** Pasta da biblioteca (só organiza); null = "Sem pasta". */
  pastaId: string | null;
  /** true = enviado só pra esta empresa; false = veio da biblioteca. */
  exclusivo: boolean;
  variaveisDetectadas: string[];
  arquivoOriginalUrl: string | null;
}

/**
 * Todos os documentos que uma empresa pode gerar. Fonte única pras telas de
 * geração, pra aba Documentos e pra rota de geração (que usa isto pra barrar
 * template de outro cliente).
 */
export async function listarDocumentosEmpresa(empresaId: string): Promise<DocumentoEmpresa[]> {
  const [padrao, personalizados, exclusivos] = await Promise.all([
    prisma.empresaTemplatePadrao.findMany({
      where: { empresaId, template: { ativo: true } },
      include: { template: true },
    }),
    prisma.empresaTemplatePersonalizado.findMany({
      where: { empresaId, template: { ativo: true } },
      include: { template: true },
    }),
    prisma.templateDocumento.findMany({ where: { empresaId, ativo: true } }),
  ]);

  const porId = new Map<string, DocumentoEmpresa>();
  for (const { template } of [...padrao, ...personalizados]) {
    // Vínculo antigo apontando pro documento exclusivo de outro cliente: não usar.
    if (template.empresaId && template.empresaId !== empresaId) continue;
    porId.set(template.id, {
      id: template.id,
      nome: template.nome,
      pastaId: template.pastaId,
      exclusivo: false,
      variaveisDetectadas: template.variaveisDetectadas,
      arquivoOriginalUrl: template.arquivoOriginalUrl,
    });
  }
  for (const t of exclusivos) {
    porId.set(t.id, {
      id: t.id,
      nome: t.nome,
      pastaId: t.pastaId,
      exclusivo: true,
      variaveisDetectadas: t.variaveisDetectadas,
      arquivoOriginalUrl: t.arquivoOriginalUrl,
    });
  }

  return [...porId.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Pastas da biblioteca, na ordem definida pelo admin. */
export async function listarPastas(): Promise<PastaResumo[]> {
  return prisma.pastaDocumento.findMany({ orderBy: [{ ordem: "asc" }, { nome: "asc" }], select: { id: true, nome: true } });
}
