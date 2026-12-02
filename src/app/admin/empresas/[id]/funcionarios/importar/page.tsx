import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { OperandoComoEmpresa } from "@/components/OperandoComoEmpresa";
import { ImportarFuncionarios } from "@/components/ImportarFuncionarios";

export default async function AdminImportarFuncionariosPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") redirect("/login");

  const { id: empresaId } = await params;
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { razaoSocial: true } });
  if (!empresa) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <OperandoComoEmpresa empresaId={empresaId} empresaNome={empresa.razaoSocial} />
      <div>
        <h1 className="text-h1 text-ink">Importar funcionários</h1>
        <p className="mt-1 text-body-sm text-ink-muted">Cadastre vários de uma vez a partir de uma planilha.</p>
      </div>
      <ImportarFuncionarios empresaId={empresaId} hrefLista={`/admin/empresas/${empresaId}`} />
    </div>
  );
}
