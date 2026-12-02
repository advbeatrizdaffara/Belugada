import { linhasPartes } from "@/lib/listasCivel";
import { TabelaPartes } from "@/components/contratos/TabelaPartes";

export default async function PartesAdminPage() {
  const linhas = await linhasPartes({});
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Clientes e prestadores</h1>
        <p className="mt-1 text-body text-ink-muted">Partes dos contratos cíveis de todas as empresas.</p>
      </div>
      <TabelaPartes linhas={linhas} base="" mostrarEmpresa />
    </div>
  );
}
