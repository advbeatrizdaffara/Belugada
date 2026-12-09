-- Subpastas: uma pasta pode ficar dentro de outra (um nível só).
ALTER TABLE "PastaDocumento" ADD COLUMN "paiId" TEXT;

ALTER TABLE "PastaDocumento" ADD CONSTRAINT "PastaDocumento_paiId_fkey"
  FOREIGN KEY ("paiId") REFERENCES "PastaDocumento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- O nome passa a ser único dentro da mesma pasta: dois clientes podem ter "Contratos".
DROP INDEX "PastaDocumento_natureza_nome_key";
CREATE UNIQUE INDEX "PastaDocumento_natureza_paiId_nome_key" ON "PastaDocumento"("natureza", "paiId", "nome");
