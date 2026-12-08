import { auth } from "@/auth";
import { bloqueioNaApi } from "@/lib/funcionalidadesServidor";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { erroLocalTrabalho, funcionarioSchema, lotacaoParaBanco, type FuncionarioInput } from "@/lib/schemas/funcionario";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { notificarPorEmail } from "@/lib/notificarPorEmail";
import { camposFaltando } from "@/lib/cadastroFuncionario";
import { COLUNAS_PLANILHA } from "@/lib/planilhaFuncionarios";

const MAX_LINHAS = 500;

interface LinhaEntrada {
  linha: number;
  dados: Record<string, unknown>;
}

interface ResultadoLinha {
  linha: number;
  nome: string;
  cpf: string;
  ok: boolean;
  erros: string[];
  /** Campos essenciais vazios: a pessoa entra assim mesmo e completa depois. */
  faltando: string[];
}

function paraPrisma(empresaId: string, d: FuncionarioInput) {
  const texto = (v: string) => (v.trim() === "" ? null : v.trim());
  return {
    empresaId,
    nomeCompleto: d.nomeCompleto,
    cpf: d.cpf,
    rg: texto(d.rg),
    dataNascimento: d.dataNascimento ? new Date(d.dataNascimento) : null,
    estadoCivil: texto(d.estadoCivil),
    nacionalidade: texto(d.nacionalidade),
    logradouro: texto(d.logradouro),
    numero: texto(d.numero),
    complemento: texto(d.complemento),
    bairro: texto(d.bairro),
    cidade: texto(d.cidade),
    uf: texto(d.uf)?.toUpperCase() ?? null,
    cep: texto(d.cep),
    telefone: texto(d.telefone),
    email: texto(d.email),
    cargo: texto(d.cargo),
    departamento: texto(d.departamento),
    ctpsNumero: texto(d.ctpsNumero),
    ctpsSerie: texto(d.ctpsSerie),
    pisNis: texto(d.pisNis),
    matriculaInterna: texto(d.matriculaInterna),
    dataAdmissao: d.dataAdmissao ? new Date(d.dataAdmissao) : null,
    tipoContrato: d.tipoContrato || "CLT",
    salarioBase: d.salarioBase ? parseFloat(d.salarioBase) : null,
    statusDocumentacao: "PENDENTE" as const,
    ...lotacaoParaBanco(d),
  };
}

/**
 * Importa funcionários de uma planilha (já lida no navegador). `importar:
 * false` só confere e devolve a situação de cada linha — é a prévia. Com
 * `importar: true`, cria as linhas sem erro; as com erro ficam de fora.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id: empresaId } = await params;
  if (!session || !podeAgirPelaEmpresa(session, empresaId)) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const bloqueio = await bloqueioNaApi(empresaId, (f) => f.trabalhista);
  if (bloqueio) return bloqueio;

  const corpo = await req.json().catch(() => ({}));
  const linhas: LinhaEntrada[] = Array.isArray(corpo.linhas) ? corpo.linhas : [];
  if (linhas.length === 0) {
    return Response.json({ error: "A planilha não tem nenhuma linha preenchida." }, { status: 400 });
  }
  if (linhas.length > MAX_LINHAS) {
    return Response.json({ error: `Envie até ${MAX_LINHAS} funcionários por planilha.` }, { status: 400 });
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
    select: { cnpj: true, unidades: { select: { id: true, cnpj: true } } },
  });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });
  // coluna "CNPJ de contratação": "" = principal
  const unidadePorCnpj = new Map([[empresa.cnpj, ""], ...empresa.unidades.map((u) => [u.cnpj, u.id] as const)]);

  // Coluna que não veio na planilha vira texto vazio (o schema do formulário
  // espera string em todo campo); só aceita os campos conhecidos, como texto.
  const paraEntrada = (dados: Record<string, unknown>) => {
    const entrada: Record<string, unknown> = { dependentes: [] };
    for (const c of COLUNAS_PLANILHA) entrada[c.campo] = dados[c.campo] == null ? "" : String(dados[c.campo]);
    if (!entrada.tipoContrato) entrada.tipoContrato = "CLT";
    return entrada;
  };

  const validadas = linhas.map((l) => ({
    linha: Number(l.linha) || 0,
    bruto: (l.dados ?? {}) as Record<string, unknown>,
    resultado: funcionarioSchema.safeParse(paraEntrada((l.dados ?? {}) as Record<string, unknown>)),
  }));

  // CPF já cadastrado (CPF é único no sistema todo)
  const cpfs = validadas.flatMap((v) => (v.resultado.success ? [v.resultado.data.cpf] : []));
  const existentes = await prisma.funcionario.findMany({
    where: { cpf: { in: cpfs } },
    select: { cpf: true, empresaId: true },
  });
  const empresaDoCpf = new Map(existentes.map((e) => [e.cpf, e.empresaId]));

  const vistos = new Map<string, number>();
  const resultados: ResultadoLinha[] = [];
  const paraCriar: FuncionarioInput[] = [];

  for (const v of validadas) {
    const nome = String(v.bruto.nomeCompleto ?? "").trim();
    const cpfBruto = String(v.bruto.cpf ?? "").trim();

    if (!v.resultado.success) {
      // uma mensagem por campo, sem repetir
      const erros = [...new Set(v.resultado.error.issues.map((i) => i.message))];
      resultados.push({ linha: v.linha, nome, cpf: cpfBruto, ok: false, erros, faltando: [] });
      continue;
    }

    const d = v.resultado.data;
    const erros: string[] = [];
    const repetidoNaLinha = vistos.get(d.cpf);
    if (repetidoNaLinha) erros.push(`CPF repetido na planilha (linha ${repetidoNaLinha}).`);
    else vistos.set(d.cpf, v.linha);

    const dono = empresaDoCpf.get(d.cpf);
    if (dono) {
      erros.push(dono === empresaId ? "Já cadastrado nesta empresa." : "CPF já cadastrado em outra empresa.");
    }

    const erroLocal = erroLocalTrabalho(d);
    if (erroLocal) erros.push(erroLocal);

    // a planilha traz o CNPJ; o banco guarda a unidade
    const cnpj = String(v.bruto.cnpjContratacao ?? "").replace(/\D/g, "");
    const unidadeId = cnpj ? unidadePorCnpj.get(cnpj) : "";
    if (unidadeId === undefined) erros.push("CNPJ de contratação não cadastrado nesta empresa.");
    d.unidadeId = unidadeId ?? "";

    const faltando = camposFaltando({ ...d, salarioBase: d.salarioBase || null });
    resultados.push({ linha: v.linha, nome: d.nomeCompleto, cpf: d.cpf, ok: erros.length === 0, erros, faltando });
    if (erros.length === 0) paraCriar.push(d);
  }

  if (!corpo.importar) {
    return Response.json({ resultados });
  }

  if (paraCriar.length === 0) {
    return Response.json({ error: "Nenhuma linha pronta para importar.", resultados }, { status: 400 });
  }

  let criados: { count: number };
  try {
    criados = await prisma.funcionario.createMany({
      data: paraCriar.map((d) => paraPrisma(empresaId, d)),
      skipDuplicates: true, // corrida rara: outro cadastro do mesmo CPF entre a prévia e agora
    });
  } catch (err) {
    // tudo ou nada: se falhar, nenhuma linha entra — e a tela mostra o motivo
    console.error("Erro ao importar funcionários:", err);
    return Response.json(
      {
        error: "O banco recusou a importação e nenhum funcionário foi salvo. Confira datas e valores da planilha e tente de novo.",
        resultados,
      },
      { status: 500 }
    );
  }

  const descricao = `${criados.count} funcionário(s) importado(s) por planilha.`;
  await registrarAtividade({
    tipo: "CRIACAO",
    descricao,
    entidade: "Empresa",
    entidadeId: empresaId,
    empresaId,
    usuarioId: session.user.id,
  });
  await notificarPorEmail({ tipo: "CRIACAO", descricao, empresaId });

  return Response.json({ resultados, criados: criados.count });
}
