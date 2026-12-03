import { auth } from "@/auth";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FuncionariosTabela } from "@/components/FuncionariosTabela";
import { camposFaltando } from "@/lib/cadastroFuncionario";

function IconePessoasGrande() {
  return (
    <svg viewBox="0 0 32 32" fill="none" className="h-6 w-6" aria-hidden="true">
      <circle cx="12" cy="11" r="4" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 27c0-4.4 3.6-8 8-8s8 3.6 8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M21 13.5a4 4 0 100-8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20 19.4c3.4.6 6 3.8 6 7.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default async function FuncionariosPage() {
  const session = await auth();
  const funcionarios = await prisma.funcionario.findMany({
    where: { empresaId: session!.user.empresaId! },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1 text-ink">Funcionários</h1>
        <div className="flex flex-wrap gap-3">
          <Link href="/empresa/funcionarios/importar" className="inline-flex border border-border bg-surface px-4 py-2 text-body-sm font-semibold text-ink hover:border-pedra-300">
            Importar planilha
          </Link>
          <Link href="/empresa/funcionarios/novo/manual" className="inline-flex border border-primary bg-primary px-4 py-2 text-body-sm font-semibold text-white hover:bg-primary-hover">
            + Cadastrar funcionário
          </Link>
        </div>
      </div>

      {funcionarios.length === 0 ? (
        <EmptyState
          icone={<IconePessoasGrande />}
          titulo="Nenhum funcionário cadastrado ainda"
          descricao="Cadastre o primeiro funcionário pra gerar os documentos trabalhistas dele automaticamente."
          acao={{ rotulo: "+ Cadastrar funcionário", href: "/empresa/funcionarios/novo" }}
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <FuncionariosTabela
            funcionarios={funcionarios.map((f) => ({
              id: f.id,
              nomeCompleto: f.nomeCompleto,
              cargo: f.cargo,
              statusDocumentacao: f.statusDocumentacao,
              desligado: !!f.dataDesligamento,
              afastado: !!f.afastadoDesde,
              incompleto: camposFaltando(f).length > 0,
            }))}
          />
        </Card>
      )}
    </div>
  );
}
