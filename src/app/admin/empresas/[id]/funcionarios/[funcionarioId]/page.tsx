import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { listarDocumentosEmpresa, listarPastas } from "@/lib/documentosEmpresa";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import GerarDocumentosForm from "@/components/GerarDocumentosForm";
import ExcluirFuncionarioButton from "@/components/ExcluirFuncionarioButton";
import { OperandoComoEmpresa } from "@/components/OperandoComoEmpresa";
import { ListaDocumentosGerados } from "@/components/documentos/ListaDocumentosGerados";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { PrazosFuncionarioCard } from "@/components/prazos/PrazosFuncionarioCard";
import { AfastamentoCard } from "@/components/prazos/AfastamentoCard";
import { dataIso } from "@/lib/prazos";
import { camposFaltando } from "@/lib/cadastroFuncionario";
import { LotacaoFuncionario } from "@/components/LotacaoFuncionario";
import { HorarioCard } from "@/components/horario/HorarioCard";
import { jornadaVigente, lerHistorico } from "@/lib/horario";

export default async function AdminFuncionarioDocumentosPage({
  params,
}: {
  params: Promise<{ id: string; funcionarioId: string }>;
}) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") redirect("/login");

  const { id: empresaId, funcionarioId } = await params;

  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { razaoSocial: true, experienciaDias1: true, experienciaDias2: true, bancoHorasFim: true } });
  if (!empresa) notFound();

  const funcionario = await prisma.funcionario.findUnique({ where: { id: funcionarioId } });
  if (!funcionario || funcionario.empresaId !== empresaId) notFound();

  const [documentosEmpresa, documentosGerados, pastas] = await Promise.all([
    listarDocumentosEmpresa(empresaId, "TRABALHISTA", { comBiblioteca: true }),
    prisma.documentoGerado.findMany({
      where: { funcionarioId },
      orderBy: { dataGeracao: "desc" },
      include: { template: { select: { nome: true } } },
    }),
    listarPastas(),
  ]);

  const templatesDisponiveis = documentosEmpresa.map((d) => ({
    id: d.id,
    nome: d.nome,
    pastaId: d.pastaId,
    liberado: d.liberado,
    variaveisDetectadas: d.variaveisDetectadas,
    // lista já vem da mais recente pra mais antiga
    geradoEm:
      documentosGerados
        .find((g) => g.templateId === d.id)
        ?.dataGeracao.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) ?? null,
  }));

  return (
    <div className="max-w-2xl space-y-6">
      <OperandoComoEmpresa empresaId={empresaId} empresaNome={empresa.razaoSocial} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-h1 text-ink">{funcionario.nomeCompleto}</h1>
          <p className="text-body-sm text-ink-muted">{funcionario.cargo} — CPF {funcionario.cpf}</p>
          <LotacaoFuncionario funcionario={funcionario} />
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link
            href={`/admin/empresas/${empresaId}/funcionarios/${funcionario.id}/editar`}
            className="text-body-sm font-medium text-salvia-600 hover:text-salvia-700 dark:text-salvia-300 dark:hover:text-salvia-200 hover:underline"
          >
            Editar
          </Link>
          <ExcluirFuncionarioButton
            funcionarioId={funcionario.id}
            nomeFuncionario={funcionario.nomeCompleto}
            redirecionarApos={`/admin/empresas/${empresaId}`}
          />
        </div>
      </div>

      {!funcionario.dataDesligamento && camposFaltando(funcionario).length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-pa-md border border-amber-300 bg-amber-50 p-3 text-body-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
          <p>Cadastro incompleto. Falta: {camposFaltando(funcionario).join(", ")}.</p>
          <Link href={`/admin/empresas/${empresaId}/funcionarios/${funcionario.id}/editar`} className="shrink-0 font-medium underline">
            Completar cadastro
          </Link>
        </div>
      )}

      <GerarDocumentosForm
        funcionarioId={funcionario.id}
        nomeFuncionario={funcionario.nomeCompleto}
        jornada={jornadaVigente(funcionario.horarios)}
        templatesDisponiveis={templatesDisponiveis}
        pastas={pastas}
      />

      {!funcionario.dataDesligamento && (
        <HorarioCard
          funcionarioId={funcionario.id}
          nome={funcionario.nomeCompleto}
          historico={lerHistorico(funcionario.horarios)}
        />
      )}

      {!funcionario.dataDesligamento && (
        <AfastamentoCard
          funcionarioId={funcionario.id}
          atual={{
            afastadoDesde: funcionario.afastadoDesde ? dataIso(funcionario.afastadoDesde) : "",
            retornoPrevisto: funcionario.retornoPrevisto ? dataIso(funcionario.retornoPrevisto) : "",
            motivo: funcionario.motivoAfastamento ?? "",
          }}
        />
      )}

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
            hrefBase="/admin/documentos"
          />
        </CardContent>
      </Card>
    </div>
  );
}
