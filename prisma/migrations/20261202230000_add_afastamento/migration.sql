-- AlterTable
ALTER TABLE "Funcionario" ADD COLUMN     "afastadoDesde" TIMESTAMP(3),
ADD COLUMN     "motivoAfastamento" TEXT,
ADD COLUMN     "retornoPrevisto" TIMESTAMP(3);

