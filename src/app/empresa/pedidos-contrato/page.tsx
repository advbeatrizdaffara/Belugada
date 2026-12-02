import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PedidosEmpresa } from "@/components/pedidos/PedidosEmpresa";
import { exigirNaPagina } from "@/lib/funcionalidadesServidor";
import { formatarDataCurta } from "@/lib/formatadores";

export default async function PedidosContratoPage() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  await exigirNaPagina(empresaId, (f) => f.geracaoCivel);

  const pedidos = await prisma.pedidoDocumento.findMany({
    where: { empresaId, natureza: "CIVEL" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      titulo: true,
      descricao: true,
      status: true,
      resposta: true,
      createdAt: true,
      parteNome: true,
      prazoDesejado: true,
    },
  });

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Pedidos de contrato</h1>
        <p className="mt-1 text-body text-ink-muted">
          Contratos personalizados pedidos à assessoria. Os pedidos de documentos de funcionários ficam em Trabalhista.
        </p>
      </div>
      <PedidosEmpresa
        natureza="CIVEL"
        pedidos={pedidos.map((p) => ({
          id: p.id,
          titulo: p.titulo,
          descricao: p.descricao,
          status: p.status,
          resposta: p.resposta,
          criadoEm: p.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
          parteNome: p.parteNome,
          prazoDesejado: p.prazoDesejado ? formatarDataCurta(p.prazoDesejado) : null,
        }))}
      />
    </div>
  );
}
