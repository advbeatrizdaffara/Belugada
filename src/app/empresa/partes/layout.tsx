import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { exigirNaPagina } from "@/lib/funcionalidadesServidor";
import { temCivel } from "@/lib/funcionalidades";

/** Telas do lado cível: só para empresas com geração ou gestão de contratos. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  await exigirNaPagina(empresaId, temCivel);
  return children;
}
