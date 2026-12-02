import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { exigirNaPagina } from "@/lib/funcionalidadesServidor";

/** Telas do lado trabalhista: só para empresas com a funcionalidade contratada. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  await exigirNaPagina(empresaId, (f) => f.trabalhista);
  return children;
}
