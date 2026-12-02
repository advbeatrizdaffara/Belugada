"use client";

import { useState } from "react";

interface Dependente {
  nome: string;
  parentesco: string;
  dataNascimento: string;
}

const VAZIO = {
  rg: "",
  dataNascimento: "",
  estadoCivil: "",
  nacionalidade: "",
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  telefone: "",
  email: "",
  ctpsNumero: "",
  ctpsSerie: "",
  pisNis: "",
};

type Campo = keyof typeof VAZIO;

function Campo({
  id,
  rotulo,
  valor,
  onChange,
  erro,
  tipo = "text",
  ajuda,
  autoComplete,
  inputMode,
}: {
  id: Campo;
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  erro?: string;
  tipo?: string;
  ajuda?: string;
  autoComplete?: string;
  inputMode?: "numeric" | "tel" | "email" | "text";
}) {
  const idErro = `${id}-erro`;
  return (
    <div>
      <label htmlFor={id} className="label">
        {rotulo}
      </label>
      <input
        id={id}
        type={tipo}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={!!erro}
        aria-describedby={erro ? idErro : ajuda ? `${id}-ajuda` : undefined}
        className="input"
      />
      {ajuda && !erro && (
        <p id={`${id}-ajuda`} className="mt-1 text-xs text-[var(--ai-tinta-suave)]">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={idErro} className="mt-1 text-xs text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}

export function FormPreCadastro({ token }: { token: string }) {
  const [dados, setDados] = useState(VAZIO);
  const [dependentes, setDependentes] = useState<Dependente[]>([]);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);

  const set = (campo: Campo) => (v: string) => setDados((d) => ({ ...d, [campo]: v }));

  async function buscarCep() {
    const limpo = dados.cep.replace(/\D/g, "");
    if (limpo.length !== 8) return setErros((e) => ({ ...e, cep: "CEP deve ter 8 dígitos." }));
    setBuscandoCep(true);
    const res = await fetch(`/api/cep/${limpo}`).catch(() => null);
    setBuscandoCep(false);
    if (!res?.ok) return setErros((e) => ({ ...e, cep: "CEP não encontrado. Preencha o endereço à mão." }));
    const c = await res.json();
    setErros((atual) => {
      const resto = { ...atual };
      delete resto.cep;
      return resto;
    });
    setDados((d) => ({ ...d, logradouro: c.logradouro || d.logradouro, bairro: c.bairro || d.bairro, cidade: c.localidade || d.cidade, uf: c.uf || d.uf }));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setErros({});
    setEnviando(true);
    const res = await fetch(`/api/pre-cadastro/${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...dados, dependentes }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnviando(false);
    if (!res?.ok) {
      setErros(data?.campos ?? {});
      setErro(data?.error || "Não foi possível enviar. Confira sua conexão e tente de novo.");
      return;
    }
    setEnviado(true);
    window.scrollTo({ top: 0 });
  }

  if (enviado) {
    return (
      <div className="card mt-8" role="status">
        <h2 className="text-xl font-extrabold">Dados enviados. Obrigado!</h2>
        <p className="mt-2 text-sm text-[var(--ai-tinta-suave)]">
          O RH vai conferir e salvar no seu cadastro. Você já pode fechar esta página.
        </p>
      </div>
    );
  }

  const secao = "card space-y-4";
  const titulo = "text-lg font-extrabold tracking-[-0.01em]";

  return (
    <form onSubmit={enviar} noValidate className="mt-8 space-y-6">
      <section className={secao} aria-labelledby="sec-pessoais">
        <h2 id="sec-pessoais" className={titulo}>
          Dados pessoais
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="dataNascimento" rotulo="Data de nascimento" tipo="date" valor={dados.dataNascimento} onChange={set("dataNascimento")} erro={erros.dataNascimento} autoComplete="bday" />
          <div>
            <label htmlFor="estadoCivil" className="label">
              Estado civil
            </label>
            <select id="estadoCivil" value={dados.estadoCivil} onChange={(e) => set("estadoCivil")(e.target.value)} className="input">
              <option value="">Selecione</option>
              <option value="SOLTEIRO">Solteiro(a)</option>
              <option value="CASADO">Casado(a)</option>
              <option value="DIVORCIADO">Divorciado(a)</option>
              <option value="VIUVO">Viúvo(a)</option>
            </select>
          </div>
          <Campo id="nacionalidade" rotulo="Nacionalidade" valor={dados.nacionalidade} onChange={set("nacionalidade")} erro={erros.nacionalidade} />
        </div>
      </section>

      <section className={secao} aria-labelledby="sec-documentos">
        <h2 id="sec-documentos" className={titulo}>
          Documentos
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="rg" rotulo="RG" valor={dados.rg} onChange={set("rg")} erro={erros.rg} />
          <Campo id="pisNis" rotulo="PIS/NIS" valor={dados.pisNis} onChange={set("pisNis")} erro={erros.pisNis} inputMode="numeric" ajuda="Está no app Carteira de Trabalho Digital." />
          <Campo id="ctpsNumero" rotulo="Carteira de trabalho — número" valor={dados.ctpsNumero} onChange={set("ctpsNumero")} erro={erros.ctpsNumero} />
          <Campo id="ctpsSerie" rotulo="Carteira de trabalho — série" valor={dados.ctpsSerie} onChange={set("ctpsSerie")} erro={erros.ctpsSerie} />
        </div>
      </section>

      <section className={secao} aria-labelledby="sec-endereco">
        <h2 id="sec-endereco" className={titulo}>
          Endereço
        </h2>
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Campo id="cep" rotulo="CEP" valor={dados.cep} onChange={set("cep")} erro={erros.cep} inputMode="numeric" autoComplete="postal-code" />
          </div>
          <button type="button" onClick={buscarCep} disabled={buscandoCep} className="btn-secondary mb-[1px] h-[38px]">
            {buscandoCep ? "Buscando..." : "Buscar"}
          </button>
        </div>
        <Campo id="logradouro" rotulo="Rua / avenida" valor={dados.logradouro} onChange={set("logradouro")} erro={erros.logradouro} autoComplete="address-line1" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo id="numero" rotulo="Número" valor={dados.numero} onChange={set("numero")} erro={erros.numero} />
          <div className="sm:col-span-2">
            <Campo id="complemento" rotulo="Complemento" valor={dados.complemento} onChange={set("complemento")} erro={erros.complemento} autoComplete="address-line2" />
          </div>
          <Campo id="bairro" rotulo="Bairro" valor={dados.bairro} onChange={set("bairro")} erro={erros.bairro} />
          <Campo id="cidade" rotulo="Cidade" valor={dados.cidade} onChange={set("cidade")} erro={erros.cidade} autoComplete="address-level2" />
          <Campo id="uf" rotulo="UF" valor={dados.uf} onChange={set("uf")} erro={erros.uf} autoComplete="address-level1" />
        </div>
      </section>

      <section className={secao} aria-labelledby="sec-contato">
        <h2 id="sec-contato" className={titulo}>
          Contato
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="telefone" rotulo="Celular com DDD" valor={dados.telefone} onChange={set("telefone")} erro={erros.telefone} tipo="tel" inputMode="tel" autoComplete="tel" />
          <Campo id="email" rotulo="E-mail" valor={dados.email} onChange={set("email")} erro={erros.email} tipo="email" inputMode="email" autoComplete="email" />
        </div>
      </section>

      <section className={secao} aria-labelledby="sec-dependentes">
        <div className="flex items-center justify-between gap-3">
          <h2 id="sec-dependentes" className={titulo}>
            Dependentes
          </h2>
          <button
            type="button"
            onClick={() => setDependentes((d) => [...d, { nome: "", parentesco: "", dataNascimento: "" }])}
            className="link-acao text-sm font-semibold"
          >
            + Adicionar dependente
          </button>
        </div>
        {dependentes.length === 0 && <p className="text-sm text-[var(--ai-tinta-suave)]">Sem dependentes? Pode pular esta parte.</p>}
        {dependentes.map((dep, i) => (
          <fieldset key={i} className="grid gap-3 border-t border-[var(--ai-linha)] pt-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
            <legend className="sr-only">Dependente {i + 1}</legend>
            {(["nome", "parentesco", "dataNascimento"] as const).map((campo) => (
              <div key={campo}>
                <label htmlFor={`dep-${i}-${campo}`} className="label">
                  {campo === "nome" ? "Nome" : campo === "parentesco" ? "Parentesco" : "Nascimento"}
                </label>
                <input
                  id={`dep-${i}-${campo}`}
                  type={campo === "dataNascimento" ? "date" : "text"}
                  value={dep[campo]}
                  onChange={(e) => setDependentes((lista) => lista.map((d, j) => (j === i ? { ...d, [campo]: e.target.value } : d)))}
                  className="input"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => setDependentes((lista) => lista.filter((_, j) => j !== i))}
              className="h-[38px] text-sm font-semibold text-red-600 hover:underline"
              aria-label={`Remover dependente ${i + 1}`}
            >
              Remover
            </button>
          </fieldset>
        ))}
      </section>

      {erro && (
        <p role="alert" className="text-sm text-red-600">
          {erro}
        </p>
      )}
      <button type="submit" disabled={enviando} className="btn-primary w-full py-3 text-base">
        {enviando ? "Enviando..." : "Enviar meus dados"}
      </button>
    </form>
  );
}
