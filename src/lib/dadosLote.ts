import type { Empresa, Funcionario } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { listarDocumentosEmpresa, listarPastas } from "@/lib/documentosEmpresa";
import type { PastaResumo } from "@/lib/pastas";
import { VARIAVEIS_DISPONIVEIS } from "@/lib/variaveis-disponiveis";
import { mapearVariaveisEmpresa } from "@/lib/mapearVariaveis";
import { dadosDaEmpresaEmFalta } from "@/lib/modeloParaPreencher";

function vazio(valor: unknown): boolean {
  return valor === null || valor === undefined || (typeof valor === "string" && valor.trim() === "");
}

/** Chaves do catálogo que dependem de um campo de `modelo` e que estão vazias neste registro. */
function chavesVazias(modelo: "Empresa" | "Funcionario", registro: Empresa | Funcionario): string[] {
  const r = registro as unknown as Record<string, unknown>;
  const faltando: string[] = [];
  for (const v of VARIAVEIS_DISPONIVEIS) {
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
}

export interface DocumentoLote {
  id: string;
  nome: string;
  pastaId: string | null;
  variaveisDetectadas: string[];
  /** Rótulos dos dados que o modelo pede da empresa e que estão vazios. */
  faltaNaEmpresa: string[];
}

export interface DadosLote {
  /** Já formatados, para a prévia do "Para preencher". */
  empresa: { razaoSocial: string; cnpj: string };
  documentos: DocumentoLote[];
  pastas: PastaResumo[];
  funcionarios: FuncionarioLote[];
  /** Chaves do catálogo cujo dado está vazio no cadastro da empresa. */
  empresaFaltando: string[];
}

/** Tudo que a tela de geração em lote precisa de uma empresa, já checado no servidor. */
export async function carregarDadosLote(empresaId: string): Promise<DadosLote | null> {
  const [empresa, documentos, funcionarios, pastas] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: empresaId } }),
    listarDocumentosEmpresa(empresaId),
    prisma.funcionario.findMany({ where: { empresaId, dataDesligamento: null }, orderBy: { nomeCompleto: "asc" } }),
    listarPastas(),
  ]);
  if (!empresa) return null;

  const valores = mapearVariaveisEmpresa(empresa);

  return {
    empresa: { razaoSocial: empresa.razaoSocial, cnpj: String(valores.empresa_cnpj ?? empresa.cnpj) },
    documentos: documentos
      .map((d) => ({
        id: d.id,
        nome: d.nome,
        pastaId: d.pastaId,
        variaveisDetectadas: d.variaveisDetectadas,
        faltaNaEmpresa: dadosDaEmpresaEmFalta(d.variaveisDetectadas, empresa),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    pastas,
    funcionarios: funcionarios.map((f) => ({
      id: f.id,
      nomeCompleto: f.nomeCompleto,
      cargo: f.cargo,
      departamento: f.departamento,
      faltando: chavesVazias("Funcionario", f),
    })),
    empresaFaltando: chavesVazias("Empresa", empresa),
  };
}
