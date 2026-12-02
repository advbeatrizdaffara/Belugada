import { LINK_WHATSAPP } from "./HeaderPacta";

export function SecaoContato() {
  return (
    <section className="bg-[var(--pt-tinta)] text-[var(--pt-papel)]">
      <div className="grade-12 mx-auto max-w-[1240px] items-end gap-y-8 px-5 py-20 sm:px-10 sm:py-28">
        <h2 className="col-span-12 text-balance text-[clamp(2.4rem,5.5vw,4.4rem)] font-extrabold leading-[0.95] tracking-[-0.04em] lg:col-span-8">
          Quer ver a PACTA com os <span className="text-[var(--pt-salvia-clara)]">documentos da sua empresa</span>?
        </h2>
        <div className="col-span-12 lg:col-span-4">
          <p className="max-w-[40ch] text-[var(--pt-salvia-clara-texto)]">
            Converse pelo WhatsApp: mostramos o funcionamento com um exemplo e tiramos as dúvidas.
          </p>
          <a
            href={LINK_WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-block bg-[var(--pt-salvia-clara)] px-5 py-3.5 font-semibold text-[var(--pt-tinta)] transition-colors hover:bg-[var(--pt-papel)]"
          >
            Conversar no WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
