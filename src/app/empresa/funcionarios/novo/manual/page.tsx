import { auth } from "@/auth";
import FuncionarioForm from "@/components/FuncionarioForm";
import { opcoesCnpj } from "@/lib/unidadesServidor";

export default async function CadastroManualPage() {
  const session = await auth();
  return <FuncionarioForm modo="criar" cnpjs={await opcoesCnpj(session!.user.empresaId!)} />;
}
