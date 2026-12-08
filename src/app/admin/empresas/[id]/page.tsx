import { auth } from "@/auth";
import { ehAdminPrincipal } from "@/lib/adminPrincipal";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { DocumentosEmpresa } from "@/components/documentos/DocumentosEmpresa";
import { listarDocumentosEmpresa, listarPastas } from "@/lib/documentosEmpresa";
import { dadosDaEmpresaEmFalta } from "@/lib/modeloParaPreencher";
import EmpresaDadosForm from "@/components/EmpresaDadosForm";
import { ExcluirEmpresaCard } from "@/components/ExcluirEmpresaCard";
import { PrazosEmpresaCard } from "@/components/prazos/PrazosEmpresaCard";
import { dataIso } from "@/lib/prazos";
import { camposFaltando } from "@/lib/cadastroFuncionario";
import { PilulasEmpresa } from "@/components/pilulas/PilulasEmpresa";
import { destinatariosPilulas } from "@/lib/pilulas";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { BadgeStatus } from "@/components/ui/BadgeStatus";
import { FuncionalidadesEmpresa } from "@/components/FuncionalidadesEmpresa";
import { BotoesNovoContrato, ListaContratosEmpresa, ListaPartesEmpresa } from "@/components/contratos/paginas";
import { funcionalidadesDe, temCivel, type Funcionalidades } from "@/lib/funcionalidades";
import { TipoAtendimentoCard } from "@/components/TipoAtendimentoCard";
import { ATENDIMENTO } from "@/lib/tipoAtendimento";
import { UnidadesEmpresaCard } from "@/components/UnidadesEmpresaCard";
import { empresaDaUnidade } from "@/lib/unidades";
import { formatarCnpj } from "@/lib/formatadores";

function formatarData(data: Date | null): string {
  if (!data) return "-";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(data);
}

function formatarMoeda(valor: number | null): string {
  if (valor === null || valor === undefined) return "-";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
}

function extrairSocios(json: unknown): { nome: string; qualificacao: string }[] {
  if (!Array.isArray(json)) return [];

  return json
    .map((item) => {
      const s = (item ?? {}) as Record<string, unknown>;
      const nome = (s.nome_socio ?? s.nome ?? "") as string;
      const qualificacao = (s.qualificacao_socio ?? s.qualificacao ?? s.qual ?? "") as string;
      return { nome: nome || "-", qualificacao: qualificacao || "-" };
    })
    .filter((s) => s.nome !== "-" || s.qualificacao !== "-");
}

function Campo({ label, valor }: { label: string; valor: string }) {
  return (
    <p className="text-body-sm">
      <span className="text-ink-muted">{label}: </span>
      <span className="text-ink">{valor}</span>
    </p>
  );
}

const ABAS: { id: string; rotulo: string; mostrar: (f: Funcionalidades) => boolean }[] = [
  { id: "funcionarios", rotulo: "Funcionários", mostrar: (f) => f.trabalhista },
  { id: "contratos", rotulo: "Contratos", mostrar: temCivel },
  { id: "documentos", rotulo: "Documentos", mostrar: () => true },
  { id: "pilulas", rotulo: "Pílulas", mostrar: (f) => f.pilulas },
  { id: "funcionalidades", rotulo: "Funcionalidades", mostrar: () => true },
  { id: "dados", rotulo: "Dados da empresa", mostrar: () => true },
];

export default async function EmpresaDetalhePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const { aba: abaParam, natureza: naturezaParam } = await searchParams;
  const natureza = naturezaParam === "CIVEL" ? "CIVEL" : "TRABALHISTA";

  const [empresa, documentos, biblioteca, funcionarios, documentosGerados, pastas, unidades] = await Promise.all([
    prisma.empresa.findUnique({
      where: { id },
      include: {
        _count: { select: { funcionarios: true, usuarios: true } },
        usuarios: { where: { papel: "EMPRESA" }, select: { emailOuLogin: true } },
      },
    }),
    listarDocumentosEmpresa(id, natureza),
    prisma.templateDocumento.findMany({
      where: { ativo: true, empresaId: null, natureza },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, pastaId: true },
    }),
    prisma.funcionario.findMany({
      where: { empresaId: id },
      orderBy: { nomeCompleto: "asc" },
    }),
    prisma.documentoGerado.count({ where: { funcionario: { empresaId: id } } }),
    listarPastas(natureza),
    prisma.unidadeEmpresa.findMany({
      where: { empresaId: id },
      orderBy: { apelido: "asc" },
      include: { _count: { select: { funcionarios: true } } },
    }),
  ]);

  if (!empresa) notFound();
  const session = await auth();
  const podeExcluir = !!session && (await ehAdminPrincipal(session.user.id));
  const funcionalidades = funcionalidadesDe(empresa);
  const soModelos = empresa.tipoAtendimento === "MODELOS";
  const abas = ABAS.filter((a) => a.mostrar(funcionalidades) && !(soModelos && a.id === "funcionalidades"));
  const abaPadrao = soModelos
    ? "documentos"
    : funcionalidades.trabalhista
      ? "funcionarios"
      : temCivel(funcionalidades)
        ? "contratos"
        : "funcionalidades";
  const aba = abas.find((a) => a.id === abaParam)?.id ?? abaPadrao;
  const base = `/admin/empresas/${empresa.id}`;

  const exclusivos = documentos.filter((d) => d.exclusivo).length;
  const totalDocumentosDetalhe = `${documentos.length - exclusivos} da biblioteca + ${exclusivos} só desta empresa`;

  return (
    <div className={aba === "contratos" ? "max-w-6xl space-y-6" : "max-w-3xl space-y-6"}>
      <div>
        <h1 className="text-h1 text-ink">{empresa.nomeFantasia || empresa.razaoSocial}</h1>
        <p className="mt-1 text-body-sm text-ink-muted">
          {empresa.razaoSocial} · {ATENDIMENTO[empresa.tipoAtendimento].rotulo}
          {!soModelos && ` · ${empresa._count.funcionarios} funcionário(s)`} · {documentos.length} documento(s)
        </p>
      </div>

      <nav aria-label="Seções da empresa" className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-border">
        {abas.map((a) => (
          <Link
            key={a.id}
            href={`/admin/empresas/${empresa.id}?aba=${a.id}`}
            scroll={false}
            aria-current={aba === a.id ? "page" : undefined}
            className={[
              "-mb-px shrink-0 border-b-2 pb-2 text-body-sm font-medium transition-colors",
              aba === a.id ? "border-salvia-600 text-ink dark:border-salvia-300" : "border-transparent text-ink-muted hover:text-ink",
            ].join(" ")}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>

      {aba === "dados" && (
        <div className="space-y-6">
          <TipoAtendimentoCard
            empresaId={empresa.id}
            atual={empresa.tipoAtendimento}
            logins={empresa.usuarios.map((u) => u.emailOuLogin)}
          />

          <EmpresaDadosForm
            empresaId={empresa.id}
            cnpj={empresa.cnpj}
            dataAberturaFormatada={formatarData(empresa.dataAbertura)}
            situacaoCadastral={empresa.situacaoCadastral || ""}
            naturezaJuridica={empresa.naturezaJuridica || ""}
            funcionariosCount={empresa._count.funcionarios}
            totalDocumentos={documentos.length}
            totalDocumentosDetalhe={totalDocumentosDetalhe}
            dadosIniciais={{
              razaoSocial: empresa.razaoSocial || "",
              nomeFantasia: empresa.nomeFantasia || "",
              logradouro: empresa.logradouro || "",
              numero: empresa.numero || "",
              complemento: empresa.complemento || "",
              bairro: empresa.bairro || "",
              cidade: empresa.cidade || "",
              uf: empresa.uf || "",
              cep: empresa.cep || "",
              telefone: empresa.telefone || "",
              emailCorporativo: empresa.emailCorporativo || "",
              planoContratado: empresa.planoContratado || "MENSAL",
              statusPagamento: empresa.statusPagamento,
              responsavelNome: empresa.responsavelNome || "",
              responsavelCargo: empresa.responsavelCargo || "",
              responsavelTelefone: empresa.responsavelTelefone || "",
              responsavelEmail: empresa.responsavelEmail || "",
              representanteLegalNome: empresa.representanteLegalNome || "",
              representanteLegalCargo: empresa.representanteLegalCargo || "",
              representanteLegalCpf: empresa.representanteLegalCpf || "",
            }}
          />

          <UnidadesEmpresaCard
            empresaId={empresa.id}
            unidades={unidades.map((u) => ({
              id: u.id,
              apelido: u.apelido,
              cnpj: u.cnpj,
              razaoSocial: u.razaoSocial,
              nomeFantasia: u.nomeFantasia ?? "",
              cep: u.cep ?? "",
              logradouro: u.logradouro ?? "",
              numero: u.numero ?? "",
              complemento: u.complemento ?? "",
              bairro: u.bairro ?? "",
              cidade: u.cidade ?? "",
              uf: u.uf ?? "",
              representanteLegalNome: u.representanteLegalNome ?? "",
              representanteLegalCargo: u.representanteLegalCargo ?? "",
              representanteLegalCpf: u.representanteLegalCpf ?? "",
              funcionarios: u._count.funcionarios,
            }))}
          />

          <Card>
            <CardHeader>
              <CardTitle>Dados fiscais/econômicos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <Campo label="Capital social" valor={formatarMoeda(empresa.capitalSocial)} />
                <Campo label="Porte da empresa" valor={empresa.porteEmpresa || "-"} />
                <Campo label="CNAE principal" valor={empresa.cnaePrincipal || "-"} />
              </div>
              <div className="mt-3 text-body-sm">
                <span className="text-ink-muted">CNAEs secundários:</span>
                {empresa.cnaesSecundarios.length > 0 ? (
                  <ul className="mt-1 list-inside list-disc text-ink">
                    {empresa.cnaesSecundarios.map((cnae, i) => (
                      <li key={i}>{cnae}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-ink"> -</span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quadro societário</CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                const socios = extrairSocios(empresa.quadroSocietario);
                if (socios.length === 0) return <p className="text-body-sm text-ink">-</p>;

                return (
                  <table className="w-full text-left text-body-sm">
                    <thead>
                      <tr className="border-b border-border text-ink-muted">
                        <th className="pb-2 pr-4 font-medium">Sócio</th>
                        <th className="pb-2 font-medium">Qualificação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {socios.map((s, i) => (
                        <tr key={i} className="border-b border-border text-ink last:border-0">
                          <td className="py-2 pr-4">{s.nome}</td>
                          <td className="py-2">{s.qualificacao}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })()}
            </CardContent>
          </Card>

          <PrazosEmpresaCard
            empresaId={empresa.id}
            iniciais={{
              experienciaDias1: empresa.experienciaDias1,
              experienciaDias2: empresa.experienciaDias2,
              bancoHorasInicio: empresa.bancoHorasInicio ? dataIso(empresa.bancoHorasInicio) : "",
              bancoHorasFim: empresa.bancoHorasFim ? dataIso(empresa.bancoHorasFim) : "",
            }}
          />

          {podeExcluir && (
            <ExcluirEmpresaCard
              empresaId={empresa.id}
              razaoSocial={empresa.razaoSocial}
              funcionarios={empresa._count.funcionarios}
              documentosGerados={documentosGerados}
              logins={empresa._count.usuarios}
            />
          )}
        </div>
      )}

      {aba === "funcionarios" && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle>Funcionários</CardTitle>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-4 gap-y-1">
                <Link
                  href={`/admin/criar-documento?empresa=${empresa.id}`}
                  className="text-body-sm font-medium text-salvia-600 hover:text-salvia-700 dark:text-salvia-300 dark:hover:text-salvia-200 hover:underline"
                >
                  Gerar documentos
                </Link>
                <Link
                  href={`/admin/empresas/${empresa.id}/funcionarios/importar`}
                  className="text-body-sm font-medium text-salvia-600 hover:text-salvia-700 dark:text-salvia-300 dark:hover:text-salvia-200 hover:underline"
                >
                  Importar planilha
                </Link>
                <Link
                  href={`/admin/empresas/${empresa.id}/funcionarios/novo`}
                  className="shrink-0 text-body-sm font-medium text-salvia-600 hover:text-salvia-700 dark:text-salvia-300 dark:hover:text-salvia-200 hover:underline"
                >
                  + Novo funcionário
                </Link>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {funcionarios.length === 0 ? (
                <p className="text-body-sm text-ink-muted">Nenhum funcionário cadastrado ainda.</p>
              ) : (
                <div className="divide-y divide-border">
                  {funcionarios.map((f) => (
                    <Link
                      key={f.id}
                      href={`/admin/empresas/${empresa.id}/funcionarios/${f.id}`}
                      className="flex items-center justify-between gap-4 py-3 text-body-sm transition-colors hover:bg-surface-alt"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink">
                          {f.nomeCompleto}
                          {f.dataDesligamento ? (
                            <span className="ml-2 text-caption font-normal text-ink-muted">Desligado</span>
                          ) : f.afastadoDesde ? (
                            <span className="ml-2 text-caption font-normal text-areia-700 dark:text-areia-300">Afastado</span>
                          ) : (
                            camposFaltando(f).length > 0 && (
                              <span className="ml-2 text-caption font-normal text-amber-700 dark:text-amber-300">Cadastro incompleto</span>
                            )
                          )}
                        </p>
                        <p className="text-caption text-ink-muted">{f.cargo || "-"}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <BadgeStatus status={f.statusDocumentacao} />
                        <span className="text-salvia-600 dark:text-salvia-300">Ver documentos →</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
      )}

      {aba === "pilulas" && <AbaPilulas empresaId={empresa.id} />}

      {aba === "funcionalidades" && <FuncionalidadesEmpresa empresaId={empresa.id} iniciais={funcionalidades} />}

      {aba === "contratos" && (
        <div className="space-y-8">
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h3 text-ink">Contratos</h2>
              <div className="flex flex-wrap gap-3">
                <BotoesNovoContrato empresaId={empresa.id} base={base} />
              </div>
            </div>
            <ListaContratosEmpresa empresaId={empresa.id} base={base} />
          </section>
          <section id="partes" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h3 text-ink">Clientes e prestadores</h2>
              <Link
                href={`${base}/partes/nova`}
                className="text-body-sm font-medium text-salvia-600 hover:text-salvia-700 hover:underline dark:text-salvia-300"
              >
                + Cadastrar parte
              </Link>
            </div>
            <ListaPartesEmpresa empresaId={empresa.id} base={base} />
          </section>
        </div>
      )}

      {aba === "documentos" && (
        <div className="space-y-4">
          <nav aria-label="Lado dos documentos" className="flex gap-2">
            {(["TRABALHISTA", "CIVEL"] as const).map((n) => (
              <Link
                key={n}
                href={`${base}?aba=documentos&natureza=${n}`}
                scroll={false}
                aria-current={natureza === n ? "page" : undefined}
                className={[
                  "border px-3 py-1 text-body-sm transition-colors",
                  natureza === n ? "border-primary bg-primary text-white" : "border-border text-ink hover:border-pedra-300",
                ].join(" ")}
              >
                {n === "CIVEL" ? "Cível" : "Trabalhista"}
              </Link>
            ))}
          </nav>
          <DocumentosEmpresa
            key={natureza}
            empresaId={empresa.id}
            natureza={natureza}
            documentos={documentos}
            cnpjs={[
              { id: "", apelido: "Principal", dados: empresa },
              ...unidades.map((u) => ({ id: u.id, apelido: u.apelido, dados: empresaDaUnidade(empresa, u) })),
            ].map((c) => ({
              id: c.id,
              apelido: c.apelido,
              cnpj: formatarCnpj(c.dados.cnpj),
              emFalta: Object.fromEntries(documentos.map((d) => [d.id, dadosDaEmpresaEmFalta(d.variaveisDetectadas, c.dados)])),
            }))}
            biblioteca={biblioteca}
            pastas={pastas}
          />
        </div>
      )}
    </div>
  );
}

/** Aba Pílulas: só carrega os dados quando aberta. */
async function AbaPilulas({ empresaId }: { empresaId: string }) {
  const [config, pilulas, envios, recebem, ativos] = await Promise.all([
    prisma.configPilulas.findUnique({ where: { empresaId } }),
    prisma.pilulaRegulamento.findMany({ where: { empresaId }, orderBy: { createdAt: "asc" } }),
    prisma.envioPilula.findMany({ where: { empresaId }, orderBy: { enviadoEm: "desc" }, take: 15 }),
    destinatariosPilulas(empresaId),
    prisma.funcionario.count({ where: { empresaId, tipoContrato: "CLT", dataDesligamento: null, pilulasDesativadas: false } }),
  ]);
  const formatarDia = (iso: string) => iso.split("-").reverse().join("/");

  return (
    <PilulasEmpresa
      empresaId={empresaId}
      config={{
        ativo: config?.ativo ?? false,
        frequencia: config?.frequencia ?? "SEMANAL",
        diaSemana: config?.diaSemana ?? 1,
        hora: config?.hora ?? 8,
      }}
      pilulas={pilulas.map((p) => ({ id: p.id, texto: p.texto, ativa: p.ativa, usadaNoCiclo: p.usadaNoCiclo }))}
      envios={envios.map((e) => ({ id: e.id, dia: formatarDia(e.dia), texto: e.texto, destinatarios: e.destinatarios, falhas: e.falhas }))}
      recebem={recebem.length}
      semEmail={Math.max(0, ativos - recebem.length)}
      dominioConfigurado={!!process.env.EMAIL_REMETENTE}
    />
  );
}
