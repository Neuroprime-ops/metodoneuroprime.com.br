interface CaseStudy {
  name: string;
  role: string;
  organization: string;
  pillar: string;
  timeframe: string;
  before: string;
  outcome: string;
}

const CASE_STUDIES: CaseStudy[] = [
  {
    name: 'Mariana Albuquerque',
    role: 'Diretora de Produto',
    organization: 'FinTech Paulista · São Paulo',
    pillar: 'Área Profissional',
    timeframe: 'Acompanhamento de 8 semanas',
    before:
      'Adiava apresentações estratégicas para a diretoria por receio de questionamento técnico e aceitava demandas fora do escopo para evitar conflito.',
    outcome:
      'Reduziu a procrastinação em entregas críticas, conduziu a renegociação de cargo em 45 dias e estabeleceu limites claros de agenda sem desgaste emocional.',
  },
  {
    name: 'Rafael Vasconcelos',
    role: 'Arquiteto Sênior',
    organization: 'Estúdio Vértice · Belo Horizonte',
    pillar: 'Regulação Emocional',
    timeframe: 'Acompanhamento de 6 semanas',
    before:
      'Vivia em estado de hipervigilância contínua, revisando e-mails de madrugada e sentindo culpa imediata sempre que tentava descansar nos fins de semana.',
    outcome:
      'Identificou o gatilho de exigência associado ao medo de falha e recuperou a rotina de descanso contínuo com melhora mensurável na clareza de decisão.',
  },
  {
    name: 'Camila Andrade',
    role: 'Médica Pediatra',
    organization: 'Clínica Integrar · Curitiba',
    pillar: 'Relacionamentos e Vínculos',
    timeframe: 'Acompanhamento de 10 semanas',
    before:
      'Assumia integralmente o suporte emocional de familiares e parceiros, gerando ressentimento silencioso e retração sempre que precisava pedir ajuda.',
    outcome:
      'Passou a comunicar limites objetivos sem culpa, encerrando um ciclo recorrente de sobrecarga afetiva e fortalecendo a reciprocidade nos vínculos próximos.',
  },
];

export function TestimonialsSection() {
  return (
    <section id="resultados" className="py-20 lg:py-28 bg-slate-50 border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-blue-900">Evidência de Aplicação</p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight text-balance">
              Transformações observadas quando a raiz do padrão é tratada.
            </h2>
          </div>
          <p className="text-sm text-slate-500 max-w-sm">
            Relatos clínicos estruturados com foco em mudança de comportamento mensurável e autonomia cotidiana.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {CASE_STUDIES.map((study) => (
            <article
              key={study.name}
              className="rounded-xl border border-slate-200 bg-white p-7 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-blue-900">{study.pillar}</span>
                  <span aria-hidden="true">·</span>
                  <span>{study.timeframe}</span>
                </div>

                <div className="mt-5 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-400">Cenário inicial</p>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{study.before}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-900">Resultado após o protocolo</p>
                    <p className="mt-1.5 text-sm text-slate-800 leading-relaxed font-medium">{study.outcome}</p>
                  </div>
                </div>
              </div>

              <footer className="mt-6 pt-5 border-t border-slate-200">
                <p className="text-sm font-semibold text-slate-900">{study.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {study.role} · {study.organization}
                </p>
              </footer>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
