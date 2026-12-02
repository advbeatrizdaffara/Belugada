import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { OperandoComoEmpresa } from "@/components/OperandoComoEmpresa";
import { PaginaEditarContrato } from "@/components/contratos/paginas";

export default async function Page({ params }: { params: Promise<{ id: string; contratoId: string }> }) {
  const { id, contratoId } = await params;
  const empresa = await prisma.empresa.findUnique({ where: { id }, select: { id: true, razaoSocial: true, nomeFantasia: true } });
  if (!empresa) notFound();
  return (
    <div className="space-y-6">
      <OperandoComoEmpresa empresaId={empresa.id} empresaNome={empresa.nomeFantasia || empresa.razaoSocial} />
      <PaginaEditarContrato empresaId={empresa.id} base={`/admin/empresas/${empresa.id}`} contratoId={contratoId} />
    </div>
  );
}
