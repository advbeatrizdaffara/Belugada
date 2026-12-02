import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { PaginaEditarContrato } from "@/components/contratos/paginas";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  const { id } = await params;
  return <PaginaEditarContrato contratoId={id} empresaId={empresaId} base="/empresa" />;
}
