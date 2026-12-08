import { prisma } from "@/lib/prisma";
import { carregarDadosLote } from "@/lib/dadosLote";
import { GerarDocumentos } from "@/components/documentos/GerarDocumentos";
import { EscolherEmpresa } from "@/components/documentos/EscolherEmpresa";

export default async function CriarDocumentoPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { empresa: empresaParam } = await searchParams;
  const empresas = await prisma.empresa.findMany({
    orderBy: { razaoSocial: "asc" },
    select: { id: true, razaoSocial: true, nomeFantasia: true, tipoAtendimento: true },
  });
  const escolhida = empresas.find((e) => e.id === empresaParam);
  const empresaId = escolhida?.id ?? "";
  const dados = empresaId ? await carregarDadosLote(empresaId, { comBiblioteca: true }) : null;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Criar documento</h1>
        <p className="mt-1 text-body-sm text-ink-muted">
          Escolha a empresa e como o documento deve sair.
        </p>
      </div>
      <EscolherEmpresa
        empresaId={empresaId}
        empresas={empresas.map((e) => ({
          id: e.id,
          nome: `${e.nomeFantasia || e.razaoSocial}${e.tipoAtendimento === "MODELOS" ? " (somente modelos)" : ""}`,
        }))}
      />
      {dados && (
        <GerarDocumentos key={empresaId} empresaId={empresaId} dados={dados} soModelos={escolhida?.tipoAtendimento === "MODELOS"} />
      )}
    </div>
  );
}
