import { prisma } from "@/lib/prisma";
import { carregarDadosLote } from "@/lib/dadosLote";
import { GerarEmLote } from "@/components/documentos/GerarEmLote";
import { EscolherEmpresa } from "@/components/documentos/EscolherEmpresa";

export default async function CriarDocumentoPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { empresa: empresaParam } = await searchParams;
  const empresas = await prisma.empresa.findMany({
    where: { tipoAtendimento: { not: "MODELOS" } },
    orderBy: { razaoSocial: "asc" },
    select: { id: true, razaoSocial: true, nomeFantasia: true },
  });
  const empresaId = empresas.find((e) => e.id === empresaParam)?.id ?? "";
  const dados = empresaId ? await carregarDadosLote(empresaId) : null;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Criar documento</h1>
        <p className="mt-1 text-body-sm text-ink-muted">
          Escolha a empresa, o documento e para quem: um, alguns, um setor ou todos.
        </p>
      </div>
      <EscolherEmpresa
        empresaId={empresaId}
        empresas={empresas.map((e) => ({ id: e.id, nome: e.nomeFantasia || e.razaoSocial }))}
      />
      {dados && <GerarEmLote key={empresaId} empresaId={empresaId} dados={dados} />}
    </div>
  );
}
