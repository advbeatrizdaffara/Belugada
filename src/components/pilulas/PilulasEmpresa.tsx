"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DIAS_SEMANA, LIMITE_TEXTO_PILULA } from "@/lib/pilulasRotulos";

export interface PilulaItem {
  id: string;
  texto: string;
  ativa: boolean;
  usadaNoCiclo: boolean;
}

export interface EnvioItem {
  id: string;
  dia: string; // já formatado
  texto: string;
  destinatarios: number;
  falhas: number;
}

interface Props {
  empresaId: string;
  config: { ativo: boolean; frequencia: "DIARIA" | "SEMANAL"; diaSemana: number; hora: number };
  pilulas: PilulaItem[];
  envios: EnvioItem[];
  recebem: number;
  semEmail: number;
  dominioConfigurado: boolean;
}

function Mensagem({ m }: { m: { tipo: "ok" | "erro"; texto: string } | null }) {
  if (!m) return null;
  return (
    <p
      role={m.tipo === "erro" ? "alert" : "status"}
      className={`text-body-sm ${m.tipo === "erro" ? "text-red-600 dark:text-red-400" : "text-green-700 dark:text-green-400"}`}
    >
      {m.texto}
    </p>
  );
}

function LinhaPilula({ empresaId, p, aoTestar }: { empresaId: string; p: PilulaItem; aoTestar: (id: string) => void }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(p.texto);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const url = `/api/admin/empresas/${empresaId}/pilulas/${p.id}`;

  async function enviar(metodo: "PATCH" | "DELETE", corpo?: object) {
    setOcupado(true);
    setErro("");
    const res = await fetch(url, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setOcupado(false);
    if (!res?.ok) return setErro(data?.error || "Não foi possível salvar.");
    setEditando(false);
    router.refresh();
  }

  return (
    <li className={`space-y-2 py-3 ${p.ativa ? "" : "opacity-60"}`}>
      {editando ? (
        <>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            maxLength={LIMITE_TEXTO_PILULA}
            aria-label="Texto da pílula"
            className="input resize-y"
          />
          <div className="flex gap-2">
            <Button className="text-body-sm" onClick={() => enviar("PATCH", { texto })} loading={ocupado}>
              Salvar
            </Button>
            <Button variant="ghost" className="text-body-sm" onClick={() => { setEditando(false); setTexto(p.texto); }}>
              Cancelar
            </Button>
          </div>
        </>
      ) : (
        <p className="whitespace-pre-line text-body-sm text-ink">{p.texto}</p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
        <span className="text-ink-muted">
          {!p.ativa ? "Pausada" : p.usadaNoCiclo ? "Já saiu neste ciclo" : "Ainda não saiu neste ciclo"}
        </span>
        {!editando && (
          <>
            <button onClick={() => setEditando(true)} className="font-semibold text-salvia-600 hover:underline dark:text-salvia-300">
              Editar
            </button>
            <button onClick={() => enviar("PATCH", { ativa: !p.ativa })} disabled={ocupado} className="font-semibold text-salvia-600 hover:underline dark:text-salvia-300">
              {p.ativa ? "Pausar" : "Reativar"}
            </button>
            <button onClick={() => aoTestar(p.id)} className="font-semibold text-salvia-600 hover:underline dark:text-salvia-300">
              Testar no meu e-mail
            </button>
            <button
              onClick={() => confirm("Apagar esta pílula?") && enviar("DELETE")}
              disabled={ocupado}
              className="font-semibold text-red-600 hover:underline dark:text-red-400"
            >
              Apagar
            </button>
          </>
        )}
      </div>
      {erro && <p className="text-caption text-red-600 dark:text-red-400">{erro}</p>}
    </li>
  );
}

export function PilulasEmpresa({ empresaId, config, pilulas, envios, recebem, semEmail, dominioConfigurado }: Props) {
  const router = useRouter();
  const [agenda, setAgenda] = useState(config);
  const [salvandoAgenda, setSalvandoAgenda] = useState(false);
  const [msgAgenda, setMsgAgenda] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [novas, setNovas] = useState("");
  const [adicionando, setAdicionando] = useState(false);
  const [msgNovas, setMsgNovas] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [msgTeste, setMsgTeste] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const base = `/api/admin/empresas/${empresaId}/pilulas`;
  const linhas = novas.split("\n").map((l) => l.trim()).filter(Boolean);
  const ativas = pilulas.filter((p) => p.ativa).length;

  async function salvarAgenda(proxima = agenda) {
    setSalvandoAgenda(true);
    setMsgAgenda(null);
    const res = await fetch(base, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(proxima) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSalvandoAgenda(false);
    if (!res?.ok) {
      setAgenda(config);
      return setMsgAgenda({ tipo: "erro", texto: data?.error || "Não foi possível salvar a agenda." });
    }
    setMsgAgenda({ tipo: "ok", texto: proxima.ativo ? "Agenda salva. O envio está ligado." : "Agenda salva. O envio está desligado." });
    router.refresh();
  }

  async function adicionar() {
    setAdicionando(true);
    setMsgNovas(null);
    const res = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ textos: linhas }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setAdicionando(false);
    if (!res?.ok) return setMsgNovas({ tipo: "erro", texto: data?.error || "Não foi possível adicionar." });
    setNovas("");
    setMsgNovas({ tipo: "ok", texto: `${data.criadas} pílula(s) adicionada(s).` });
    router.refresh();
  }

  async function testar(pilulaId: string) {
    setMsgTeste(null);
    const res = await fetch(`${base}/teste`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pilulaId }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setMsgTeste(res?.ok ? { tipo: "ok", texto: `Teste enviado para ${data.para}.` } : { tipo: "erro", texto: data?.error || "Não foi possível enviar o teste." });
  }

  return (
    <div className="space-y-6">
      {!dominioConfigurado && (
        <p className="border border-amber-300 bg-amber-50 p-4 text-body-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
          Os e-mails ainda saem do remetente de teste e só chegam ao dono da conta do Resend. Os envios aos funcionários
          começam a chegar quando o domínio próprio for verificado e configurado em EMAIL_REMETENTE.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Agenda de envio</CardTitle>
          <CardDescription>
            A mesma pílula vai para todos os funcionários CLT ativos com e-mail (nunca para clientes ou prestadores): hoje são {recebem}
            {semEmail > 0 && ` (${semEmail} sem e-mail no cadastro não recebem)`}. Sorteio sem repetir até todas saírem.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <input
              id="pilulas-ativo"
              type="checkbox"
              checked={agenda.ativo}
              onChange={(e) => setAgenda((a) => ({ ...a, ativo: e.target.checked }))}
              className="h-4 w-4 accent-salvia-600"
            />
            <label htmlFor="pilulas-ativo" className="text-body font-semibold text-ink">
              Envio ligado
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="pilulas-frequencia" className="label">
                Frequência
              </label>
              <select
                id="pilulas-frequencia"
                value={agenda.frequencia}
                onChange={(e) => setAgenda((a) => ({ ...a, frequencia: e.target.value as "DIARIA" | "SEMANAL" }))}
                className="input"
              >
                <option value="SEMANAL">Uma vez por semana</option>
                <option value="DIARIA">Todo dia</option>
              </select>
            </div>
            {agenda.frequencia === "SEMANAL" && (
              <div>
                <label htmlFor="pilulas-dia" className="label">
                  Dia
                </label>
                <select
                  id="pilulas-dia"
                  value={agenda.diaSemana}
                  onChange={(e) => setAgenda((a) => ({ ...a, diaSemana: Number(e.target.value) }))}
                  className="input"
                >
                  {DIAS_SEMANA.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="pilulas-hora" className="label">
                Horário (Brasília)
              </label>
              <select id="pilulas-hora" value={agenda.hora} onChange={(e) => setAgenda((a) => ({ ...a, hora: Number(e.target.value) }))} className="input">
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}h
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-caption text-ink-muted">
            O envio sai na primeira verificação depois do horário (de hora em hora), no máximo uma vez por dia.
          </p>
          <Button className="text-body-sm" onClick={() => salvarAgenda()} loading={salvandoAgenda}>
            Salvar agenda
          </Button>
          <Mensagem m={msgAgenda} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pílulas</CardTitle>
          <CardDescription>
            {pilulas.length === 0
              ? "Nenhuma pílula ainda. Cole a lista revisada abaixo."
              : `${ativas} ativa(s) de ${pilulas.length}. Pausadas não saem no sorteio.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label htmlFor="pilulas-novas" className="label">
              Adicionar pílulas (uma por linha)
            </label>
            <textarea
              id="pilulas-novas"
              value={novas}
              onChange={(e) => setNovas(e.target.value)}
              rows={5}
              placeholder={"O uniforme é obrigatório durante todo o expediente.\nAtrasos devem ser avisados ao gestor antes do início do turno."}
              className="input resize-y"
            />
            <p className="mt-1 text-caption text-ink-muted">
              Até {LIMITE_TEXTO_PILULA} caracteres cada. {linhas.length > 0 && `${linhas.length} pílula(s) para adicionar.`}
            </p>
          </div>
          <Button className="text-body-sm" onClick={adicionar} disabled={linhas.length === 0} loading={adicionando}>
            Adicionar
          </Button>
          <Mensagem m={msgNovas} />
          <Mensagem m={msgTeste} />
          {pilulas.length > 0 && (
            <ul className="divide-y divide-border border-t border-border">
              {pilulas.map((p) => (
                <LinhaPilula key={`${p.id}-${p.texto}-${p.ativa}`} empresaId={empresaId} p={p} aoTestar={testar} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Histórico de envios</CardTitle>
          <CardDescription>{envios.length === 0 ? "Nenhum envio ainda." : "Os envios mais recentes."}</CardDescription>
        </CardHeader>
        {envios.length > 0 && (
          <CardContent>
            <ul className="divide-y divide-border border-t border-border">
              {envios.map((e) => (
                <li key={e.id} className="flex flex-wrap gap-x-4 gap-y-1 py-3 text-body-sm">
                  <span className="w-24 shrink-0 text-ink-muted">{e.dia}</span>
                  <span className="min-w-0 flex-1 text-ink">{e.texto}</span>
                  <span className="shrink-0 text-caption text-ink-muted">
                    {e.destinatarios} destinatário(s){e.falhas > 0 && ` · ${e.falhas} falha(s)`}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
