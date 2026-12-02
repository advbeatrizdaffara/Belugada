import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { PaginaContratos } from "@/components/contratos/paginas";

export default async function Page() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  return <PaginaContratos empresaId={empresaId} base="/empresa" />;
}
