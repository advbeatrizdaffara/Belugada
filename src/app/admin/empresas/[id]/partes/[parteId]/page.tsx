import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { OperandoComoEmpresa } from "@/components/OperandoComoEmpresa";
import { PaginaParte } from "@/components/contratos/paginas";

export default async function Page({ params }: { params: Promise<{ id: string; parteId: string }> }) {
  const { id, parteId } = await params;
  const empresa = await prisma.empresa.findUnique({ where: { id }, select: { id: true, razaoSocial: true, nomeFantasia: true } });
  if (!empresa) notFound();
  return (
    <div className="space-y-6">
      <OperandoComoEmpresa empresaId={empresa.id} empresaNome={empresa.nomeFantasia || empresa.razaoSocial} />
      <PaginaParte empresaId={empresa.id} base={`/admin/empresas/${empresa.id}`} parteId={parteId} />
    </div>
  );
}
