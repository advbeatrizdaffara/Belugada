import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PedidosAdmin } from "@/components/pedidos/PedidosAdmin";
import { formatarDataCurta } from "@/lib/formatadores";

const ABAS = [
  { id: "TRABALHISTA", rotulo: "Trabalhista" },
  { id: "CIVEL", rotulo: "Cível" },
] as const;

export default async function PedidosAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { natureza: naturezaParam } = await searchParams;
  const natureza = naturezaParam === "CIVEL" ? "CIVEL" : "TRABALHISTA";

  const [pedidos, abertos] = await Promise.all([
    prisma.pedidoDocumento.findMany({
      where: { natureza },
      orderBy: { createdAt: "desc" },
      include: { empresa: { select: { razaoSocial: true, nomeFantasia: true } } },
    }),
    prisma.pedidoDocumento.groupBy({
      by: ["natureza"],
      where: { status: { in: ["ABERTO", "EM_ANDAMENTO"] } },
      _count: true,
    }),
  ]);
  const emAberto = (n: string) => abertos.find((a) => a.natureza === n)?._count ?? 0;

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Pedidos</h1>
        <p className="mt-1 text-body text-ink-muted">
          {natureza === "CIVEL"
            ? "Contratos personalizados que os clientes pediram. Suba o modelo na aba Documentos do cliente, em Cível, e marque o pedido como concluído."
            : "Documentos que os clientes pediram. Suba o modelo na aba Documentos do cliente e marque o pedido como concluído."}
        </p>
      </div>

      <nav aria-label="Tipo de pedido" className="flex gap-6 border-b border-border">
        {ABAS.map((a) => (
          <Link
            key={a.id}
            href={`/admin/pedidos?natureza=${a.id}`}
            aria-current={natureza === a.id ? "page" : undefined}
            className={[
              "-mb-px border-b-2 pb-2 text-body-sm font-medium transition-colors",
              natureza === a.id
                ? "border-salvia-600 text-ink dark:border-salvia-300"
                : "border-transparent text-ink-muted hover:text-ink",
            ].join(" ")}
          >
            {a.rotulo}
            {emAberto(a.id) > 0 && <span className="ml-1.5 text-ink-muted">· {emAberto(a.id)} em aberto</span>}
          </Link>
        ))}
      </nav>

      <PedidosAdmin
        key={natureza}
        pedidos={pedidos.map((p) => ({
          id: p.id,
          titulo: p.titulo,
          descricao: p.descricao,
          status: p.status,
          resposta: p.resposta,
          criadoEm: p.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
          empresaId: p.empresaId,
          empresaNome: p.empresa.nomeFantasia || p.empresa.razaoSocial,
          parteNome: p.parteNome,
          prazoDesejado: p.prazoDesejado ? formatarDataCurta(p.prazoDesejado) : null,
          natureza: p.natureza,
        }))}
      />
    </div>
  );
}
