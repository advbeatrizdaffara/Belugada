"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "./ui/Button";
import { BuscaInput } from "./ui/BuscaInput";
import { contemBusca } from "@/lib/normalizarTexto";

export interface EmpresaAcesso {
  id: string;
  nome: string;
  razaoSocial: string;
}

const CLASSE_CAIXA = "h-4.5 w-4.5 shrink-0 accent-salvia-600";
const CLASSE_OPCAO = "flex cursor-pointer items-center gap-3 border-b border-border px-3 py-2.5 text-body-sm text-ink last:border-b-0";

/**
 * Janela para escolher as empresas que têm acesso a modelos da biblioteca.
 * Com um modelo, mostra quem já tem e permite desmarcar; com vários, só libera.
 */
export function LiberarEmpresasModal({
  titulo,
  empresas,
  comAcesso,
  editando,
  aoSalvar,
  aoFechar,
}: {
  titulo: string;
  empresas: EmpresaAcesso[];
  /** Quem já tem acesso (só quando `editando`). */
  comAcesso: string[];
  /** true = um modelo só: desmarcar retira o acesso. */
  editando: boolean;
  /** Devolve a mensagem de erro, ou null se salvou. */
  aoSalvar: (adicionar: string[], remover: string[]) => Promise<string | null>;
  aoFechar: () => void;
}) {
  const idTitulo = useId();
  const janela = useRef<HTMLDialogElement>(null);
  const [marcadas, setMarcadas] = useState(() => new Set(comAcesso));
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!janela.current?.open) janela.current?.showModal();
  }, []);

  const visiveis = empresas.filter((e) => contemBusca(`${e.nome} ${e.razaoSocial}`, busca));
  const todasMarcadas = visiveis.length > 0 && visiveis.every((e) => marcadas.has(e.id));

  function marcar(ids: string[], marcar: boolean) {
    setErro("");
    setMarcadas((atual) => {
      const novo = new Set(atual);
      for (const id of ids) {
        if (marcar) novo.add(id);
        else novo.delete(id);
      }
      return novo;
    });
  }

  async function salvar() {
    setSalvando(true);
    const adicionar = [...marcadas].filter((id) => !comAcesso.includes(id));
    const remover = comAcesso.filter((id) => !marcadas.has(id));
    const falha = await aoSalvar(adicionar, remover);
    setSalvando(false);
    if (falha) setErro(falha);
  }

  return (
    <dialog
      ref={janela}
      aria-labelledby={idTitulo}
      onClose={aoFechar}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] border border-border bg-surface p-5 text-ink backdrop:bg-black/50"
    >
      <h2 id={idTitulo} className="text-h3 text-ink">
        {titulo}
      </h2>
      <p className="mt-1 text-body-sm text-ink-muted">
        {editando ? "Marque quem tem acesso. Desmarcar tira o acesso." : "Escolha as empresas. Quem já tinha acesso continua tendo."}
      </p>

      <BuscaInput value={busca} onChange={setBusca} placeholder="Buscar empresa..." aria-label="Buscar empresa" className="mt-3" />

      <div className="mt-2 max-h-72 overflow-y-auto border border-border">
        {visiveis.length === 0 ? (
          <p className="px-3 py-6 text-center text-body-sm text-ink-muted">Nenhuma empresa encontrada.</p>
        ) : (
          <>
            <label className={`${CLASSE_OPCAO} font-semibold`}>
              <input
                type="checkbox"
                className={CLASSE_CAIXA}
                checked={todasMarcadas}
                onChange={(e) =>
                  marcar(
                    visiveis.map((v) => v.id),
                    e.target.checked
                  )
                }
              />
              Marcar todas
            </label>
            {visiveis.map((e) => (
              <label key={e.id} className={CLASSE_OPCAO}>
                <input
                  type="checkbox"
                  className={CLASSE_CAIXA}
                  checked={marcadas.has(e.id)}
                  onChange={(ev) => marcar([e.id], ev.target.checked)}
                />
                <span className="min-w-0">
                  {e.nome}
                  {e.razaoSocial !== e.nome && <span className="block text-caption text-ink-muted">{e.razaoSocial}</span>}
                </span>
              </label>
            ))}
          </>
        )}
      </div>

      {erro && (
        <p role="alert" className="mt-2 text-caption text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" className="text-body-sm" onClick={aoFechar} disabled={salvando}>
          Cancelar
        </Button>
        <Button className="text-body-sm" onClick={salvar} loading={salvando} disabled={!editando && marcadas.size === 0}>
          {editando ? "Salvar" : "Liberar"}
        </Button>
      </div>
    </dialog>
  );
}
