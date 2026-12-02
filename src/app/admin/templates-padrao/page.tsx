import { prisma } from "@/lib/prisma";
import { listarPastas } from "@/lib/documentosEmpresa";
import { BibliotecaTemplates, type TemplateBiblioteca } from "@/components/BibliotecaTemplates";

export default async function TemplatesPadraoPage() {
  const [templates, pastas] = await Promise.all([
    prisma.templateDocumento.findMany({
      where: { ativo: true, empresaId: null }, // exclusivos de cliente ficam na página da empresa
      orderBy: { nome: "asc" },
    }),
    listarPastas(),
  ]);

  const templatesIniciais: TemplateBiblioteca[] = templates.map((t) => ({
    id: t.id,
    nome: t.nome,
    tipo: t.tipo,
    origem: t.origem,
    arquivoOriginalUrl: t.arquivoOriginalUrl,
    variaveisDetectadas: t.variaveisDetectadas,
    variavelVencimento: t.variavelVencimento,
    diasAlertaVencimento: t.diasAlertaVencimento,
    vencimentoIndividualData: t.vencimentoIndividualData?.toISOString() ?? null,
    vencimentoIndividualDias: t.vencimentoIndividualDias,
    createdAt: t.createdAt.toISOString(),
    pastaId: t.pastaId,
  }));

  return <BibliotecaTemplates templatesIniciais={templatesIniciais} pastasIniciais={pastas} />;
}
