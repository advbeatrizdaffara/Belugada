import { prisma } from "@/lib/prisma";
import { unidadeSchema } from "@/lib/schemas/unidade";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";

/** Cria ou atualiza um CNPJ adicional. Um CNPJ não pode se repetir em lugar nenhum do sistema. */
export async function salvarUnidade(empresaId: string, corpo: unknown, unidadeId?: string): Promise<Response> {
  const validado = unidadeSchema.safeParse(corpo);
  if (!validado.success) {
    return Response.json(
      { error: primeiraMensagemDeErro(validado.error), campos: mensagensPorCampo(validado.error) },
      { status: 400 }
    );
  }
  const d = validado.data;

  const [empresa, outraUnidade] = await Promise.all([
    prisma.empresa.findUnique({ where: { cnpj: d.cnpj }, select: { id: true, razaoSocial: true } }),
    prisma.unidadeEmpresa.findUnique({ where: { cnpj: d.cnpj }, select: { id: true, empresa: { select: { razaoSocial: true } } } }),
  ]);
  const emUso = empresa
    ? empresa.id === empresaId
      ? "Este já é o CNPJ principal da empresa."
      : `CNPJ já cadastrado na empresa ${empresa.razaoSocial}.`
    : outraUnidade && outraUnidade.id !== unidadeId
      ? `CNPJ já cadastrado em ${outraUnidade.empresa.razaoSocial}.`
      : null;
  if (emUso) return Response.json({ error: emUso, campos: { cnpj: emUso } }, { status: 409 });

  const n = (v: string) => v || null;
  const data = {
    apelido: d.apelido,
    cnpj: d.cnpj,
    razaoSocial: d.razaoSocial,
    nomeFantasia: n(d.nomeFantasia),
    cep: n(d.cep),
    logradouro: d.logradouro,
    numero: n(d.numero),
    complemento: n(d.complemento),
    bairro: n(d.bairro),
    cidade: d.cidade,
    uf: d.uf,
    representanteLegalNome: n(d.representanteLegalNome),
    representanteLegalCargo: n(d.representanteLegalCargo),
    representanteLegalCpf: n(d.representanteLegalCpf),
  };
  if (unidadeId) await prisma.unidadeEmpresa.update({ where: { id: unidadeId }, data });
  else await prisma.unidadeEmpresa.create({ data: { ...data, empresaId } });
  return Response.json({ ok: true });
}
