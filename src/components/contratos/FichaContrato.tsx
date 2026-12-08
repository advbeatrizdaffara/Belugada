import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { AcoesContrato } from "./AcoesContrato";
import { DocumentosContrato } from "./DocumentosContrato";
import { listarDocumentosEmpresa } from "@/lib/documentosEmpresa";
import { lerFuncionalidades } from "@/lib/funcionalidadesServidor";
import {
  cicloAtual,
  CLASSES_SITUACAO,
  ROTULOS_PERIODICIDADE,
  ROTULOS_SITUACAO,
  ROTULOS_TIPO_PARTE,
} from "@/lib/contratos";
import { diasAte, prazosDoContrato, ROTULOS_PRAZO, type Prazo } from "@/lib/prazos";
import {
  dataIsoParaUtc,
  formatarCnpj,
  formatarCpf,
  formatarDataCurta,
  formatarMoeda,
  hojeEmBrasilia,
} from "@/lib/formatadores";
import { rotasCivel, ehAdmin } from "@/lib/rotasCivel";
import { opcoesCnpj } from "@/lib/unidadesServidor";
import { descricaoPrazo } from "@/lib/vencimentos";

function Dado({ rotulo, valor, largo }: { rotulo: string; valor: React.ReactNode; largo?: boolean }) {
  return (
    <div className={largo ? "sm:col-span-2" : undefined}>
      <dt className="text-caption text-ink-muted">{rotulo}</dt>
      <dd className="text-body-sm font-semibold text-ink">{valor || <span className="font-normal text-ink-muted">—</span>}</dd>
    </div>
  );
}

/** Linha do tempo da vigência: início, reajuste, hoje, aviso e fim. */
function LinhaDoTempo({ inicio, fim, hoje, prazos }: { inicio: Date; fim: Date; hoje: Date; prazos: Prazo[] }) {
  const total = fim.getTime() - inicio.getTime();
  const pos = (d: Date) => Math.min(100, Math.max(0, ((d.getTime() - inicio.getTime()) / total) * 100));
  const aviso = prazos.find((p) => p.tipo === "CONTRATO_AVISO");
  const reajuste = prazos.find((p) => p.tipo === "CONTRATO_REAJUSTE" && p.data > inicio && p.data < fim);
  const posHoje = pos(hoje);

  return (
    <div>
      <div className="relative h-20" aria-hidden="true">
        <div className="absolute inset-x-0 top-9 h-1.5 bg-pedra-100 dark:bg-pedra-800" />
        <div className="absolute left-0 top-9 h-1.5 bg-salvia-600" style={{ width: `${posHoje}%` }} />
        {[
          { d: inicio, rotulo: "Início", alinhar: "left" as const },
          ...(reajuste ? [{ d: reajuste.data, rotulo: "Reajuste", alinhar: "center" as const }] : []),
          { d: fim, rotulo: "Fim", alinhar: "right" as const },
        ].map((m) => (
          <div
            key={m.rotulo}
            className="absolute top-0 text-caption"
            style={{
              left: `${pos(m.d)}%`,
              transform: m.alinhar === "center" ? "translateX(-50%)" : m.alinhar === "right" ? "translateX(-100%)" : undefined,
              textAlign: m.alinhar,
            }}
          >
            <span className="block text-ink-muted">{m.rotulo}</span>
            <span
              className={["mt-1 block h-5 w-0.5 bg-ink", m.alinhar === "right" ? "ml-auto" : m.alinhar === "center" ? "mx-auto" : ""].join(" ")}
            />
            <span className="mt-1.5 block font-semibold tabular-nums text-ink">{formatarDataCurta(m.d)}</span>
          </div>
        ))}
        {aviso && (
          <span className="absolute top-6 h-5 w-0.5 bg-amber-600" style={{ left: `${pos(aviso.data)}%` }} />
        )}
        <span
          className="absolute top-[34px] h-3 w-3 -translate-x-1/2 rounded-full bg-salvia-600 ring-2 ring-surface"
          style={{ left: `${posHoje}%` }}
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-caption">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="h-2.5 w-2.5 rounded-full bg-salvia-600" aria-hidden="true" />
          Hoje, {formatarDataCurta(hoje)}
        </span>
        {aviso && (
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
            <span className="h-3 w-0.5 bg-amber-600" aria-hidden="true" />
            Avisar a não renovação até {formatarDataCurta(aviso.data)}
          </span>
        )}
      </div>
    </div>
  );
}

/** Ficha do contrato — a mesma para a empresa e para o admin (base muda os links). */
export async function FichaContrato({ contratoId, empresaId, base }: { contratoId: string; empresaId: string; base: string }) {
  const [contrato, funcionalidades, modelos] = await Promise.all([
    prisma.contratoCivel.findFirst({
      where: { id: contratoId, empresaId },
      include: { parte: true, documentos: { orderBy: { geradoEm: "desc" } } },
    }),
    lerFuncionalidades(empresaId),
    listarDocumentosEmpresa(empresaId, "CIVEL", { comBiblioteca: ehAdmin(base) }),
  ]);
  if (!contrato) notFound();
  const cnpjs = await opcoesCnpj(empresaId);
  const cnpjDoContrato = cnpjs.find((c) => c.id === (contrato.unidadeId ?? ""));
  const atividades = await prisma.notificacao.findMany({
    where: { entidade: "ContratoCivel", entidadeId: contratoId },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: { id: true, descricao: true, createdAt: true, usuario: { select: { nome: true, emailOuLogin: true } } },
  });

  const gestao = funcionalidades.gestaoCivel;
  const hoje = dataIsoParaUtc(hojeEmBrasilia())!;
  const ciclo = cicloAtual(contrato, hoje);
  const prazos = gestao ? prazosDoContrato(contrato, hoje).sort((a, b) => a.data.getTime() - b.data.getTime()) : [];
  const aviso = prazos.find((p) => p.tipo === "CONTRATO_AVISO");
  const diasAviso = aviso ? diasAte(aviso.data, hoje) : null;
  const p = contrato.parte;
  const documentoParte = p.pessoa === "JURIDICA" ? formatarCnpj(p.documento) : formatarCpf(p.documento);
  const minutasModelos = modelos.map((m) => ({
    id: m.id,
    nome: m.nome,
    pastaId: m.pastaId,
    exclusivo: m.exclusivo,
    liberado: m.liberado,
    variaveisDetectadas: m.variaveisDetectadas,
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-body-sm text-ink-muted">
          <Link href={rotasCivel.contratos(base)} className="text-salvia-600 hover:underline dark:text-salvia-300">
            Contratos
          </Link>{" "}
          / {p.nome}
        </p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-h1 text-ink">{contrato.objeto}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-body-sm text-ink-muted">
              {p.nome}
              <span className={`px-2 py-0.5 text-caption font-semibold ${CLASSES_SITUACAO[contrato.situacao]}`}>
                {ROTULOS_SITUACAO[contrato.situacao]}
              </span>
              <span className="bg-areia-100 px-2 py-0.5 text-caption font-semibold text-areia-700 dark:bg-areia-900 dark:text-areia-200">
                {ROTULOS_TIPO_PARTE[p.tipo]}
              </span>
            </p>
          </div>
          <Link
            href={rotasCivel.editarContrato(base, contrato.id)}
            className="border border-border bg-surface px-4 py-2 text-body-sm font-semibold text-ink transition-colors hover:border-pedra-300"
          >
            Editar condições
          </Link>
        </div>
      </div>

      {contrato.situacao === "RASCUNHO" && (
        <p className="border border-border bg-surface-alt px-4 py-3 text-body-sm text-ink">
          <strong className="font-semibold">Rascunho.</strong> Baixe a minuta, colha as assinaturas e marque como assinado
          {gestao ? " para os lembretes passarem a valer." : "."}
        </p>
      )}
      {aviso && diasAviso !== null && diasAviso >= 0 && diasAviso <= 30 && (
        <p className="border border-amber-200 bg-amber-50 px-4 py-3 text-body-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <strong className="font-semibold">
            {diasAviso === 0 ? "Hoje é o último dia" : `Faltam ${diasAviso} dia(s)`} para avisar a não renovação.
          </strong>{" "}
          O contrato renova sozinho em {formatarDataCurta(ciclo!.fim)} se ninguém avisar até {formatarDataCurta(aviso.data)}
          {contrato.avisoPrevioDias ? ` (aviso prévio de ${contrato.avisoPrevioDias} dias)` : ""}.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          {gestao && ciclo && (
            <Card>
              <CardHeader>
                <CardTitle>Vigência</CardTitle>
                <CardDescription>
                  {contrato.renovacaoAutomatica ? "Renova sozinho por igual período" : "Termina na data"}
                  {ciclo.renovacoes > 0 && ` · já renovou ${ciclo.renovacoes} vez(es)`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <LinhaDoTempo inicio={ciclo.inicio} fim={ciclo.fim} hoje={hoje} prazos={prazos} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Condições</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <Dado rotulo="Objeto" valor={contrato.objeto} largo />
                {cnpjDoContrato && <Dado rotulo="CNPJ da empresa" valor={`${cnpjDoContrato.apelido} · ${cnpjDoContrato.cnpj}`} largo />}
                <Dado
                  rotulo="Valor"
                  valor={
                    contrato.valor !== null
                      ? `${formatarMoeda(contrato.valor)}${contrato.periodicidade ? ` · ${ROTULOS_PERIODICIDADE[contrato.periodicidade].toLowerCase()}` : ""}`
                      : ""
                  }
                />
                <Dado rotulo="Pagamento" valor={contrato.formaPagamento} />
                <Dado
                  rotulo="Vigência"
                  valor={
                    contrato.inicioVigencia
                      ? `${formatarDataCurta(contrato.inicioVigencia)} a ${contrato.fimVigencia ? formatarDataCurta(contrato.fimVigencia) : "prazo indeterminado"}`
                      : ""
                  }
                />
                <Dado
                  rotulo="Renovação"
                  valor={
                    contrato.renovacaoAutomatica
                      ? `Automática · aviso prévio de ${contrato.avisoPrevioDias ?? 0} dias`
                      : contrato.fimVigencia
                        ? "Não renova sozinho"
                        : ""
                  }
                />
                <Dado rotulo="Reajuste anual" valor={contrato.indiceReajuste} />
                <Dado rotulo="Multa por rescisão" valor={contrato.multaRescisao} />
                <Dado rotulo="Responsável na empresa" valor={contrato.responsavel} />
                <Dado rotulo="Assinado em" valor={contrato.assinadoEm ? formatarDataCurta(contrato.assinadoEm) : ""} />
                {contrato.encerradoEm && (
                  <Dado
                    rotulo={contrato.situacao === "RESCINDIDO" ? "Rescindido em" : "Encerrado em"}
                    valor={formatarDataCurta(contrato.encerradoEm)}
                  />
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Documentos</CardTitle>
              <CardDescription>Minutas geradas a partir dos modelos da assessoria. A via assinada fica com a empresa.</CardDescription>
            </CardHeader>
            <CardContent>
              <DocumentosContrato
                contratoId={contrato.id}
                podeGerar={funcionalidades.geracaoCivel && modelos.length > 0}
                modelos={minutasModelos}
                minutas={contrato.documentos.map((d) => ({ id: d.id, nome: d.nome, geradoEm: formatarDataCurta(d.geradoEm) }))}
              />
            </CardContent>
          </Card>

          <AcoesContrato contratoId={contrato.id} situacao={contrato.situacao} hrefDepoisDeExcluir={rotasCivel.contratos(base)} />
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle>Parte</CardTitle>
                <Link href={rotasCivel.parte(base, p.id)} className="text-body-sm font-semibold text-salvia-600 hover:underline dark:text-salvia-300">
                  Abrir
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3">
                <Dado rotulo={p.pessoa === "JURIDICA" ? "Razão social" : "Nome"} valor={p.nome} />
                <Dado rotulo={p.pessoa === "JURIDICA" ? "CNPJ" : "CPF"} valor={documentoParte} />
                {p.representanteNome && (
                  <Dado rotulo="Representante" valor={`${p.representanteNome}${p.representanteCargo ? `, ${p.representanteCargo}` : ""}`} />
                )}
                {(p.email || p.telefone) && <Dado rotulo="Contato" valor={[p.email, p.telefone].filter(Boolean).join(" · ")} />}
              </dl>
            </CardContent>
          </Card>

          {gestao && (
            <Card>
              <CardHeader>
                <CardTitle>Prazos</CardTitle>
                {contrato.situacao !== "VIGENTE" && (
                  <CardDescription>Só contrato vigente tem lembrete.</CardDescription>
                )}
              </CardHeader>
              {prazos.length > 0 && (
                <CardContent>
                  <ul className="divide-y divide-border">
                    {prazos.map((pr) => {
                      const dias = diasAte(pr.data, hoje);
                      return (
                        <li key={pr.chave} className="flex items-start gap-3 py-2.5">
                          <span
                            className={[
                              "w-14 shrink-0 text-center text-caption font-semibold tabular-nums",
                              dias <= 7 ? "text-red-700 dark:text-red-300" : "text-ink",
                            ].join(" ")}
                          >
                            {descricaoPrazo(dias)}
                          </span>
                          <span className="text-body-sm">
                            <span className="block font-semibold text-ink">{ROTULOS_PRAZO[pr.tipo]}</span>
                            <span className="block text-caption text-ink-muted">{formatarDataCurta(pr.data)}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              )}
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Atividades</CardTitle>
            </CardHeader>
            <CardContent>
              {atividades.length === 0 ? (
                <p className="text-body-sm text-ink-muted">Nada ainda.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {atividades.map((a) => (
                    <li key={a.id} className="py-2.5 text-body-sm text-ink">
                      {a.descricao}
                      <span className="block text-caption text-ink-muted">
                        {a.usuario?.nome || a.usuario?.emailOuLogin || "Sistema"} ·{" "}
                        {a.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
