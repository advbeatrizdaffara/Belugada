import type { Funcionario } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { preCadastroSchema, ROTULOS_PRE_CADASTRO } from "@/lib/preCadastro";
import type { DiferencaPreCadastro } from "@/components/preCadastro/PreCadastroCard";

const ESTADO_CIVIL: Record<string, string> = {
  SOLTEIRO: "Solteiro(a)",
  CASADO: "Casado(a)",
  DIVORCIADO: "Divorciado(a)",
  VIUVO: "Viúvo(a)",
};

function mostrar(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "";
  if (valor instanceof Date) return valor.toLocaleDateString("pt-BR", { timeZone: "UTC" });
  if (campo === "dataNascimento" && typeof valor === "string") {
    const [a, m, d] = valor.split("-");
    return d && m && a ? `${d}/${m}/${a}` : valor;
  }
  if (campo === "estadoCivil") return ESTADO_CIVIL[String(valor)] ?? String(valor);
  return String(valor);
}

/** Situação do pré-cadastro para a ficha: link aberto, resposta para revisar, ou nada. */
export async function situacaoPreCadastro(funcionario: Funcionario) {
  const convite = await prisma.convitePreCadastro.findFirst({
    where: { funcionarioId: funcionario.id, status: { in: ["ABERTO", "RESPONDIDO"] } },
    orderBy: { createdAt: "desc" },
  });
  if (!convite) return null;

  if (convite.status === "ABERTO") {
    return convite.expiraEm > new Date() ? { status: "ABERTO" as const, expiraEm: convite.expiraEm.toISOString() } : null;
  }

  const dados = preCadastroSchema.safeParse(convite.dados);
  const diferencas: DiferencaPreCadastro[] = [];
  let dependentes = 0;
  if (dados.success) {
    const atual = funcionario as unknown as Record<string, unknown>;
    for (const [campo, rotulo] of Object.entries(ROTULOS_PRE_CADASTRO)) {
      const enviado = mostrar(campo, (dados.data as Record<string, unknown>)[campo]);
      const hoje = mostrar(campo, atual[campo]);
      if (enviado && enviado !== hoje) diferencas.push({ rotulo, atual: hoje, enviado });
    }
    dependentes = dados.data.dependentes.filter((d) => d.nome.trim() !== "").length;
  }

  return {
    status: "RESPONDIDO" as const,
    respondidoEm: (convite.respondidoEm ?? convite.createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    diferencas,
    dependentes,
  };
}
