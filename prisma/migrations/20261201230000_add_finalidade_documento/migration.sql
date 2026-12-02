-- CreateEnum
CREATE TYPE "FinalidadeDocumento" AS ENUM ('PACK', 'CONTRATO', 'AVULSO');

-- AlterTable
ALTER TABLE "EmpresaTemplatePadrao" ADD COLUMN     "finalidade" "FinalidadeDocumento" NOT NULL DEFAULT 'AVULSO';

-- AlterTable
ALTER TABLE "EmpresaTemplatePersonalizado" ADD COLUMN     "finalidade" "FinalidadeDocumento" NOT NULL DEFAULT 'AVULSO';

-- AlterTable
ALTER TABLE "TemplateDocumento" ADD COLUMN     "finalidade" "FinalidadeDocumento" NOT NULL DEFAULT 'AVULSO';
