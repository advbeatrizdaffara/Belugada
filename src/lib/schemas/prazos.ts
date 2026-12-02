import { z } from "zod";
import { EXPERIENCIA_MAX_DIAS } from "@/lib/prazos";
import { dataIsoParaUtc } from "@/lib/formatadores";

/** "AAAA-MM-DD" ou null (apagar). Vira Date meia-noite UTC. */
const dataOpcional = z
  .union([z.string(), z.null()])
  .transform((v, ctx) => {
    if (v === null || v === "") return null;
    const d = dataIsoParaUtc(v);
    if (!d) {
      ctx.addIssue({ code: "custom", message: "Data inválida." });
      return z.NEVER;
    }
    return d;
  });

const dias = z.number().int().min(0, "Não pode ser negativo.").max(EXPERIENCIA_MAX_DIAS, `Máximo de ${EXPERIENCIA_MAX_DIAS} dias.`);

function experienciaAte90(d1: number | null | undefined, d2: number | null | undefined) {
  return d1 == null || d2 == null || d1 + d2 <= EXPERIENCIA_MAX_DIAS;
}

function fimDepoisDoInicio(inicio: Date | null | undefined, fim: Date | null | undefined) {
  return !inicio || !fim || fim >= inicio;
}

const MSG_90 = `Os dois períodos somados não podem passar de ${EXPERIENCIA_MAX_DIAS} dias.`;
const MSG_FIM = "O fim do banco de horas precisa ser depois do início.";

export const prazosFuncionarioSchema = z
  .object({
    experienciaDias1: dias.nullable(),
    experienciaDias2: dias.nullable(),
    experienciaEncerrada: z.boolean(),
    bancoHorasInicio: dataOpcional,
    bancoHorasFim: dataOpcional,
    dataDesligamento: dataOpcional,
  })
  .refine((p) => experienciaAte90(p.experienciaDias1, p.experienciaDias2), { message: MSG_90, path: ["experienciaDias2"] })
  .refine((p) => fimDepoisDoInicio(p.bancoHorasInicio, p.bancoHorasFim), { message: MSG_FIM, path: ["bancoHorasFim"] });

export const prazosEmpresaSchema = z
  .object({
    experienciaDias1: dias,
    experienciaDias2: dias,
    bancoHorasInicio: dataOpcional,
    bancoHorasFim: dataOpcional,
  })
  .refine((p) => experienciaAte90(p.experienciaDias1, p.experienciaDias2), { message: MSG_90, path: ["experienciaDias2"] })
  .refine((p) => fimDepoisDoInicio(p.bancoHorasInicio, p.bancoHorasFim), { message: MSG_FIM, path: ["bancoHorasFim"] });
