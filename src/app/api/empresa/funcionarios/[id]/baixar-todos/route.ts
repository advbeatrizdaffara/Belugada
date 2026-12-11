import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { sanitizarNomeArquivo } from "@/lib/sanitizarNomeArquivo";
import { limparNomeArquivo } from "@/lib/nomeDocumento";
import { registrarEventoAuditoria } from "@/lib/auditoriaDocumento";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";

/**
 * Links temporários dos documentos mais recentes do funcionário. O .zip é
 * montado no navegador: pronto daqui, passaria do limite de resposta da
 * hospedagem (4,5 MB) quando os documentos têm imagens.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id: funcionarioId } = await params;

  const funcionario = await prisma.funcionario.findUnique({
    where: { id: funcionarioId },
    include: { documentosGerados: { include: { template: true } } },
  });

  if (!funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }

  const comArquivo = funcionario.documentosGerados.filter(
    (d): d is typeof d & { urlPdf: string } => !!d.urlPdf
  );

  // Mantém só a geração mais recente por template — as anteriores continuam no banco como histórico
  const maisRecentePorTemplate = new Map<string, (typeof comArquivo)[number]>();
  for (const documento of comArquivo) {
    const atual = maisRecentePorTemplate.get(documento.templateId);
    if (!atual || documento.dataGeracao > atual.dataGeracao) {
      maisRecentePorTemplate.set(documento.templateId, documento);
    }
  }
  const documentos = Array.from(maisRecentePorTemplate.values());

  if (documentos.length === 0) {
    return Response.json({ error: "Nenhum documento gerado para este funcionário." }, { status: 404 });
  }

  const { data: links, error } = await supabaseAdmin.storage
    .from("documentos-gerados")
    .createSignedUrls(documentos.map((d) => d.urlPdf), 60 * 10);
  if (error || !links) {
    console.error("Erro ao gerar links dos documentos:", error);
    return Response.json({ error: "Não foi possível baixar os documentos." }, { status: 500 });
  }
  const urlPorCaminho = new Map(links.map((l) => [l.path, l.signedUrl]));

  const nomesUsados = new Set<string>();
  const arquivos: { nome: string; url: string }[] = [];
  const documentosIncluidosIds: string[] = [];

  for (const documento of documentos) {
    const url = urlPorCaminho.get(documento.urlPdf);
    if (!url) continue;

    const base = limparNomeArquivo(documento.template.nome) || "Documento";
    let nomeArquivo = `${base}.docx`;
    let sufixo = 2;
    while (nomesUsados.has(nomeArquivo)) {
      nomeArquivo = `${base} (${sufixo}).docx`;
      sufixo++;
    }
    nomesUsados.add(nomeArquivo);

    arquivos.push({ nome: nomeArquivo, url });
    documentosIncluidosIds.push(documento.id);
  }

  if (arquivos.length === 0) {
    return Response.json({ error: "Não foi possível baixar os documentos." }, { status: 500 });
  }

  const usuarioNome = session.user.nome ?? session.user.email ?? null;
  await Promise.all(
    documentosIncluidosIds.map((documentoId) =>
      registrarEventoAuditoria({
        documentoGeradoId: documentoId,
        tipo: "DOWNLOAD",
        usuarioId: session.user.id,
        usuarioNome,
      })
    )
  );

  const nomeZip = `${sanitizarNomeArquivo(funcionario.nomeCompleto)}-documentos.zip`;
  return Response.json({ nomeZip, arquivos });
}
