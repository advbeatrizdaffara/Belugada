import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { BotaoWhatsapp } from "@/components/BotaoWhatsapp";
import { CardAniversariantes } from "@/components/dashboard/CardAniversariantes";
import { CardFuncionarios } from "@/components/dashboard/CardFuncionarios";
import { CardPrazos } from "@/components/dashboard/CardPrazos";
import { Contadores, type Contador } from "@/components/dashboard/Contadores";
import { proximosAniversarios } from "@/lib/aniversarios";
import { lerFuncionalidades } from "@/lib/funcionalidadesServidor";
import { temCivel, temVencendo } from "@/lib/funcionalidades";
import { listarVencendo } from "@/lib/vencendo";
import { linhasDePrazo, resumoDePrazos } from "@/lib/linhasDePrazo";

const JANELA_ANIVERSARIOS = 30;
const JANELA_PRAZOS = 45;
const CLASSE_BOTAO = "inline-flex items-center border px-4 py-2 text-body-sm font-semibold transition-colors";
const CLASSE_BOTAO_SECUNDARIO = `${CLASSE_BOTAO} border-border bg-surface text-ink hover:border-pedra-300`;
const CLASSE_BOTAO_PRIMARIO = `${CLASSE_BOTAO} border-primary bg-primary text-white hover:bg-primary-hover`;

function IconePessoas() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
      <circle cx="7" cy="6.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2 17c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M13 8.5a2.5 2.5 0 100-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12.5 12.1c2.24.3 4 2.32 4 4.9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconePessoasGrande() {
  return (
    <svg viewBox="0 0 32 32" fill="none" className="h-6 w-6" aria-hidden="true">
      <circle cx="12" cy="11" r="4" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 27c0-4.4 3.6-8 8-8s8 3.6 8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M21 13.5a4 4 0 100-8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20 19.4c3.4.6 6 3.8 6 7.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default async function EmpresaDashboard() {
  const session = await auth();
  const empresaId = session!.user.empresaId!;
  const funcionalidades = await lerFuncionalidades(empresaId);
  const { trabalhista } = funcionalidades;
  // quem só gera contratos não tem prazos nem funcionários para mostrar aqui
  if (!temVencendo(funcionalidades)) {
    if (temCivel(funcionalidades)) redirect("/empresa/contratos");
    return (
      <EmptyState
        icone={<IconePessoas />}
        titulo="Nenhuma funcionalidade liberada"
        descricao="A assessoria ainda não liberou nenhuma funcionalidade para a sua empresa. Fale com ela pelo WhatsApp."
      />
    );
  }

  const [funcionarios, prazos] = await Promise.all([
    trabalhista ? prisma.funcionario.findMany({ where: { empresaId }, orderBy: { createdAt: "desc" } }) : [],
    listarVencendo({ empresaId, janelaDias: JANELA_PRAZOS }),
  ]);
  const ativos = funcionarios.filter((f) => !f.dataDesligamento);
  const pendente = (s: string) => s === "PENDENTE" || s === "EM_GERACAO";
  const pendentes = ativos.filter((f) => pendente(f.statusDocumentacao)).length;
  const completos = ativos.filter((f) => f.statusDocumentacao === "COMPLETO").length;
  const semEquipe = trabalhista && funcionarios.length === 0;

  const contadores: Contador[] = [
    ...(trabalhista
      ? [
          { valor: ativos.length, nome: "Funcionários", detalhe: `${completos} com documentação completa`, href: "/empresa/funcionarios" },
          { valor: pendentes, nome: "Documentação pendente", detalhe: pendentes > 0 ? "Falta gerar documentos" : "Tudo em dia", href: "#funcionarios" },
        ]
      : []),
    { valor: prazos.length, nome: "Prazos", detalhe: resumoDePrazos(prazos), href: "#prazos" },
  ];

  const cardPrazos = (
    <CardPrazos
      itens={linhasDePrazo(prazos, (i) =>
        i.contratoId
          ? `/empresa/contratos/${i.contratoId}`
          : i.funcionarioId
            ? `/empresa/funcionarios/${i.funcionarioId}`
            : "/empresa/vencendo#padroes-de-prazo"
      )}
      janelaDias={JANELA_PRAZOS}
      hrefTodos="/empresa/vencendo"
      mostrarEmpresa={false}
      mostrarFiltros={trabalhista && funcionalidades.gestaoCivel}
    />
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-ink">Dashboard</h1>
          <p className="mt-1 text-body-sm text-ink-muted">
            {trabalhista ? "Seus funcionários e os prazos que estão chegando." : "Os prazos dos seus contratos."}
          </p>
        </div>
        {trabalhista && (
          <div className="flex flex-wrap gap-3">
            <Link href="/empresa/funcionarios/importar" className={CLASSE_BOTAO_SECUNDARIO}>
              Importar planilha
            </Link>
            <Link href="/empresa/gerar-em-lote" className={CLASSE_BOTAO_SECUNDARIO}>
              Gerar documentos
            </Link>
            <Link href="/empresa/funcionarios/novo" className={CLASSE_BOTAO_PRIMARIO}>
              + Cadastrar funcionário
            </Link>
          </div>
        )}
      </div>

      <Contadores itens={contadores} />

      {!trabalhista ? (
        cardPrazos
      ) : semEquipe ? (
        <>
          <EmptyState
            icone={<IconePessoasGrande />}
            titulo="Nenhum funcionário cadastrado ainda"
            descricao="Cadastre o primeiro funcionário pra gerar os documentos trabalhistas dele automaticamente."
            acao={{ rotulo: "+ Cadastrar funcionário", href: "/empresa/funcionarios/novo" }}
          />
          {prazos.length > 0 && cardPrazos}
        </>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-5">
          <div className="xl:col-span-3">
            <CardFuncionarios
              funcionarios={ativos.map((f) => ({
                id: f.id,
                nome: f.nomeCompleto,
                cargo: f.cargo,
                statusDocumentacao: f.statusDocumentacao,
                pendente: pendente(f.statusDocumentacao),
              }))}
            />
          </div>
          <div className="xl:col-span-2">{cardPrazos}</div>
        </div>
      )}

      {trabalhista && (
        <>
          {!semEquipe && (
            <CardAniversariantes
              itens={proximosAniversarios(funcionarios, JANELA_ANIVERSARIOS)}
              janelaDias={JANELA_ANIVERSARIOS}
              hrefFuncionario={(id) => `/empresa/funcionarios/${id}`}
            />
          )}
          <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="text-body font-semibold text-ink">Precisa de um documento que ainda não tem?</p>
              <p className="text-body-sm text-ink-muted">Descreva o caso e acompanhe o pedido por aqui.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <BotaoWhatsapp variante="inline" mensagem="Olá! Preciso de um novo documento. Podem me ajudar?" />
              <Link href="/empresa/pedidos" className={CLASSE_BOTAO_PRIMARIO}>
                Pedir documento
              </Link>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
