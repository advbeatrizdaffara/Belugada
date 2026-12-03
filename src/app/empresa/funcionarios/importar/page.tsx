import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { ImportarFuncionarios } from "@/components/ImportarFuncionarios";

export default async function ImportarFuncionariosPage() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Importar funcionários</h1>
        <p className="mt-1 text-body-sm text-ink-muted">Cadastre vários de uma vez a partir de uma planilha.</p>
      </div>
      <ImportarFuncionarios empresaId={empresaId} hrefLista="/empresa/funcionarios" />
    </div>
  );
}
