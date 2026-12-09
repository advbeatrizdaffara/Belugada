import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { listarDocumentosEmpresa } from "@/lib/documentosEmpresa";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { bloqueioNaApi } from "@/lib/funcionalidadesServidor";
import { montarModeloParaPreencher } from "@/lib/modeloParaPreencher";
import { sanitizarNomeArquivo } from "@/lib/sanitizarNomeArquivo";
import { nomeDaEmpresa, nomeModeloDaEmpresa } from "@/lib/nomeDocumento";
import { TIPO_DOCX_GERADO } from "@/lib/gerarDocumento";
import { empresaComCnpj } from "@/lib/unidadesServidor";

/**
 * Um modelo da empresa em Word, com os dados dela preenchidos e o restante em
 * XXXXX grifado, para completar à mão. A equipe baixa de qualquer empresa; a
 * empresa, só os seus, do lado que contratou. Nada é gravado.
 */
export async function GET(req: Request) {
  const session = await auth();
  if (!session || session.error === "SessaoRevogada") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const busca = new URL(req.url).searchParams;
  const empresaId = busca.get("empresaId");
  const templateId = busca.get("templateId");
  const natureza = busca.get("natureza") === "CIVEL" ? "CIVEL" : "TRABALHISTA";

  if (!empresaId || !podeAgirPelaEmpresa(session, empresaId)) {
    return Response.json({ error: "Empresa não encontrada." }, { status: 404 });
  }
  if (session.user.papel === "EMPRESA") {
    const bloqueio = await bloqueioNaApi(empresaId, (f) => (natureza === "CIVEL" ? f.geracaoCivel : f.trabalhista));
    if (bloqueio) return bloqueio;
  }

  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId } });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const liberados = await listarDocumentosEmpresa(empresaId, natureza, { comBiblioteca: session.user.papel === "ADMIN" });
  if (!liberados.some((d) => d.id === templateId)) {
    return Response.json({ error: "Documento não liberado para esta empresa." }, { status: 404 });
  }
  const template = await prisma.templateDocumento.findUniqueOrThrow({ where: { id: templateId! } });

  const doCnpj = await empresaComCnpj(empresa, busca.get("unidadeId"));
  if (!doCnpj) return Response.json({ error: "CNPJ não encontrado nesta empresa." }, { status: 404 });

  const montado = await montarModeloParaPreencher(template, doCnpj);
  if (!montado.ok) return Response.json({ error: montado.erro }, { status: 500 });

  return new Response(new Uint8Array(montado.buffer), {
    headers: {
      "Content-Type": TIPO_DOCX_GERADO,
      "Content-Disposition": `attachment; filename="${sanitizarNomeArquivo(template.nome) || "modelo"}.docx"`,
      // o navegador usa estes nomes ao salvar (cabeçalho não aceita acento, por isso codificados)
      "X-Nome-Arquivo": encodeURIComponent(nomeModeloDaEmpresa(template.nome, empresa)),
      "X-Nome-Empresa": encodeURIComponent(nomeDaEmpresa(empresa)),
      "Cache-Control": "no-store",
    },
  });
}
