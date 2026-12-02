import { dataIsoParaUtc, hojeEmBrasilia } from "@/lib/formatadores";
import { diasAte } from "@/lib/prazos";

export interface Aniversario {
  funcionarioId: string;
  nome: string;
  tipo: "vida" | "empresa";
  /** Data da comemoração deste ano (ou do próximo), meia-noite UTC. */
  data: Date;
  diasRestantes: number;
  /** Idade que completa, ou anos de casa. */
  anos: number;
}

interface FuncionarioDatas {
  id: string;
  nomeCompleto: string;
  dataNascimento: Date | null;
  dataAdmissao: Date | null;
  dataDesligamento: Date | null;
}

/** Próxima ocorrência do dia/mês de `origem` a partir de `hoje` (29/02 vira 28/02 em ano não bissexto). */
function proximaData(origem: Date, hoje: Date): Date {
  const mes = origem.getUTCMonth();
  const dia = origem.getUTCDate();
  const montar = (ano: number) => {
    const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
    return new Date(Date.UTC(ano, mes, Math.min(dia, ultimoDia)));
  };
  const esteAno = montar(hoje.getUTCFullYear());
  return esteAno >= hoje ? esteAno : montar(hoje.getUTCFullYear() + 1);
}

/**
 * Aniversários de vida e de empresa nos próximos `janelaDias` (hoje incluso),
 * só de funcionários ativos. Tempo de casa conta a partir de 1 ano.
 */
export function proximosAniversarios(funcionarios: FuncionarioDatas[], janelaDias = 30): Aniversario[] {
  const hoje = dataIsoParaUtc(hojeEmBrasilia())!;
  const lista: Aniversario[] = [];

  for (const f of funcionarios) {
    if (f.dataDesligamento) continue;

    if (f.dataNascimento) {
      const data = proximaData(f.dataNascimento, hoje);
      const dias = diasAte(data, hoje);
      if (dias <= janelaDias) {
        lista.push({
          funcionarioId: f.id,
          nome: f.nomeCompleto,
          tipo: "vida",
          data,
          diasRestantes: dias,
          anos: data.getUTCFullYear() - f.dataNascimento.getUTCFullYear(),
        });
      }
    }

    if (f.dataAdmissao) {
      const data = proximaData(f.dataAdmissao, hoje);
      const anos = data.getUTCFullYear() - f.dataAdmissao.getUTCFullYear();
      const dias = diasAte(data, hoje);
      if (anos >= 1 && dias <= janelaDias) {
        lista.push({ funcionarioId: f.id, nome: f.nomeCompleto, tipo: "empresa", data, diasRestantes: dias, anos });
      }
    }
  }

  return lista.sort((a, b) => a.diasRestantes - b.diasRestantes || a.nome.localeCompare(b.nome, "pt-BR"));
}
