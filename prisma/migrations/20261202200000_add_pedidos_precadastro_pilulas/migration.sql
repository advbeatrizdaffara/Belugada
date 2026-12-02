-- CreateEnum
CREATE TYPE "StatusPedido" AS ENUM ('ABERTO', 'EM_ANDAMENTO', 'CONCLUIDO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "StatusPreCadastro" AS ENUM ('ABERTO', 'RESPONDIDO', 'APROVADO', 'RECUSADO');

-- CreateEnum
CREATE TYPE "FrequenciaPilula" AS ENUM ('DIARIA', 'SEMANAL');

-- AlterTable
ALTER TABLE "Funcionario" ADD COLUMN     "pilulasDesativadas" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PedidoDocumento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "status" "StatusPedido" NOT NULL DEFAULT 'ABERTO',
    "resposta" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PedidoDocumento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConvitePreCadastro" (
    "id" TEXT NOT NULL,
    "funcionarioId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "status" "StatusPreCadastro" NOT NULL DEFAULT 'ABERTO',
    "dados" JSONB,
    "respondidoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConvitePreCadastro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfigPilulas" (
    "empresaId" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "frequencia" "FrequenciaPilula" NOT NULL DEFAULT 'SEMANAL',
    "diaSemana" INTEGER NOT NULL DEFAULT 1,
    "hora" INTEGER NOT NULL DEFAULT 8,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfigPilulas_pkey" PRIMARY KEY ("empresaId")
);

-- CreateTable
CREATE TABLE "PilulaRegulamento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "usadaNoCiclo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PilulaRegulamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnvioPilula" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "pilulaId" TEXT,
    "texto" TEXT NOT NULL,
    "dia" TEXT NOT NULL,
    "destinatarios" INTEGER NOT NULL,
    "falhas" INTEGER NOT NULL DEFAULT 0,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnvioPilula_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PedidoDocumento_empresaId_status_idx" ON "PedidoDocumento"("empresaId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ConvitePreCadastro_tokenHash_key" ON "ConvitePreCadastro"("tokenHash");

-- CreateIndex
CREATE INDEX "ConvitePreCadastro_funcionarioId_idx" ON "ConvitePreCadastro"("funcionarioId");

-- CreateIndex
CREATE INDEX "PilulaRegulamento_empresaId_idx" ON "PilulaRegulamento"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "EnvioPilula_empresaId_dia_key" ON "EnvioPilula"("empresaId", "dia");

-- AddForeignKey
ALTER TABLE "PedidoDocumento" ADD CONSTRAINT "PedidoDocumento_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConvitePreCadastro" ADD CONSTRAINT "ConvitePreCadastro_funcionarioId_fkey" FOREIGN KEY ("funcionarioId") REFERENCES "Funcionario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigPilulas" ADD CONSTRAINT "ConfigPilulas_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PilulaRegulamento" ADD CONSTRAINT "PilulaRegulamento_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvioPilula" ADD CONSTRAINT "EnvioPilula_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvioPilula" ADD CONSTRAINT "EnvioPilula_pilulaId_fkey" FOREIGN KEY ("pilulaId") REFERENCES "PilulaRegulamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Mesma regra das outras tabelas: sem acesso pela chave anônima do Supabase
ALTER TABLE "PedidoDocumento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConvitePreCadastro" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConfigPilulas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PilulaRegulamento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EnvioPilula" ENABLE ROW LEVEL SECURITY;
