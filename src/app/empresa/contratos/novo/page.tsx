import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { PaginaNovoContrato } from "@/components/contratos/paginas";

export default async function Page({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  const { parte } = await searchParams;
  return <PaginaNovoContrato empresaId={empresaId} base="/empresa" parteId={typeof parte === "string" ? parte : undefined} />;
}
