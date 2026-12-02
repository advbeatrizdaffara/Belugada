import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { PaginaCadastrarContrato } from "@/components/contratos/paginas";

export default async function Page({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  const { parte } = await searchParams;
  return <PaginaCadastrarContrato empresaId={empresaId} base="/empresa" parteId={typeof parte === "string" ? parte : undefined} />;
}
