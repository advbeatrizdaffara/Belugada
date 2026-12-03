import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { registrarEventoAuditoria } from "@/lib/auditoriaDocumento";

const MAX_DOCUMENTOS = 500;

/** Nome legível dentro do .zip: mantém acentos e espaços, tira só o que o Windows não aceita. */
function nomeNoZip(texto: string): string {
  return texto.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 150) || "documento";
}

/**
 * Links temporários dos documentos de um lote, com o nome de cada arquivo.
 * O .zip é montado no navegador: um lote grande passaria do limite de
 * resposta da hospedagem (4,5 MB) se fosse montado aqui.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const corpo = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(corpo.documentoIds)
    ? corpo.documentoIds.filter((id: unknown): id is string => typeof id === "string")
    : [];
  const pastaPorFuncionario = corpo.pastaPorFuncionario === true;
  if (ids.length === 0 || ids.length > MAX_DOCUMENTOS) {
    return Response.json({ error: "Lista de documentos inválida." }, { status: 400 });
  }

  const documentos = await prisma.documentoGerado.findMany({
    where: {
      id: { in: ids },
      urlPdf: { not: null },
      ...(session.user.papel === "ADMIN" ? {} : { funcionario: { empresaId: session.user.empresaId ?? "-" } }),
    },
    select: {
      id: true,
      urlPdf: true,
      template: { select: { nome: true } },
      funcionario: { select: { nomeCompleto: true } },
    },
  });
  if (documentos.length === 0) {
    return Response.json({ error: "Nenhum documento encontrado." }, { status: 404 });
  }

  const { data, error } = await supabaseAdmin.storage
    .from("documentos-gerados")
    .createSignedUrls(documentos.map((d) => d.urlPdf!), 60 * 10);
  if (error || !data) {
    return Response.json({ error: "Não foi possível gerar os links." }, { status: 500 });
  }

  const urlPorCaminho = new Map(data.map((s) => [s.path, s.signedUrl]));
  const nomesUsados = new Set<string>();
  const arquivos = [];

  for (const d of documentos) {
    const url = urlPorCaminho.get(d.urlPdf!);
    if (!url) continue;

    // lote com vários documentos: "Fulano/Contrato.docx", uma pasta por funcionário
    const base = pastaPorFuncionario
      ? `${nomeNoZip(d.funcionario.nomeCompleto)}/${nomeNoZip(d.template.nome)}`
      : nomeNoZip(`${d.funcionario.nomeCompleto} - ${d.template.nome}`);
    let nome = `${base}.docx`;
    for (let n = 2; nomesUsados.has(nome); n++) nome = `${base}-${n}.docx`;
    nomesUsados.add(nome);
    arquivos.push({ documentoId: d.id, nome, url });
  }

  const usuarioNome = session.user.nome ?? session.user.email ?? null;
  await Promise.all(
    arquivos.map((a) =>
      registrarEventoAuditoria({ documentoGeradoId: a.documentoId, tipo: "DOWNLOAD", usuarioId: session.user.id, usuarioNome })
    )
  );

  return Response.json({ arquivos });
}
