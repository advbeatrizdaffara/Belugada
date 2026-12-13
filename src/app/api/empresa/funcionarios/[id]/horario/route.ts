import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { diaCompleto, lerHistorico, textoJornada, type Jornada } from "@/lib/horario";

const MAX_HISTORICO = 50;

const hora = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/);
const jornadaSchema = z.object({
  inicio: z.iso.date(),
  repouso: z.enum(["dias", "escala", "nao"]),
  dias: z
    .array(
      z.object({
        trabalha: z.boolean(),
        modo: z.enum(["periodos", "intervalo"]),
        horas: z.tuple([hora, hora, hora, hora]),
        intervalo: z.number().int().min(0).max(600),
      })
    )
    .length(7),
});

/** Acrescenta um horário ao histórico do funcionário. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return Response.json({ error: "Não autorizado" }, { status: 403 });

  const { id } = await params;
  const funcionario = await prisma.funcionario.findUnique({
    where: { id },
    select: { empresaId: true, nomeCompleto: true, horarios: true },
  });
  if (!funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }

  const validacao = jornadaSchema.safeParse(await req.json().catch(() => null));
  if (!validacao.success) return Response.json({ error: "Horário inválido." }, { status: 400 });
  const { dias } = validacao.data;
  if (!dias.every(diaCompleto) || !textoJornada(validacao.data)) {
    return Response.json({ error: "Preencha entrada e saída dos dias trabalhados." }, { status: 400 });
  }

  const jornada: Jornada = {
    ...validacao.data,
    salvoEm: new Date().toISOString(),
    salvoPor: session.user.nome ?? session.user.email ?? null,
  };
  const historico = [jornada, ...lerHistorico(funcionario.horarios)].slice(0, MAX_HISTORICO);
  await prisma.funcionario.update({ where: { id }, data: { horarios: JSON.parse(JSON.stringify(historico)) } });

  await registrarAtividade({
    tipo: "EDICAO",
    descricao: `Horário de trabalho de ${funcionario.nomeCompleto} atualizado.`,
    entidade: "Funcionario",
    entidadeId: id,
    empresaId: funcionario.empresaId,
    usuarioId: session.user.id,
  });

  return Response.json({ jornada });
}
