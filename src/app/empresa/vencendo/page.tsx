import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { listarVencendo } from "@/lib/vencendo";
import { dataIso } from "@/lib/prazos";
import { PainelVencendo } from "@/components/prazos/PainelVencendo";
import { PrazosEmpresaCard } from "@/components/prazos/PrazosEmpresaCard";
import { exigirNaPagina } from "@/lib/funcionalidadesServidor";
import { temVencendo } from "@/lib/funcionalidades";

const JANELA_DIAS = 45;

export default async function EmpresaVencendoPage() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();
  const funcionalidades = await exigirNaPagina(empresaId, temVencendo);
  const ambos = funcionalidades.trabalhista && funcionalidades.gestaoCivel;

  const [itens, empresa] = await Promise.all([
    listarVencendo({ empresaId, janelaDias: JANELA_DIAS }),
    prisma.empresa.findUnique({
      where: { id: empresaId },
      select: { experienciaDias1: true, experienciaDias2: true, bancoHorasInicio: true, bancoHorasFim: true },
    }),
  ]);
  if (!empresa) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Vencendo</h1>
        <p className="mt-1 text-body-sm text-ink-muted">
          {ambos
            ? `Prazos dos funcionários e dos contratos, nos próximos ${JANELA_DIAS} dias.`
            : funcionalidades.trabalhista
              ? `Experiência, banco de horas e documentos dos seus funcionários, nos próximos ${JANELA_DIAS} dias.`
              : `Vigência, aviso de não renovação e reajuste dos seus contratos, nos próximos ${JANELA_DIAS} dias.`}
        </p>
      </div>
      <PainelVencendo
        itens={itens}
        janelaDias={JANELA_DIAS}
        mostrarEmpresa={false}
        mostrarNatureza={ambos}
        hrefItem={(i) =>
          i.contratoId
            ? `/empresa/contratos/${i.contratoId}`
            : i.funcionarioId
              ? `/empresa/funcionarios/${i.funcionarioId}`
              : "#padroes-de-prazo"
        }
      />
      <div id="padroes-de-prazo" />
      {funcionalidades.trabalhista && (
      <PrazosEmpresaCard
        empresaId={empresaId}
        iniciais={{
          experienciaDias1: empresa.experienciaDias1,
          experienciaDias2: empresa.experienciaDias2,
          bancoHorasInicio: empresa.bancoHorasInicio ? dataIso(empresa.bancoHorasInicio) : "",
          bancoHorasFim: empresa.bancoHorasFim ? dataIso(empresa.bancoHorasFim) : "",
        }}
      />
      )}
    </div>
  );
}
