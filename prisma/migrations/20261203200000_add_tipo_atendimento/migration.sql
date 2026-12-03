-- CreateEnum
CREATE TYPE "TipoAtendimento" AS ENUM ('SISTEMA', 'EQUIPE', 'MODELOS');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "tipoAtendimento" "TipoAtendimento" NOT NULL DEFAULT 'SISTEMA';
