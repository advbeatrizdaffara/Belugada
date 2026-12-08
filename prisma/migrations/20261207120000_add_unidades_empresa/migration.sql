-- CNPJs adicionais por empresa (filiais ou segundo CNPJ), CNPJ de contratação e
-- local de trabalho do funcionário, CNPJ que assina o contrato cível.
-- Só acrescenta: nenhum dado existente muda.

CREATE TABLE "UnidadeEmpresa" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "apelido" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "razaoSocial" TEXT NOT NULL,
    "nomeFantasia" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "cidade" TEXT,
    "uf" TEXT,
    "cep" TEXT,
    "representanteLegalNome" TEXT,
    "representanteLegalCargo" TEXT,
    "representanteLegalCpf" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UnidadeEmpresa_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UnidadeEmpresa_cnpj_key" ON "UnidadeEmpresa"("cnpj");
CREATE INDEX "UnidadeEmpresa_empresaId_idx" ON "UnidadeEmpresa"("empresaId");

ALTER TABLE "Funcionario" ADD COLUMN "unidadeId" TEXT,
ADD COLUMN "localTrabalhoLogradouro" TEXT,
ADD COLUMN "localTrabalhoNumero" TEXT,
ADD COLUMN "localTrabalhoComplemento" TEXT,
ADD COLUMN "localTrabalhoBairro" TEXT,
ADD COLUMN "localTrabalhoCidade" TEXT,
ADD COLUMN "localTrabalhoUf" TEXT,
ADD COLUMN "localTrabalhoCep" TEXT;

ALTER TABLE "ContratoCivel" ADD COLUMN "unidadeId" TEXT;

ALTER TABLE "UnidadeEmpresa" ADD CONSTRAINT "UnidadeEmpresa_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Funcionario" ADD CONSTRAINT "Funcionario_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "UnidadeEmpresa"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContratoCivel" ADD CONSTRAINT "ContratoCivel_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "UnidadeEmpresa"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- Como nas demais tabelas: o acesso é só pelo servidor (Prisma), nunca pela API pública do Supabase.
ALTER TABLE "UnidadeEmpresa" ENABLE ROW LEVEL SECURITY;
