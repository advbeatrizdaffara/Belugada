-- CreateTable
CREATE TABLE "PastaDocumento" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PastaDocumento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PastaDocumento_nome_key" ON "PastaDocumento"("nome");

-- AlterTable
ALTER TABLE "TemplateDocumento" ADD COLUMN     "pastaId" TEXT;

-- AddForeignKey
ALTER TABLE "TemplateDocumento" ADD CONSTRAINT "TemplateDocumento_pastaId_fkey" FOREIGN KEY ("pastaId") REFERENCES "PastaDocumento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Mesma regra das outras tabelas: sem acesso pela chave anônima do Supabase
ALTER TABLE "PastaDocumento" ENABLE ROW LEVEL SECURITY;

-- Pastas iniciais = as três categorias que existiam; cada documento vai para a
-- pasta da sua categoria (a do próprio documento).
INSERT INTO "PastaDocumento" ("id", "nome", "ordem") VALUES
  ('pasta-pack-contratacao', 'Pack da contratação', 1),
  ('pasta-contratos', 'Contratos', 2),
  ('pasta-avulsos', 'Avulsos', 3);

UPDATE "TemplateDocumento" SET "pastaId" = CASE "finalidade"
  WHEN 'PACK' THEN 'pasta-pack-contratacao'
  WHEN 'CONTRATO' THEN 'pasta-contratos'
  ELSE 'pasta-avulsos'
END;
