const PERGUNTAS = [
  {
    p: "A PACTA fornece os modelos de documento?",
    r: "Não. Os modelos são os da sua empresa, elaborados pela assessoria jurídica que a atende. A PACTA recebe esses arquivos e os deixa prontos para serem preenchidos automaticamente. Cada empresa vê só os seus.",
  },
  {
    p: "Serve só para documentos trabalhistas?",
    r: "Não. Também para os contratos com clientes e prestadores de serviço, com vigência, renovação e reajuste acompanhados. Cada empresa usa o que contratar.",
  },
  {
    p: "Preciso entender de direito para usar?",
    r: "Não. O DP informa os dados do funcionário e escolhe qual documento gerar; o texto já vem pronto no modelo.",
  },
  {
    p: "Dá para gerar para vários funcionários de uma vez?",
    r: "Sim. Você escolhe o documento e marca todos, um setor, um cargo ou só algumas pessoas. Sai um arquivo por funcionário, e dá para baixar tudo num .zip.",
  },
  {
    p: "Os funcionários precisam acessar a PACTA?",
    r: "Não. Só o DP ou o RH da empresa acessa. Os documentos são baixados em Word para impressão e assinatura.",
  },
  {
    p: "Como ficam os dados dos funcionários?",
    r: "Cada empresa acessa só os próprios dados, com login individual. O tratamento segue a LGPD.",
  },
  {
    p: "Como começar?",
    r: "Converse pelo WhatsApp. Explicamos o funcionamento e como os modelos da sua empresa entram na PACTA.",
  },
];

export function SecaoFaq() {
  return (
    <section id="duvidas" className="scroll-mt-16 border-t-[3px] border-[var(--pt-tinta)]">
      <div className="grade-12 mx-auto max-w-[1240px] gap-y-10 px-5 py-20 sm:px-10 sm:py-28">
        <h2 className="col-span-12 text-[clamp(2rem,4vw,3rem)] font-extrabold leading-none tracking-[-0.03em] lg:col-span-4">
          Dúvidas
        </h2>
        <div className="col-span-12 border-b border-[var(--pt-linha)] lg:col-span-8">
          {PERGUNTAS.map((item) => (
            <details key={item.p} className="group border-t border-[var(--pt-linha)] py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold">
                {item.p}
                <span
                  aria-hidden="true"
                  className="shrink-0 text-2xl leading-none text-[var(--pt-salvia)] transition-transform duration-200 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-[62ch] text-[var(--pt-tinta-suave)]">{item.r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
