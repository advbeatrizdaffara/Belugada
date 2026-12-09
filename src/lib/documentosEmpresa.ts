import type { NaturezaDocumento } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ordenarPastas, type PastaResumo } from "@/lib/pastas";

export interface DocumentoEmpresa {
  id: string; // id do TemplateDocumento
  nome: string;
  /** Pasta da biblioteca (só organiza); null = "Sem pasta". */
  pastaId: string | null;
  /** true = enviado só pra esta empresa; false = veio da biblioteca. */
  exclusivo: boolean;
  /** false = documento da biblioteca não liberado para a empresa (só a equipe vê). */
  liberado: boolean;
  variaveisDetectadas: string[];
  arquivoOriginalUrl: string | null;
}

/**
 * Todos os documentos que uma empresa pode gerar, de um dos lados
 * (trabalhista por padrão; cível nos contratos). Fonte única pras telas de
 * geração, pra aba Documentos e pras rotas de geração (que usam isto pra
 * barrar template de outro cliente ou do outro lado).
 */
export async function listarDocumentosEmpresa(
  empresaId: string,
  natureza: NaturezaDocumento = "TRABALHISTA",
  /**
   * Só para ADMIN: a equipe cria documentos para qualquer empresa usando toda a
   * biblioteca, mesmo o que não está liberado. Gerar não libera nada.
   */
  { comBiblioteca = false }: { comBiblioteca?: boolean } = {}
): Promise<DocumentoEmpresa[]> {
  const [padrao, personalizados, exclusivos, biblioteca] = await Promise.all([
    prisma.empresaTemplatePadrao.findMany({
      where: { empresaId, template: { ativo: true, natureza } },
      include: { template: true },
    }),
    prisma.empresaTemplatePersonalizado.findMany({
      where: { empresaId, template: { ativo: true, natureza } },
      include: { template: true },
    }),
    prisma.templateDocumento.findMany({ where: { empresaId, ativo: true, natureza } }),
    // empresaId null = biblioteca; exclusivo de outro cliente nunca entra
    comBiblioteca ? prisma.templateDocumento.findMany({ where: { empresaId: null, ativo: true, natureza } }) : [],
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
      liberado: true,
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
      liberado: true,
      variaveisDetectadas: t.variaveisDetectadas,
      arquivoOriginalUrl: t.arquivoOriginalUrl,
    });
  }

  for (const t of biblioteca) {
    if (porId.has(t.id)) continue;
    porId.set(t.id, {
      id: t.id,
      nome: t.nome,
      pastaId: t.pastaId,
      exclusivo: false,
      liberado: false,
      variaveisDetectadas: t.variaveisDetectadas,
      arquivoOriginalUrl: t.arquivoOriginalUrl,
    });
  }

  // os liberados primeiro (também dentro de cada pasta)
  return [...porId.values()].sort(
    (a, b) => Number(b.liberado) - Number(a.liberado) || a.nome.localeCompare(b.nome, "pt-BR")
  );
}

/** Pastas da biblioteca de um dos lados, na ordem definida pelo admin. */
export async function listarPastas(natureza: NaturezaDocumento = "TRABALHISTA"): Promise<PastaResumo[]> {
  const pastas = await prisma.pastaDocumento.findMany({
    where: { natureza },
    orderBy: [{ ordem: "asc" }, { nome: "asc" }],
    select: { id: true, nome: true, paiId: true },
  });
  return ordenarPastas(pastas);
}
