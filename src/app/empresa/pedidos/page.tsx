import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PedidosEmpresa } from "@/components/pedidos/PedidosEmpresa";

export default async function PedidosEmpresaPage() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();

  const pedidos = await prisma.pedidoDocumento.findMany({
    where: { empresaId, natureza: "TRABALHISTA" },
    orderBy: { createdAt: "desc" },
    select: { id: true, titulo: true, descricao: true, status: true, resposta: true, createdAt: true },
  });

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Pedidos de documento</h1>
        <p className="mt-1 text-body text-ink-muted">Peça à assessoria jurídica um documento que a sua empresa ainda não tem.</p>
      </div>
      <PedidosEmpresa
        pedidos={pedidos.map((p) => ({
          id: p.id,
          titulo: p.titulo,
          descricao: p.descricao,
          status: p.status,
          resposta: p.resposta,
          criadoEm: p.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
        }))}
      />
    </div>
  );
}
