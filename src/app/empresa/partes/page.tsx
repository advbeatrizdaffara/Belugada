import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { PaginaPartes } from "@/components/contratos/paginas";

export default async function Page() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  return <PaginaPartes empresaId={empresaId} base="/empresa" />;
}
