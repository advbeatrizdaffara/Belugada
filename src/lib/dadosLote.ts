import type { Empresa, Funcionario } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { listarDocumentosEmpresa, listarPastas } from "@/lib/documentosEmpresa";
import type { PastaResumo } from "@/lib/pastas";
import { VARIAVEIS_DISPONIVEIS } from "@/lib/variaveis-disponiveis";
import { mapearVariaveisEmpresa } from "@/lib/mapearVariaveis";
import { dadosDaEmpresaEmFalta } from "@/lib/modeloParaPreencher";
import { formatarCnpj } from "@/lib/formatadores";
import { empresaDaUnidade } from "@/lib/unidades";
import { listarUnidades } from "@/lib/unidadesServidor";
import { CHAVE_HORARIO, jornadaVigente, type Jornada } from "@/lib/horario";

function vazio(valor: unknown): boolean {
  return valor === null || valor === undefined || (typeof valor === "string" && valor.trim() === "");
}

/** Chaves do catálogo que dependem de um campo de `modelo` e que estão vazias neste registro. */
function chavesVazias(modelo: "Empresa" | "Funcionario", registro: Empresa | Funcionario): string[] {
  const r = registro as unknown as Record<string, unknown>;
  const faltando: string[] = [];
  for (const v of VARIAVEIS_DISPONIVEIS) {
    // local de trabalho em branco vale o endereço do CNPJ: não é dado faltando
    if (v.key.startsWith("local_trabalho")) continue;
    if (v.key === CHAVE_HORARIO) {
      if (modelo === "Funcionario" && !jornadaVigente((registro as Funcionario).horarios)) faltando.push(v.key);
      continue;
    }
    if (v.origem === "derivada") {
      // endereço completo: sem logradouro não há o que montar
      const dono = v.key.startsWith("empresa_") ? "Empresa" : "Funcionario";
      if (dono === modelo && vazio(r.logradouro)) faltando.push(v.key);
      continue;
    }
    // "Empresa.cidade (default)" → modelo Empresa, campo cidade
    const [, m, campo] = (v.origem ?? "").match(/^(\w+)\.(\w+)/) ?? [];
    if (m === modelo && campo && vazio(r[campo])) faltando.push(v.key);
  }
  return faltando;
}

export interface FuncionarioLote {
  id: string;
  nomeCompleto: string;
  cargo: string | null;
  departamento: string | null;
  /** Chaves do catálogo cujo dado está vazio no cadastro deste funcionário. */
  faltando: string[];
  /** Horário que sai no documento; null = sem horário cadastrado. */
  jornada: Jornada | null;
}

export interface DocumentoLote {
  id: string;
  nome: string;
  pastaId: string | null;
  /** false = da biblioteca, não liberado para a empresa. */
  liberado: boolean;
  variaveisDetectadas: string[];
}

/** Um CNPJ da empresa, como o "Para preencher" precisa dele. */
export interface CnpjLote {
  /** "" = principal */
  id: string;
  apelido: string;
  razaoSocial: string;
  /** Já formatado */
  cnpj: string;
  /** Por documento: rótulos dos dados que ele pede e que estão vazios neste CNPJ. */
  faltaPorDocumento: Record<string, string[]>;
}

export interface DadosLote {
  /** O principal vem primeiro; há mais de um só em empresa com filiais ou outro CNPJ. */
  cnpjs: CnpjLote[];
  documentos: DocumentoLote[];
  pastas: PastaResumo[];
  funcionarios: FuncionarioLote[];
  /** Chaves do catálogo cujo dado está vazio no cadastro da empresa. */
  empresaFaltando: string[];
}

/** Tudo que a tela de geração em lote precisa de uma empresa, já checado no servidor. */
export async function carregarDadosLote(
  empresaId: string,
  /** comBiblioteca: só para ADMIN (ver listarDocumentosEmpresa). */
  opcoes: { comBiblioteca?: boolean } = {}
): Promise<DadosLote | null> {
  const [empresa, documentos, funcionarios, pastas, unidades] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: empresaId } }),
    listarDocumentosEmpresa(empresaId, "TRABALHISTA", opcoes),
    prisma.funcionario.findMany({ where: { empresaId, dataDesligamento: null }, orderBy: { nomeCompleto: "asc" } }),
    listarPastas(),
    listarUnidades(empresaId),
  ]);
  if (!empresa) return null;

  const todos = [
    { id: "", apelido: "Principal", dados: empresa },
    ...unidades.map((u) => ({ id: u.id, apelido: u.apelido, dados: empresaDaUnidade(empresa, u) })),
  ];
  // só os CNPJs em que há gente ativa contam para o aviso de dados faltando
  const emUso = new Set(funcionarios.map((f) => f.unidadeId ?? ""));

  return {
    cnpjs: todos.map((c) => ({
      id: c.id,
      apelido: c.apelido,
      razaoSocial: c.dados.razaoSocial,
      cnpj: String(mapearVariaveisEmpresa(c.dados).empresa_cnpj || formatarCnpj(c.dados.cnpj)),
      faltaPorDocumento: Object.fromEntries(documentos.map((d) => [d.id, dadosDaEmpresaEmFalta(d.variaveisDetectadas, c.dados)])),
    })),
    documentos: documentos
      .map((d) => ({
        id: d.id,
        nome: d.nome,
        pastaId: d.pastaId,
        liberado: d.liberado,
        variaveisDetectadas: d.variaveisDetectadas,
      })),
    pastas,
    funcionarios: funcionarios.map((f) => ({
      id: f.id,
      nomeCompleto: f.nomeCompleto,
      cargo: f.cargo,
      departamento: f.departamento,
      faltando: chavesVazias("Funcionario", f),
      jornada: jornadaVigente(f.horarios),
    })),
    empresaFaltando: [...new Set(todos.filter((c) => emUso.has(c.id)).flatMap((c) => chavesVazias("Empresa", c.dados)))],
  };
}
