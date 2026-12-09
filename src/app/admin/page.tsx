import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/Card";
import { IconePasta } from "@/components/documentos/IconePasta";
import { Contadores } from "@/components/dashboard/Contadores";
import { CardPrazos } from "@/components/dashboard/CardPrazos";
import { CardEmpresas } from "@/components/dashboard/CardEmpresas";
import { CLASSE_LINK } from "@/components/dashboard/Filtros";
import { listarVencendo } from "@/lib/vencendo";
import { linhasDePrazo, resumoDePrazos } from "@/lib/linhasDePrazo";
import { ATENDIMENTO } from "@/lib/tipoAtendimento";
import { formatarTempoRelativo } from "@/lib/notificacoes";
import { formatarDataCurta } from "@/lib/formatadores";
import { NOME_SEM_PASTA, ordenarPastas } from "@/lib/pastas";

const JANELA_DIAS = 45;
const CLASSE_BOTAO = "inline-flex items-center border px-4 py-2 text-body-sm font-semibold transition-colors";
const CLASSE_BOTAO_SECUNDARIO = `${CLASSE_BOTAO} border-border bg-surface text-ink hover:border-pedra-300`;

const SELO_PEDIDO = {
  ABERTO: { rotulo: "Aberto", classe: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
  EM_ANDAMENTO: { rotulo: "Em andamento", classe: "bg-salvia-50 text-salvia-700 dark:bg-salvia-900 dark:text-salvia-200" },
} as const;

export default async function AdminDashboard() {
  const [prazos, pedidos, empresas, templates, pastas, atividades] = await Promise.all([
    listarVencendo({ janelaDias: JANELA_DIAS }),
    prisma.pedidoDocumento.findMany({
      where: { status: { in: ["ABERTO", "EM_ANDAMENTO"] } },
      orderBy: { createdAt: "desc" },
      include: { empresa: { select: { razaoSocial: true, nomeFantasia: true } } },
    }),
    prisma.empresa.findMany({
      orderBy: { razaoSocial: "asc" },
      select: {
        id: true,
        razaoSocial: true,
        nomeFantasia: true,
        tipoAtendimento: true,
        _count: { select: { funcionarios: true } },
      },
    }),
    prisma.templateDocumento.groupBy({
      by: ["natureza", "pastaId"],
      where: { ativo: true, empresaId: null },
      _count: true,
    }),
    prisma.pastaDocumento.findMany({ orderBy: [{ natureza: "desc" }, { ordem: "asc" }, { nome: "asc" }] }),
    prisma.notificacao.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { empresa: { select: { razaoSocial: true, nomeFantasia: true } } },
    }),
  ]);

  const totalModelos = templates.reduce((soma, g) => soma + g._count, 0);
  const modelosDaPasta = (pastaId: string) => templates.find((g) => g.pastaId === pastaId)?._count ?? 0;
  const semPasta = templates.filter((g) => !g.pastaId);
  const linhasPasta = [
    ...ordenarPastas(pastas).map((p) => ({ chave: p.id, nome: p.nome, natureza: p.natureza, total: modelosDaPasta(p.id) })),
    ...semPasta.map((g) => ({ chave: `sem-${g.natureza}`, nome: NOME_SEM_PASTA, natureza: g.natureza, total: g._count })),
  ].filter((p) => p.total > 0);

  const contar = (lista: { empresaId: string }[], id: string) => lista.filter((i) => i.empresaId === id).length;
  const soModelos = empresas.filter((e) => e.tipoAtendimento === "MODELOS").length;
  const aguardando = pedidos.filter((p) => p.status === "ABERTO").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-ink">Dashboard</h1>
          <p className="mt-1 text-body-sm text-ink-muted">O que precisa de atenção hoje, em todos os clientes.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/criar-documento" className={CLASSE_BOTAO_SECUNDARIO}>
            Gerar documento
          </Link>
          <Link href="/admin/empresas/nova" className={`${CLASSE_BOTAO} border-primary bg-primary text-white hover:bg-primary-hover`}>
            + Nova empresa
          </Link>
        </div>
      </div>

      <Contadores
        itens={[
          { valor: prazos.length, nome: "Prazos", detalhe: resumoDePrazos(prazos), href: "#prazos" },
          { valor: pedidos.length, nome: "Pedidos em aberto", detalhe: `${aguardando} aguardando início`, href: "#pedidos" },
          { valor: empresas.length, nome: "Empresas", detalhe: `${soModelos} somente modelos`, href: "#empresas" },
          { valor: totalModelos, nome: "Modelos na biblioteca", detalhe: `${pastas.length} pastas`, href: "#biblioteca" },
        ]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <CardPrazos
            itens={linhasDePrazo(prazos, (i) =>
              i.contratoId
                ? `/admin/empresas/${i.empresaId}/contratos/${i.contratoId}`
                : i.funcionarioId
                  ? `/admin/empresas/${i.empresaId}/funcionarios/${i.funcionarioId}`
                  : `/admin/empresas/${i.empresaId}?aba=dados`
            )}
            janelaDias={JANELA_DIAS}
            hrefTodos="/admin/vencendo"
            mostrarEmpresa
            mostrarFiltros
          />
        </div>
        <Card id="pedidos" className="xl:col-span-2">
          <CardContent className="pt-5">
            <h2 className="text-h3 text-ink">Pedidos</h2>
            <p className="mb-3 text-caption text-ink-muted">O que os clientes pediram</p>
            {pedidos.length === 0 ? (
              <p className="border-t border-border py-4 text-body-sm text-ink-muted">Nenhum pedido em aberto.</p>
            ) : (
              <ul className="divide-y divide-border border-t border-border">
                {pedidos.slice(0, 6).map((p) => {
                  const selo = SELO_PEDIDO[p.status as keyof typeof SELO_PEDIDO];
                  return (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-0 flex-1 basis-36">
                        <p className="text-body-sm font-semibold text-ink">{p.titulo}</p>
                        <p className="text-caption text-ink-muted">
                          {p.empresa.nomeFantasia || p.empresa.razaoSocial} · {formatarDataCurta(p.createdAt)}
                        </p>
                      </div>
                      <span className={`rounded-pa-full px-2.5 py-0.5 text-caption font-medium ${selo.classe}`}>{selo.rotulo}</span>
                      <Link
                        href={`/admin/pedidos?natureza=${p.natureza}`}
                        aria-label={`Abrir o pedido ${p.titulo}`}
                        className={CLASSE_BOTAO_SECUNDARIO}
                      >
                        Abrir
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="border-t border-border pt-3 text-body-sm">
              <Link href="/admin/pedidos" className={`font-semibold ${CLASSE_LINK}`}>
                Ver todos os pedidos
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>

      <CardEmpresas
        empresas={empresas.map((e) => {
          const modelos = e.tipoAtendimento === "MODELOS";
          return {
            id: e.id,
            nome: e.nomeFantasia || e.razaoSocial,
            atendimento: ATENDIMENTO[e.tipoAtendimento].rotulo,
            funcionarios: modelos ? null : e._count.funcionarios,
            prazos: modelos ? null : contar(prazos, e.id),
            pedidos: contar(pedidos, e.id),
          };
        })}
      />

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card id="biblioteca">
          <CardContent className="pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h3 text-ink">Biblioteca de documentos</h2>
              <Link href="/admin/templates-padrao" className={CLASSE_BOTAO_SECUNDARIO}>
                + Enviar modelo
              </Link>
            </div>
            <ul className="divide-y divide-border border-t border-border">
              {linhasPasta.map((p) => (
                <li key={p.chave} className="flex items-center gap-2.5 py-3 text-body-sm">
                  <IconePasta />
                  <Link href={`/admin/templates-padrao?natureza=${p.natureza}`} className={`flex-1 ${CLASSE_LINK}`}>
                    {p.nome}
                    {p.natureza === "CIVEL" && <span className="text-ink-muted"> · Cível</span>}
                  </Link>
                  <span className="text-caption text-ink-muted">
                    {p.total} {p.total === 1 ? "modelo" : "modelos"}
                  </span>
                </li>
              ))}
              {linhasPasta.length === 0 && <li className="py-4 text-body-sm text-ink-muted">Nenhum modelo na biblioteca ainda.</li>}
            </ul>
            <p className="border-t border-border pt-3 text-body-sm">
              <Link href="/admin/templates-padrao" className={`font-semibold ${CLASSE_LINK}`}>
                Abrir a biblioteca
              </Link>
            </p>
          </CardContent>
        </Card>
        <Card id="atividades">
          <CardContent className="pt-5">
            <h2 className="mb-3 text-h3 text-ink">Atividades</h2>
            <ul className="divide-y divide-border border-t border-border">
              {atividades.map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-body-sm font-medium text-ink">{a.descricao}</p>
                    <p className="text-caption text-ink-muted">{a.empresa.nomeFantasia || a.empresa.razaoSocial}</p>
                  </div>
                  <span className="text-caption text-ink-muted">{formatarTempoRelativo(a.createdAt)}</span>
                </li>
              ))}
              {atividades.length === 0 && <li className="py-4 text-body-sm text-ink-muted">Nenhuma atividade ainda.</li>}
            </ul>
            <p className="border-t border-border pt-3 text-body-sm">
              <Link href="/admin/notificacoes" className={`font-semibold ${CLASSE_LINK}`}>
                Ver todas as atividades
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
