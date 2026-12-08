/**
 * CNPJs de uma empresa: o principal é o próprio cadastro (Empresa); filiais e
 * segundo CNPJ ficam em UnidadeEmpresa. Funcionário e contrato apontam para uma
 * unidade, ou null para o principal. Sem acesso ao banco: serve ao navegador.
 */
import type { Empresa, Funcionario, UnidadeEmpresa } from "@prisma/client";

/** O que as telas precisam para escolher um CNPJ. */
export interface OpcaoCnpj {
  /** "" = principal */
  id: string;
  apelido: string;
  /** Já formatado */
  cnpj: string;
}

/**
 * A empresa como ela sai no documento daquele CNPJ. Dados cadastrais e endereço
 * vêm da unidade; representante em branco na unidade vale o do principal.
 */
export function empresaDaUnidade(empresa: Empresa, unidade: UnidadeEmpresa | null | undefined): Empresa {
  if (!unidade) return empresa;
  const temRepresentante = !!unidade.representanteLegalNome;
  return {
    ...empresa,
    cnpj: unidade.cnpj,
    razaoSocial: unidade.razaoSocial,
    nomeFantasia: unidade.nomeFantasia,
    logradouro: unidade.logradouro,
    numero: unidade.numero,
    complemento: unidade.complemento,
    bairro: unidade.bairro,
    cidade: unidade.cidade,
    uf: unidade.uf,
    cep: unidade.cep,
    ...(temRepresentante
      ? {
          representanteLegalNome: unidade.representanteLegalNome,
          representanteLegalCargo: unidade.representanteLegalCargo,
          representanteLegalCpf: unidade.representanteLegalCpf,
        }
      : {}),
  };
}

/** Endereço onde a pessoa trabalha: o informado no cadastro dela ou o do CNPJ. */
export function localDeTrabalho(funcionario: Funcionario, empresaDoCnpj: Empresa) {
  if (funcionario.localTrabalhoCidade || funcionario.localTrabalhoLogradouro) {
    return {
      logradouro: funcionario.localTrabalhoLogradouro,
      numero: funcionario.localTrabalhoNumero,
      complemento: funcionario.localTrabalhoComplemento,
      bairro: funcionario.localTrabalhoBairro,
      cidade: funcionario.localTrabalhoCidade,
      uf: funcionario.localTrabalhoUf,
      cep: funcionario.localTrabalhoCep,
    };
  }
  const { logradouro, numero, complemento, bairro, cidade, uf, cep } = empresaDoCnpj;
  return { logradouro, numero, complemento, bairro, cidade, uf, cep };
}
