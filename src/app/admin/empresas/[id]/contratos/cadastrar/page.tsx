import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { OperandoComoEmpresa } from "@/components/OperandoComoEmpresa";
import { PaginaCadastrarContrato } from "@/components/contratos/paginas";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { id } = await params;
  const { parte } = await searchParams;
  const empresa = await prisma.empresa.findUnique({ where: { id }, select: { id: true, razaoSocial: true, nomeFantasia: true } });
  if (!empresa) notFound();
  return (
    <div className="space-y-6">
      <OperandoComoEmpresa empresaId={empresa.id} empresaNome={empresa.nomeFantasia || empresa.razaoSocial} />
      <PaginaCadastrarContrato empresaId={empresa.id} base={`/admin/empresas/${empresa.id}`} parteId={typeof parte === "string" ? parte : undefined} />
    </div>
  );
}
