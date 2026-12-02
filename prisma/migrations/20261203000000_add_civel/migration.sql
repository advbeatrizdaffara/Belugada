-- CreateEnum
CREATE TYPE "NaturezaDocumento" AS ENUM ('TRABALHISTA', 'CIVEL');

-- CreateEnum
CREATE TYPE "TipoParte" AS ENUM ('CLIENTE', 'PRESTADOR', 'FORNECEDOR', 'OUTRO');

-- CreateEnum
CREATE TYPE "PessoaParte" AS ENUM ('FISICA', 'JURIDICA');

-- CreateEnum
CREATE TYPE "SituacaoContrato" AS ENUM ('RASCUNHO', 'VIGENTE', 'ENCERRADO', 'RESCINDIDO');

-- CreateEnum
CREATE TYPE "OrigemContrato" AS ENUM ('MODELO', 'CADASTRADO');

-- CreateEnum
CREATE TYPE "PeriodicidadeValor" AS ENUM ('MENSAL', 'UNICO', 'ANUAL', 'POR_ENTREGA', 'POR_HORA');

-- DropIndex
DROP INDEX "PastaDocumento_nome_key";

-- DropIndex
DROP INDEX "PedidoDocumento_empresaId_status_idx";

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "funcGeracaoCivel" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "funcGestaoCivel" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "funcPilulas" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "funcTrabalhista" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PastaDocumento" ADD COLUMN     "natureza" "NaturezaDocumento" NOT NULL DEFAULT 'TRABALHISTA';

-- AlterTable
ALTER TABLE "PedidoDocumento" ADD COLUMN     "natureza" "NaturezaDocumento" NOT NULL DEFAULT 'TRABALHISTA',
ADD COLUMN     "parteNome" TEXT,
ADD COLUMN     "prazoDesejado" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "TemplateDocumento" ADD COLUMN     "natureza" "NaturezaDocumento" NOT NULL DEFAULT 'TRABALHISTA';

-- CreateTable
CREATE TABLE "ParteContrato" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" "TipoParte" NOT NULL,
    "pessoa" "PessoaParte" NOT NULL,
    "nome" TEXT NOT NULL,
    "documento" TEXT NOT NULL,
    "nomeFantasia" TEXT,
    "nacionalidade" TEXT,
    "estadoCivil" TEXT,
    "profissao" TEXT,
    "rg" TEXT,
    "representanteNome" TEXT,
    "representanteCpf" TEXT,
    "representanteCargo" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "cidade" TEXT,
    "uf" TEXT,
    "cep" TEXT,
    "email" TEXT,
    "telefone" TEXT,
    "observacoes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ParteContrato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContratoCivel" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "parteId" TEXT NOT NULL,
    "objeto" TEXT NOT NULL,
    "origem" "OrigemContrato" NOT NULL,
    "situacao" "SituacaoContrato" NOT NULL DEFAULT 'RASCUNHO',
    "valor" DOUBLE PRECISION,
    "periodicidade" "PeriodicidadeValor",
    "formaPagamento" TEXT,
    "inicioVigencia" TIMESTAMP(3),
    "fimVigencia" TIMESTAMP(3),
    "renovacaoAutomatica" BOOLEAN NOT NULL DEFAULT false,
    "avisoPrevioDias" INTEGER,
    "indiceReajuste" TEXT,
    "multaRescisao" TEXT,
    "responsavel" TEXT,
    "observacoes" TEXT,
    "assinadoEm" TIMESTAMP(3),
    "encerradoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContratoCivel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentoContrato" (
    "id" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "arquivo" TEXT NOT NULL,
    "dadosEntrada" JSONB,
    "usuarioId" TEXT,
    "geradoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentoContrato_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ParteContrato_empresaId_idx" ON "ParteContrato"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "ParteContrato_empresaId_documento_key" ON "ParteContrato"("empresaId", "documento");

-- CreateIndex
CREATE INDEX "ContratoCivel_empresaId_situacao_idx" ON "ContratoCivel"("empresaId", "situacao");

-- CreateIndex
CREATE INDEX "ContratoCivel_parteId_idx" ON "ContratoCivel"("parteId");

-- CreateIndex
CREATE INDEX "DocumentoContrato_contratoId_idx" ON "DocumentoContrato"("contratoId");

-- CreateIndex
CREATE UNIQUE INDEX "PastaDocumento_natureza_nome_key" ON "PastaDocumento"("natureza", "nome");

-- CreateIndex
CREATE INDEX "PedidoDocumento_empresaId_natureza_status_idx" ON "PedidoDocumento"("empresaId", "natureza", "status");

-- AddForeignKey
ALTER TABLE "ParteContrato" ADD CONSTRAINT "ParteContrato_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContratoCivel" ADD CONSTRAINT "ContratoCivel_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContratoCivel" ADD CONSTRAINT "ContratoCivel_parteId_fkey" FOREIGN KEY ("parteId") REFERENCES "ParteContrato"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoContrato" ADD CONSTRAINT "DocumentoContrato_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ContratoCivel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoContrato" ADD CONSTRAINT "DocumentoContrato_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "TemplateDocumento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Empresas que já existem continuam com o que usam hoje: trabalhista e pílulas.
UPDATE "Empresa" SET "funcTrabalhista" = true, "funcPilulas" = true;

-- Mesmo padrão das outras tabelas: acesso só pelo servidor (Prisma).
ALTER TABLE "ParteContrato" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ContratoCivel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DocumentoContrato" ENABLE ROW LEVEL SECURITY;
