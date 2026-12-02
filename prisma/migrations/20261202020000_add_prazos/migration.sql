-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "experienciaDias1" INTEGER NOT NULL DEFAULT 45,
ADD COLUMN     "experienciaDias2" INTEGER NOT NULL DEFAULT 45,
ADD COLUMN     "bancoHorasInicio" TIMESTAMP(3),
ADD COLUMN     "bancoHorasFim" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Funcionario" ADD COLUMN     "dataDesligamento" TIMESTAMP(3),
ADD COLUMN     "experienciaDias1" INTEGER,
ADD COLUMN     "experienciaDias2" INTEGER,
ADD COLUMN     "experienciaEncerrada" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "bancoHorasInicio" TIMESTAMP(3),
ADD COLUMN     "bancoHorasFim" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AlertaPrazoEnviado" (
    "id" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "diasAntecedencia" INTEGER NOT NULL,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertaPrazoEnviado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AlertaPrazoEnviado_chave_diasAntecedencia_key" ON "AlertaPrazoEnviado"("chave", "diasAntecedencia");

-- Mesma regra das outras tabelas: sem acesso pela chave anônima do Supabase
ALTER TABLE "AlertaPrazoEnviado" ENABLE ROW LEVEL SECURITY;
