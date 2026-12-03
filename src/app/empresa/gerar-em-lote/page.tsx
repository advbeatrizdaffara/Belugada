import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { carregarDadosLote } from "@/lib/dadosLote";
import { GerarDocumentos } from "@/components/documentos/GerarDocumentos";
import { exigirNaPagina } from "@/lib/funcionalidadesServidor";

export default async function GerarEmLotePage() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  await exigirNaPagina(empresaId, (f) => f.trabalhista);

  const dados = await carregarDadosLote(empresaId);
  if (!dados) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Gerar documentos</h1>
        <p className="mt-1 text-body-sm text-ink-muted">Escolha como o documento deve sair.</p>
      </div>
      <GerarDocumentos empresaId={empresaId} dados={dados} />
    </div>
  );
}
