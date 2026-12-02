"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export interface DiferencaPreCadastro {
  rotulo: string;
  atual: string;
  enviado: string;
}

interface Props {
  funcionarioId: string;
  primeiroNome: string;
  telefone: string | null;
  /** Último convite: "ABERTO" ainda vale; "RESPONDIDO" aguarda revisão. */
  situacao: { status: "ABERTO"; expiraEm: string } | { status: "RESPONDIDO"; respondidoEm: string; diferencas: DiferencaPreCadastro[]; dependentes: number } | null;
}

function linkWhatsapp(telefone: string | null, mensagem: string): string {
  const digitos = (telefone ?? "").replace(/\D/g, "");
  const numero = digitos.length >= 10 ? (digitos.startsWith("55") ? digitos : `55${digitos}`) : "";
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

export function PreCadastroCard({ funcionarioId, primeiroNome, telefone, situacao }: Props) {
  const router = useRouter();
  const [gerado, setGerado] = useState<{ link: string; expiraEm: string } | null>(null);
  const [carregando, setCarregando] = useState<"gerar" | "aprovar" | "recusar" | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState("");
  const base = `/api/empresa/funcionarios/${funcionarioId}/pre-cadastro`;

  async function gerar() {
    setErro("");
    setCarregando("gerar");
    const res = await fetch(base, { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setCarregando(null);
    if (!res?.ok) return setErro(data?.error || "Não foi possível gerar o link.");
    setGerado(data);
    setCopiado(false);
  }

  async function decidir(acao: "aprovar" | "recusar") {
    if (acao === "recusar" && !confirm("Recusar o que foi enviado? Nada muda no cadastro.")) return;
    setErro("");
    setCarregando(acao);
    const res = await fetch(base, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acao }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setCarregando(null);
    if (!res?.ok) return setErro(data?.error || "Não foi possível concluir. Tente de novo.");
    router.refresh();
  }

  async function copiar() {
    if (!gerado) return;
    await navigator.clipboard.writeText(gerado.link).catch(() => null);
    setCopiado(true);
  }

  const validade = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const mensagem = gerado
    ? `Olá, ${primeiroNome}! Para completar seu cadastro na empresa, preencha seus dados neste link (vale até ${validade(gerado.expiraEm)}): ${gerado.link}`
    : "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pré-cadastro pelo funcionário</CardTitle>
        <CardDescription>
          Mande um link para {primeiroNome} completar os próprios dados. Nada entra no cadastro antes de você aprovar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {situacao?.status === "RESPONDIDO" && !gerado ? (
          <>
            <p className="text-body-sm text-ink">
              <strong className="font-semibold">{primeiroNome} enviou os dados em {situacao.respondidoEm}.</strong> Confira o que muda:
            </p>
            {situacao.diferencas.length === 0 && situacao.dependentes === 0 ? (
              <p className="text-body-sm text-ink-muted">Nada novo: o que foi enviado já está igual ao cadastro.</p>
            ) : (
              <div className="overflow-x-auto border border-border">
                <table className="w-full text-left text-body-sm">
                  <thead className="bg-surface-alt text-caption uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Campo</th>
                      <th className="px-3 py-2 font-semibold">Hoje</th>
                      <th className="px-3 py-2 font-semibold">Enviado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {situacao.diferencas.map((d) => (
                      <tr key={d.rotulo} className="border-t border-border">
                        <td className="px-3 py-2 text-ink-muted">{d.rotulo}</td>
                        <td className="px-3 py-2 text-ink-muted">{d.atual || "—"}</td>
                        <td className="px-3 py-2 font-semibold text-ink">{d.enviado}</td>
                      </tr>
                    ))}
                    {situacao.dependentes > 0 && (
                      <tr className="border-t border-border">
                        <td className="px-3 py-2 text-ink-muted">Dependentes</td>
                        <td className="px-3 py-2 text-ink-muted">—</td>
                        <td className="px-3 py-2 font-semibold text-ink">{situacao.dependentes} informado(s)</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-caption text-ink-muted">Ao aprovar, só os campos preenchidos são gravados; os vazios não apagam nada.</p>
            <div className="flex flex-wrap gap-3">
              <Button className="text-body-sm" onClick={() => decidir("aprovar")} loading={carregando === "aprovar"} disabled={!!carregando}>
                Aprovar e salvar no cadastro
              </Button>
              <Button variant="secondary" className="text-body-sm" onClick={() => decidir("recusar")} loading={carregando === "recusar"} disabled={!!carregando}>
                Recusar
              </Button>
            </div>
          </>
        ) : gerado ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <input
                readOnly
                value={gerado.link}
                aria-label="Link de pré-cadastro"
                onFocus={(e) => e.currentTarget.select()}
                className="input min-w-0 flex-1 font-mono text-caption"
              />
              <Button variant="secondary" className="text-body-sm" onClick={copiar}>
                {copiado ? "Copiado" : "Copiar link"}
              </Button>
              <a
                href={linkWhatsapp(telefone, mensagem)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center bg-primary px-4 py-2 text-body font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                Enviar pelo WhatsApp
              </a>
            </div>
            <p className="text-caption text-ink-muted">
              Vale até {validade(gerado.expiraEm)} e só para uma resposta. {telefone ? "" : "Sem celular no cadastro: o WhatsApp abre para você escolher o contato. "}
              Por segurança o link não fica salvo; se perder, gere outro.
            </p>
          </>
        ) : (
          <>
            {situacao?.status === "ABERTO" && (
              <p className="text-body-sm text-ink-muted">
                Já existe um link enviado, válido até {validade(situacao.expiraEm)}. Gerar outro cancela o anterior.
              </p>
            )}
            <Button className="text-body-sm" onClick={gerar} loading={carregando === "gerar"}>
              {situacao?.status === "ABERTO" ? "Gerar novo link" : "Gerar link de pré-cadastro"}
            </Button>
          </>
        )}
        {erro && (
          <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
            {erro}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
