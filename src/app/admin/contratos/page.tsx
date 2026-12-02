import { prisma } from "@/lib/prisma";
import { linhasContratos } from "@/lib/listasCivel";
import { TabelaContratos } from "@/components/contratos/TabelaContratos";

export default async function ContratosAdminPage() {
  const [linhas, empresas] = await Promise.all([
    linhasContratos({}),
    prisma.empresa.count({ where: { OR: [{ funcGeracaoCivel: true }, { funcGestaoCivel: true }] } }),
  ]);
  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Contratos</h1>
        <p className="mt-1 text-body text-ink-muted">
          De todas as empresas com o cível contratado ({empresas}). Para criar um contrato, abra a empresa, na aba Contratos.
        </p>
      </div>
      <TabelaContratos linhas={linhas} gestao mostrarEmpresa base="" />
    </div>
  );
}
