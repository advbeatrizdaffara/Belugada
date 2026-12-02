import type { TemplateDocumento } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { lerPastaId } from "@/lib/pastaValida";
import { lerVariaveisDocx, variaveisDesconhecidas } from "@/lib/lerTemplateDocx";
import { sanitizarNomeArquivo } from "@/lib/sanitizarNomeArquivo";

type Resultado =
  | { ok: true; template: TemplateDocumento; desconhecidas: string[] }
  | { ok: false; erro: string; status: number };

const erro = (mensagem: string, status = 400): Resultado => ({ ok: false, erro: mensagem, status });

/**
 * Recebe o .docx enviado pelo admin, guarda no Storage e cria o template.
 * empresaId null = biblioteca (PADRAO); preenchido = exclusivo daquela empresa.
 */
export async function criarTemplateUpload(formData: FormData, empresaId: string | null): Promise<Resultado> {
  const arquivo = formData.get("arquivo");
  const nome = String(formData.get("nome") ?? "").trim();
  const natureza = formData.get("natureza") === "CIVEL" ? "CIVEL" : "TRABALHISTA";
  const vencimentoData = formData.get("vencimentoIndividualData") as string | null;
  const vencimentoDiasRaw = formData.get("vencimentoIndividualDias") as string | null;

  if (!(arquivo instanceof File) || !nome) return erro("Arquivo e nome são obrigatórios.");
  const pasta = await lerPastaId(formData.get("pastaId") ?? undefined);
  if (!pasta.ok) return erro("Pasta não encontrada.");
  if (!arquivo.name.toLowerCase().endsWith(".docx")) return erro("Só arquivos .docx são aceitos.");

  // Mutuamente exclusivos — se os dois vierem preenchidos (não deveria acontecer
  // pela UI), a data fixa vence.
  const vencimentoIndividualData = vencimentoData ? new Date(`${vencimentoData}T00:00:00.000Z`) : null;
  const vencimentoIndividualDias =
    !vencimentoIndividualData && vencimentoDiasRaw ? Number(vencimentoDiasRaw) : null;

  if (
    vencimentoIndividualDias != null &&
    (!Number.isInteger(vencimentoIndividualDias) || vencimentoIndividualDias <= 0)
  ) {
    return erro("Prazo de vencimento inválido — use um número inteiro de dias maior que zero.");
  }

  const buffer = Buffer.from(await arquivo.arrayBuffer());

  let variaveisDetectadas: string[];
  try {
    variaveisDetectadas = lerVariaveisDocx(buffer);
  } catch {
    return erro("Não foi possível ler o arquivo .docx. Ele pode estar corrompido.");
  }

  // O Storage recusa acento e símbolo no caminho.
  const nomeSeguro = sanitizarNomeArquivo(arquivo.name.replace(/\.docx$/i, "")) || "documento";
  const caminhoArquivo = `${empresaId ?? "padrao"}/${Date.now()}-${nomeSeguro}.docx`;
  const { error: erroUpload } = await supabaseAdmin.storage.from("templates").upload(caminhoArquivo, buffer, {
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  if (erroUpload) return erro("Falha ao salvar o arquivo no Storage.", 500);

  const template = await prisma.templateDocumento.create({
    data: {
      nome,
      tipo: empresaId ? "PERSONALIZADO" : "PADRAO",
      empresaId,
      arquivoOriginalUrl: caminhoArquivo,
      variaveisDetectadas,
      ativo: true,
      pastaId: pasta.pastaId ?? null,
      natureza,
      vencimentoIndividualData,
      vencimentoIndividualDias,
    },
  });

  return { ok: true, template, desconhecidas: variaveisDesconhecidas(variaveisDetectadas) };
}
