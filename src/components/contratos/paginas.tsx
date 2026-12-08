import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { lerFuncionalidades } from "@/lib/funcionalidadesServidor";
import { listarDocumentosEmpresa, listarPastas } from "@/lib/documentosEmpresa";
import { linhasContratos, linhasPartes, opcoesPartes } from "@/lib/listasCivel";
import { rotasCivel, ehAdmin } from "@/lib/rotasCivel";
import { dataIso } from "@/lib/prazos";
import { opcoesCnpj } from "@/lib/unidadesServidor";
import { TabelaContratos } from "./TabelaContratos";
import { TabelaPartes } from "./TabelaPartes";
import { NovoContrato } from "./NovoContrato";
import { ContratoDadosForm } from "./ContratoDadosForm";
import { condicoesDoBanco } from "./CamposCondicoes";
import { ParteForm, PARTE_VAZIA, type DadosParteForm } from "./ParteForm";
import { ExcluirParte } from "./ExcluirParte";

// Telas cíveis compartilhadas: a empresa usa base "/empresa"; o admin, operando
// pela empresa, usa "/admin/empresas/<id>". As rotas só repassam os parâmetros.

const classeBotao = {
  primario: "bg-primary px-4 py-2 text-body-sm font-semibold text-white transition-colors hover:bg-primary-hover",
  secundario:
    "border border-border bg-surface px-4 py-2 text-body-sm font-semibold text-ink transition-colors hover:border-pedra-300",
};

function Cabecalho({ titulo, subtitulo, migalha, acoes }: { titulo: string; subtitulo?: string; migalha?: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <div>
      {migalha && <p className="text-body-sm text-ink-muted">{migalha}</p>}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-ink">{titulo}</h1>
          {subtitulo && <p className="mt-1 text-body text-ink-muted">{subtitulo}</p>}
        </div>
        {acoes && <div className="flex flex-wrap gap-3">{acoes}</div>}
      </div>
    </div>
  );
}

function LinkMigalha({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-salvia-600 hover:underline dark:text-salvia-300">
      {children}
    </Link>
  );
}

/** Botões "Novo contrato" / "Cadastrar já assinado" conforme o que a empresa contratou. */
export async function BotoesNovoContrato({ empresaId, base, parteId }: { empresaId: string; base: string; parteId?: string }) {
  const f = await lerFuncionalidades(empresaId);
  return (
    <>
      {f.gestaoCivel && (
        <Link href={rotasCivel.cadastrarContrato(base, parteId)} className={classeBotao.secundario}>
          Cadastrar contrato já assinado
        </Link>
      )}
      {f.geracaoCivel && (
        <Link href={rotasCivel.novoContrato(base, parteId)} className={classeBotao.primario}>
          Novo contrato
        </Link>
      )}
    </>
  );
}

/** Lista de contratos de uma empresa (página da empresa e aba do admin). */
export async function ListaContratosEmpresa({ empresaId, base }: { empresaId: string; base: string }) {
  const [linhas, f] = await Promise.all([linhasContratos({ empresaId }), lerFuncionalidades(empresaId)]);
  return (
    <div className="space-y-4">
      {f.geracaoCivel && !f.gestaoCivel && (
        <p className="border border-areia-200 bg-areia-50 px-4 py-3 text-body-sm text-areia-800 dark:border-areia-800 dark:bg-areia-950 dark:text-areia-200">
          {ehAdmin(base) ? "Esta empresa contratou" : "Sua empresa contratou"} só a <strong className="font-semibold">geração</strong>{" "}
          de contratos: a lista mostra o que foi gerado, sem vigência nem lembretes.
        </p>
      )}
      {f.gestaoCivel && !f.geracaoCivel && (
        <p className="border border-areia-200 bg-areia-50 px-4 py-3 text-body-sm text-areia-800 dark:border-areia-800 dark:bg-areia-950 dark:text-areia-200">
          {ehAdmin(base) ? "Esta empresa contratou" : "Sua empresa contratou"} a <strong className="font-semibold">gestão</strong>{" "}
          de contratos: cadastre os contratos já assinados para acompanhar vigência e prazos.
        </p>
      )}
      <TabelaContratos linhas={linhas} gestao={f.gestaoCivel} base={base} />
    </div>
  );
}

export async function PaginaContratos({ empresaId, base }: { empresaId: string; base: string }) {
  return (
    <div className="space-y-6">
      <Cabecalho
        titulo="Contratos"
        subtitulo="Com clientes, prestadores e fornecedores."
        acoes={<BotoesNovoContrato empresaId={empresaId} base={base} />}
      />
      <ListaContratosEmpresa empresaId={empresaId} base={base} />
    </div>
  );
}

export async function PaginaNovoContrato({ empresaId, base, parteId }: { empresaId: string; base: string; parteId?: string }) {
  const [f, partes, modelos, pastas, cnpjs] = await Promise.all([
    lerFuncionalidades(empresaId),
    opcoesPartes(empresaId),
    listarDocumentosEmpresa(empresaId, "CIVEL", { comBiblioteca: ehAdmin(base) }),
    listarPastas("CIVEL"),
    opcoesCnpj(empresaId),
  ]);
  if (!f.geracaoCivel) notFound();
  return (
    <div className="max-w-4xl space-y-6">
      <Cabecalho
        titulo="Novo contrato"
        subtitulo="A minuta sai pronta, com os dados da empresa e da parte já preenchidos."
        migalha={
          <>
            <LinkMigalha href={rotasCivel.contratos(base)}>Contratos</LinkMigalha> / Novo
          </>
        }
      />
      <NovoContrato
        base={base}
        empresaId={ehAdmin(base) ? empresaId : undefined}
        partes={partes}
        modelos={modelos.map((m) => ({ id: m.id, nome: m.nome, pastaId: m.pastaId, exclusivo: m.exclusivo, liberado: m.liberado, variaveisDetectadas: m.variaveisDetectadas }))}
        pastas={pastas}
        cnpjs={cnpjs}
        gestao={f.gestaoCivel}
        parteInicial={partes.some((p) => p.id === parteId) ? parteId : undefined}
        hrefPedido={ehAdmin(base) ? undefined : "/empresa/pedidos-contrato"}
      />
    </div>
  );
}

export async function PaginaCadastrarContrato({ empresaId, base, parteId }: { empresaId: string; base: string; parteId?: string }) {
  const [f, partes, cnpjs] = await Promise.all([lerFuncionalidades(empresaId), opcoesPartes(empresaId), opcoesCnpj(empresaId)]);
  if (!f.gestaoCivel) notFound();
  return (
    <div className="max-w-4xl space-y-6">
      <Cabecalho
        titulo="Cadastrar contrato já assinado"
        subtitulo="Para contratos feitos fora daqui: só os dados, para acompanhar vigência e prazos."
        migalha={
          <>
            <LinkMigalha href={rotasCivel.contratos(base)}>Contratos</LinkMigalha> / Cadastrar já assinado
          </>
        }
      />
      <Card>
        <CardContent className="pt-6">
          <ContratoDadosForm
            base={base}
            empresaId={ehAdmin(base) ? empresaId : undefined}
            partes={partes}
            cnpjs={cnpjs}
            parteInicial={partes.some((p) => p.id === parteId) ? parteId : undefined}
            gestao
          />
        </CardContent>
      </Card>
    </div>
  );
}

export async function PaginaEditarContrato({ empresaId, base, contratoId }: { empresaId: string; base: string; contratoId: string }) {
  const [contrato, f, cnpjs] = await Promise.all([
    prisma.contratoCivel.findFirst({ where: { id: contratoId, empresaId }, include: { parte: { select: { nome: true } } } }),
    lerFuncionalidades(empresaId),
    opcoesCnpj(empresaId),
  ]);
  if (!contrato) notFound();
  return (
    <div className="max-w-4xl space-y-6">
      <Cabecalho
        titulo="Editar condições"
        subtitulo={`${contrato.parte.nome} · ${contrato.objeto}`}
        migalha={
          <>
            <LinkMigalha href={rotasCivel.contratos(base)}>Contratos</LinkMigalha> /{" "}
            <LinkMigalha href={rotasCivel.contrato(base, contrato.id)}>{contrato.parte.nome}</LinkMigalha> / Editar
          </>
        }
      />
      {contrato.origem === "MODELO" && (
        <p className="border border-border bg-surface-alt px-4 py-3 text-body-sm text-ink">
          Mudar as condições não altera as minutas já geradas. Se o contrato já foi assinado, gere um aditivo.
        </p>
      )}
      <Card>
        <CardContent className="pt-6">
          <ContratoDadosForm
            base={base}
            contratoId={contrato.id}
            cnpjs={cnpjs}
            unidadeInicial={contrato.unidadeId ?? ""}
            gestao={f.gestaoCivel}
            inicial={condicoesDoBanco({
              ...contrato,
              inicioVigencia: contrato.inicioVigencia ? dataIso(contrato.inicioVigencia) : null,
              fimVigencia: contrato.fimVigencia ? dataIso(contrato.fimVigencia) : null,
            })}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export async function ListaPartesEmpresa({ empresaId, base }: { empresaId: string; base: string }) {
  return <TabelaPartes linhas={await linhasPartes({ empresaId })} base={base} />;
}

export async function PaginaPartes({ empresaId, base }: { empresaId: string; base: string }) {
  return (
    <div className="space-y-6">
      <Cabecalho
        titulo="Clientes e prestadores"
        subtitulo="Cadastre uma vez: os dados entram sozinhos nos contratos com essa parte."
        acoes={
          <Link href={rotasCivel.novaParte(base)} className={classeBotao.primario}>
            Cadastrar parte
          </Link>
        }
      />
      <ListaPartesEmpresa empresaId={empresaId} base={base} />
    </div>
  );
}

export function PaginaNovaParte({ empresaId, base }: { empresaId: string; base: string }) {
  return (
    <div className="max-w-3xl space-y-6">
      <Cabecalho
        titulo="Cadastrar parte"
        subtitulo="Cliente, prestador ou fornecedor."
        migalha={
          <>
            <LinkMigalha href={rotasCivel.partes(base)}>Clientes e prestadores</LinkMigalha> / Cadastrar
          </>
        }
      />
      <Card>
        <CardContent className="pt-6">
          <ParteForm base={base} empresaId={ehAdmin(base) ? empresaId : undefined} />
        </CardContent>
      </Card>
    </div>
  );
}

export async function PaginaParte({ empresaId, base, parteId }: { empresaId: string; base: string; parteId: string }) {
  const parte = await prisma.parteContrato.findFirst({ where: { id: parteId, empresaId } });
  if (!parte) notFound();
  const [contratos, f] = await Promise.all([linhasContratos({ empresaId, parteId }), lerFuncionalidades(empresaId)]);
  const inicial: DadosParteForm = { ...PARTE_VAZIA };
  for (const chave of Object.keys(PARTE_VAZIA) as (keyof DadosParteForm)[]) {
    const valor = parte[chave as keyof typeof parte];
    if (typeof valor === "string") (inicial as unknown as Record<string, string>)[chave] = valor;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <Cabecalho
        titulo={parte.nome}
        migalha={
          <>
            <LinkMigalha href={rotasCivel.partes(base)}>Clientes e prestadores</LinkMigalha> / {parte.nome}
          </>
        }
        acoes={<BotoesNovoContrato empresaId={empresaId} base={base} parteId={parte.id} />}
      />
      <section className="space-y-3">
        <h2 className="text-body font-semibold text-ink">Contratos com esta parte</h2>
        <TabelaContratos linhas={contratos} gestao={f.gestaoCivel} base={base} />
      </section>
      <Card>
        <CardHeader>
          <CardTitle>Dados</CardTitle>
        </CardHeader>
        <CardContent>
          <ParteForm base={base} parteId={parte.id} inicial={inicial} />
        </CardContent>
      </Card>
      {contratos.length === 0 && <ExcluirParte parteId={parte.id} nome={parte.nome} hrefDepois={rotasCivel.partes(base)} />}
    </div>
  );
}
