import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { carregarDadosLote } from "@/lib/dadosLote";
import { GerarEmLote } from "@/components/documentos/GerarEmLote";

export default async function GerarEmLotePage() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();

  const dados = await carregarDadosLote(empresaId);
  if (!dados) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Gerar em lote</h1>
        <p className="mt-1 text-body-sm text-ink-muted">
          Um documento para vários funcionários de uma vez, com um arquivo por pessoa.
        </p>
      </div>
      <GerarEmLote empresaId={empresaId} dados={dados} />
    </div>
  );
}
