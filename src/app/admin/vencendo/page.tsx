import { listarVencendo } from "@/lib/vencendo";
import { PainelVencendo } from "@/components/prazos/PainelVencendo";

const JANELA_DIAS = 45;

export default async function AdminVencendoPage() {
  const itens = await listarVencendo({ janelaDias: JANELA_DIAS });

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Vencendo</h1>
        <p className="mt-1 text-body-sm text-ink-muted">
          Experiência, banco de horas e documentos de todos os clientes, nos próximos {JANELA_DIAS} dias.
        </p>
      </div>
      <PainelVencendo
        itens={itens}
        janelaDias={JANELA_DIAS}
        mostrarEmpresa
        hrefItem={(i) =>
          i.contratoId
            ? `/admin/empresas/${i.empresaId}/contratos/${i.contratoId}`
            : i.funcionarioId
            ? `/admin/empresas/${i.empresaId}/funcionarios/${i.funcionarioId}`
            : `/admin/empresas/${i.empresaId}?aba=dados`
        }
      />
    </div>
  );
}
