import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { PaginaParte } from "@/components/contratos/paginas";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  const { id } = await params;
  return <PaginaParte parteId={id} empresaId={empresaId} base="/empresa" />;
}
