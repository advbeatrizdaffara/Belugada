import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { listarDocumentosEmpresa } from "@/lib/documentosEmpresa";
import { notFound } from "next/navigation";
import Link from "next/link";
import GerarDocumentosForm from "@/components/GerarDocumentosForm";
import ExcluirFuncionarioButton from "@/components/ExcluirFuncionarioButton";
import { ListaDocumentosGerados } from "@/components/documentos/ListaDocumentosGerados";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { PrazosFuncionarioCard } from "@/components/prazos/PrazosFuncionarioCard";
import { dataIso } from "@/lib/prazos";

export default async function FuncionarioDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();

  const funcionario = await prisma.funcionario.findUnique({ where: { id } });
  if (!funcionario || funcionario.empresaId !== session!.user.empresaId) notFound();

  const [documentosEmpresa, documentosGerados, empresa] = await Promise.all([
    listarDocumentosEmpresa(funcionario.empresaId),
    prisma.documentoGerado.findMany({
      where: { funcionarioId: id },
      orderBy: { dataGeracao: "desc" },
      include: { template: { select: { nome: true } } },
    }),
    prisma.empresa.findUniqueOrThrow({
      where: { id: funcionario.empresaId },
      select: { experienciaDias1: true, experienciaDias2: true, bancoHorasFim: true },
    }),
  ]);

  const templatesDisponiveis = documentosEmpresa.map((d) => ({
    id: d.id,
    nome: d.nome,
    finalidade: d.finalidade,
    variaveisDetectadas: d.variaveisDetectadas,
    // lista já vem da mais recente pra mais antiga
    geradoEm:
      documentosGerados
        .find((g) => g.templateId === d.id)
        ?.dataGeracao.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) ?? null,
  }));

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-h1 text-ink">{funcionario.nomeCompleto}</h1>
          <p className="text-body-sm text-ink-muted">{funcionario.cargo} — CPF {funcionario.cpf}</p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link
            href={`/empresa/funcionarios/${funcionario.id}/editar`}
            className="text-body-sm font-medium text-navy-600 hover:text-navy-700 dark:text-navy-300 dark:hover:text-navy-200 hover:underline"
          >
            Editar
          </Link>
          <ExcluirFuncionarioButton
            funcionarioId={funcionario.id}
            nomeFuncionario={funcionario.nomeCompleto}
            redirecionarApos="/empresa"
          />
        </div>
      </div>

      <GerarDocumentosForm funcionarioId={funcionario.id} templatesDisponiveis={templatesDisponiveis} />

      <PrazosFuncionarioCard
        funcionarioId={funcionario.id}
        iniciais={{
          dataAdmissao: funcionario.dataAdmissao ? dataIso(funcionario.dataAdmissao) : "",
          experienciaDias1: funcionario.experienciaDias1,
          experienciaDias2: funcionario.experienciaDias2,
          experienciaEncerrada: funcionario.experienciaEncerrada,
          bancoHorasInicio: funcionario.bancoHorasInicio ? dataIso(funcionario.bancoHorasInicio) : "",
          bancoHorasFim: funcionario.bancoHorasFim ? dataIso(funcionario.bancoHorasFim) : "",
          dataDesligamento: funcionario.dataDesligamento ? dataIso(funcionario.dataDesligamento) : "",
        }}
        padraoEmpresa={{
          experienciaDias1: empresa.experienciaDias1,
          experienciaDias2: empresa.experienciaDias2,
          bancoHorasFim: empresa.bancoHorasFim ? dataIso(empresa.bancoHorasFim) : "",
        }}
      />

      <Card>
        <CardHeader>
          <CardTitle>Documentos gerados</CardTitle>
        </CardHeader>
        <CardContent>
          <ListaDocumentosGerados
            documentos={documentosGerados.map((d) => ({
              id: d.id,
              templateNome: d.template.nome,
              dataGeracao: d.dataGeracao.toISOString(),
              dataVencimento: d.dataVencimento ? d.dataVencimento.toISOString() : null,
            }))}
            hrefBase="/empresa/documentos"
          />
        </CardContent>
      </Card>
    </div>
  );
}