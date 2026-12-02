import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { notificarPorEmail } from "@/lib/notificarPorEmail";

/**
 * Fecha um lote: uma atividade e um e-mail com o total, em vez de um por
 * funcionário. Só conta documentos que existem e são desta empresa.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const corpo = await req.json().catch(() => ({}));
  const { empresaId, documentoIds } = corpo as { empresaId?: unknown; documentoIds?: unknown };
  if (typeof empresaId !== "string" || !Array.isArray(documentoIds) || documentoIds.length === 0) {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }
  if (!podeAgirPelaEmpresa(session, empresaId)) {
    return Response.json({ error: "Empresa não encontrada." }, { status: 404 });
  }

  const documentos = await prisma.documentoGerado.findMany({
    where: {
      id: { in: documentoIds.filter((id): id is string => typeof id === "string") },
      funcionario: { empresaId },
    },
    select: { template: { select: { nome: true } } },
  });
  if (documentos.length === 0) {
    return Response.json({ error: "Nenhum documento deste lote foi encontrado." }, { status: 404 });
  }

  const nomes = [...new Set(documentos.map((d) => d.template.nome))];
  const descricao =
    nomes.length === 1
      ? `Documento "${nomes[0]}" gerado em lote para ${documentos.length} funcionário(s).`
      : `${documentos.length} documentos gerados em lote: ${nomes.join(", ")}.`;

  await registrarAtividade({
    tipo: "GERACAO_DOCUMENTO",
    descricao,
    entidade: "Empresa",
    entidadeId: empresaId,
    empresaId,
    usuarioId: session.user.id,
  });
  await notificarPorEmail({ tipo: "GERACAO_DOCUMENTO", descricao, empresaId });

  return Response.json({ ok: true });
}
