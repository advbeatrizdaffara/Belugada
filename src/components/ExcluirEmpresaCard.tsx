"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

interface Props {
  empresaId: string;
  razaoSocial: string;
  funcionarios: number;
  documentosGerados: number;
  logins: number;
}

export function ExcluirEmpresaCard({ empresaId, razaoSocial, funcionarios, documentosGerados, logins }: Props) {
  const router = useRouter();
  const reduzMovimento = useReducedMotion();
  const idCampo = useId();
  const [aberto, setAberto] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState("");

  const confere = confirmacao.trim() === razaoSocial.trim();

  function fechar() {
    if (excluindo) return;
    setAberto(false);
    setConfirmacao("");
    setErro("");
  }

  async function excluir() {
    setExcluindo(true);
    setErro("");
    const res = await fetch(`/api/admin/empresas/${empresaId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmacao }),
    }).catch(() => null);

    if (!res?.ok) {
      const data = await res?.json().catch(() => ({}));
      setErro(data?.error || "Não foi possível concluir a exclusão. Tente de novo.");
      setExcluindo(false);
      return;
    }

    router.push("/admin/empresas");
    router.refresh();
  }

  return (
    <>
      <Card className="border-red-200 dark:border-red-900">
        <CardHeader>
          <CardTitle>Excluir empresa</CardTitle>
          <CardDescription>
            Apaga a empresa definitivamente, com funcionários, documentos gerados e o acesso dela ao sistema.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" className="text-body-sm" onClick={() => setAberto(true)}>
            Excluir empresa
          </Button>
        </CardContent>
      </Card>

      <AnimatePresence>
        {aberto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={fechar}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${idCampo}-titulo`}
              initial={reduzMovimento ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
              animate={reduzMovimento ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={reduzMovimento ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.key === "Escape" && fechar()}
              className="w-full max-w-md space-y-4 rounded-pa-lg border border-border bg-surface p-6 shadow-pa-lg"
            >
              <h2 id={`${idCampo}-titulo`} className="text-h3 text-ink">
                Excluir {razaoSocial}?
              </h2>
              <div className="space-y-2 text-body-sm text-ink">
                <p>Isto não pode ser desfeito. Será apagado:</p>
                <ul className="list-inside list-disc text-ink-muted">
                  <li>{funcionarios} funcionário(s)</li>
                  <li>{documentosGerados} documento(s) gerado(s), com os arquivos</li>
                  <li>os documentos enviados só para esta empresa</li>
                  <li>{logins} login(s) da empresa, que perdem o acesso</li>
                </ul>
                <p className="text-ink-muted">Os documentos da biblioteca continuam disponíveis para as outras empresas.</p>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={idCampo} className="text-label text-ink">
                  Para confirmar, digite a razão social:
                </label>
                <p className="select-all text-caption font-medium text-ink-muted">{razaoSocial}</p>
                <input
                  id={idCampo}
                  value={confirmacao}
                  onChange={(e) => setConfirmacao(e.target.value)}
                  autoComplete="off"
                  autoFocus
                  className="rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
                />
              </div>
              {erro && (
                <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                  {erro}
                </p>
              )}
              <div className="flex justify-end gap-3">
                <Button variant="secondary" className="text-body-sm" onClick={fechar} disabled={excluindo}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  className="text-body-sm"
                  onClick={excluir}
                  disabled={!confere}
                  loading={excluindo}
                >
                  {excluindo ? "Excluindo..." : "Excluir definitivamente"}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
