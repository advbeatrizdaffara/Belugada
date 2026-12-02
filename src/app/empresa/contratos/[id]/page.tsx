import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { FichaContrato } from "@/components/contratos/FichaContrato";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  const { id } = await params;
  return <FichaContrato contratoId={id} empresaId={empresaId} base="/empresa" />;
}
