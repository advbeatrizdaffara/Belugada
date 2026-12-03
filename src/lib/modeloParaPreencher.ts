import type { Empresa, TemplateDocumento } from "@prisma/client";
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { mapearVariaveisEmpresa } from "@/lib/mapearVariaveis";
import { renderizarTemplateEditor, type TipTapNode } from "@/lib/renderizar-template-editor";
import { VARIAVEIS_DISPONIVEIS, type VariavelDisponivel } from "@/lib/variaveis-disponiveis";
import { destacarLacunas, LACUNA } from "@/lib/destacarLacunas";

/** Variáveis de sistema que já se sabem sem funcionário: praça e número de vias. */
const SISTEMA_CONHECIDAS = ["cidade_assinatura", "documento_vias_quantidade"];

/** O valor vem do cadastro da empresa (e não do funcionário, da parte ou do contrato). */
const vemDaEmpresa = (v: VariavelDisponivel) => v.escopo === "empresa" || SISTEMA_CONHECIDAS.includes(v.key);

/** Rótulos dos dados que o modelo pede da empresa e que estão vazios no cadastro. */
export function dadosDaEmpresaEmFalta(variaveisDoModelo: string[], empresa: Empresa): string[] {
  const valores = mapearVariaveisEmpresa(empresa);
  const rotulos = VARIAVEIS_DISPONIVEIS.filter(
    (v) => variaveisDoModelo.includes(v.key) && v.tipo !== "booleano" && v.tipo !== "lista" && vemDaEmpresa(v) && !valores[v.key]
  ).map((v) => v.label);
  return [...new Set(rotulos)];
}

/**
 * Valores para o modelo que o cliente vai completar à mão: dados da empresa
 * preenchidos; o resto (funcionário, parte, contrato, datas) vira lacuna.
 * Dado que falta no cadastro da empresa também vira lacuna, para não passar
 * despercebido.
 */
function dadosParaPreencher(empresa: Empresa): Record<string, unknown> {
  const daEmpresa = mapearVariaveisEmpresa(empresa);
  const dados: Record<string, unknown> = {};
  for (const v of VARIAVEIS_DISPONIVEIS) {
    if (v.tipo === "lista") {
      // uma linha de lacunas, para a tabela não sair vazia
      dados[v.key] = [Object.fromEntries((v.itens ?? []).map((item) => [item, LACUNA]))];
      continue;
    }
    // caixas de marcar ficam desmarcadas
    if (v.tipo === "booleano") {
      dados[v.key] = false;
      continue;
    }
    dados[v.key] = (vemDaEmpresa(v) && daEmpresa[v.key]) || LACUNA;
  }
  return dados;
}

/** Monta o .docx do modelo com a empresa preenchida. Não grava nada. */
export async function montarModeloParaPreencher(
  template: TemplateDocumento,
  empresa: Empresa
): Promise<{ ok: true; buffer: Buffer } | { ok: false; erro: string }> {
  const dados = dadosParaPreencher(empresa);
  try {
    let preenchido: Buffer;
    if (template.origem === "EDITOR") {
      if (!template.conteudo) return { ok: false, erro: "Modelo sem conteúdo salvo." };
      const html = renderizarTemplateEditor(template.conteudo as unknown as TipTapNode, dados);
      // @ts-expect-error - html-to-docx não tem tipos oficiais
      const HTMLtoDOCX = (await import("html-to-docx")).default;
      preenchido = await HTMLtoDOCX(`<div>${html}</div>`, undefined, { table: { row: { cantSplit: true } } });
    } else {
      if (!template.arquivoOriginalUrl) return { ok: false, erro: "Modelo sem arquivo original." };
      const { data, error } = await supabaseAdmin.storage.from("templates").download(template.arquivoOriginalUrl);
      if (error || !data) return { ok: false, erro: "Não foi possível baixar o modelo original." };
      const doc = new Docxtemplater(new PizZip(Buffer.from(await data.arrayBuffer())), {
        delimiters: { start: "[[", end: "]]" },
        paragraphLoop: true,
        linebreaks: true,
        // campo fora do catálogo também vira lacuna
        nullGetter: (parte) => (parte.module ? "" : LACUNA),
      });
      doc.render(dados);
      preenchido = doc.getZip().generate({ type: "nodebuffer" });
    }
    return { ok: true, buffer: destacarLacunas(preenchido) };
  } catch (err) {
    console.error("Erro ao montar modelo para preencher:", err);
    return { ok: false, erro: "Não foi possível montar o documento. Confira os campos [[assim]] do modelo." };
  }
}
