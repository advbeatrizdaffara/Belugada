import { prisma } from "@/lib/prisma";
import { PedidosAdmin } from "@/components/pedidos/PedidosAdmin";

export default async function PedidosAdminPage() {
  const pedidos = await prisma.pedidoDocumento.findMany({
    orderBy: { createdAt: "desc" },
    include: { empresa: { select: { razaoSocial: true, nomeFantasia: true } } },
  });

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Pedidos de documento</h1>
        <p className="mt-1 text-body text-ink-muted">
          O que os clientes pediram. Suba o modelo na aba Documentos do cliente e marque o pedido como concluído.
        </p>
      </div>
      <PedidosAdmin
        pedidos={pedidos.map((p) => ({
          id: p.id,
          titulo: p.titulo,
          descricao: p.descricao,
          status: p.status,
          resposta: p.resposta,
          criadoEm: p.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
          empresaId: p.empresaId,
          empresaNome: p.empresa.nomeFantasia || p.empresa.razaoSocial,
        }))}
      />
    </div>
  );
}
