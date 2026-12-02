import { prisma } from "@/lib/prisma";
import { listarPastas } from "@/lib/documentosEmpresa";
import { BibliotecaTemplates, type TemplateBiblioteca } from "@/components/BibliotecaTemplates";

export default async function TemplatesPadraoPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { natureza: naturezaParam } = await searchParams;
  const natureza = naturezaParam === "CIVEL" ? "CIVEL" : "TRABALHISTA";

  const [templates, pastas, porNatureza] = await Promise.all([
    prisma.templateDocumento.findMany({
      where: { ativo: true, empresaId: null, natureza }, // exclusivos de cliente ficam na página da empresa
      orderBy: { nome: "asc" },
    }),
    listarPastas(natureza),
    prisma.templateDocumento.groupBy({ by: ["natureza"], where: { ativo: true, empresaId: null }, _count: true }),
  ]);
  const total = (n: string) => porNatureza.find((g) => g.natureza === n)?._count ?? 0;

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

  return (
    <BibliotecaTemplates
      key={natureza}
      natureza={natureza}
      contagem={{ TRABALHISTA: total("TRABALHISTA"), CIVEL: total("CIVEL") }}
      templatesIniciais={templatesIniciais}
      pastasIniciais={pastas}
    />
  );
}
