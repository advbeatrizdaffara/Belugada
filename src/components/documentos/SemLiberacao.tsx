/** Aviso ao admin: o documento é da biblioteca e não está liberado para a empresa. */
export function SemLiberacao({ liberado }: { liberado: boolean }) {
  if (liberado) return null;
  return <span className="text-caption text-ink-muted">· Não liberado para a empresa</span>;
}
