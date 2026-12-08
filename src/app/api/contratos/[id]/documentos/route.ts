import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { bloqueioNaApi } from "@/lib/funcionalidadesServidor";
import { carregarContrato, gerarDocumentoContrato } from "@/lib/contratosServidor";
import { dataIsoParaUtc } from "@/lib/formatadores";
import { registrarAtividade } from "@/lib/registrarAtividade";

/** Gera mais uma minuta para o contrato: aditivo, notificação de não renovação, distrato... */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await params;
  const contrato = await carregarContrato(session, id);
  if (!session || !contrato) return Response.json({ error: "Contrato não encontrado." }, { status: 404 });
  const bloqueio = await bloqueioNaApi(contrato.empresaId, (f) => f.geracaoCivel);
  if (bloqueio) return bloqueio;

  const corpo = await req.json().catch(() => ({}));
  if (typeof corpo.templateId !== "string") return Response.json({ error: "Escolha o modelo." }, { status: 400 });
  const empresa = await prisma.empresa.findUnique({ where: { id: contrato.empresaId } });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const gerado = await gerarDocumentoContrato({
    contrato,
    empresa,
    templateId: corpo.templateId,
    dadosDocumento: corpo.dadosDocumento,
    dataAssinatura: dataIsoParaUtc(corpo.dataAssinatura) ?? new Date(),
    usuarioId: session.user.id,
    comBiblioteca: session.user.papel === "ADMIN",
  });
  if (!gerado.ok) return Response.json({ error: gerado.erro, camposDocumento: gerado.campos }, { status: 400 });

  await registrarAtividade({
    tipo: "GERACAO_DOCUMENTO",
    descricao: `Documento gerado para o contrato com ${contrato.parte.nome} (${contrato.objeto}).`,
    entidade: "ContratoCivel",
    entidadeId: id,
    empresaId: contrato.empresaId,
    usuarioId: session.user.id,
  });
  return Response.json({ documentoId: gerado.documentoId }, { status: 201 });
}
