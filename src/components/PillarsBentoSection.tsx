import { ArrowUpRight } from 'lucide-react';
import { PILLAR_METADATA, type PillarKey } from '../lib/quizEngine';

interface PillarsBentoSectionProps {
  onSelectPillar: (pillar: PillarKey) => void;
}

export function PillarsBentoSection({ onSelectPillar }: PillarsBentoSectionProps) {
  const prof = PILLAR_METADATA.profissional;
  const emo = PILLAR_METADATA.emocional;
  const rel = PILLAR_METADATA.relacionamentos;

  return (
    <section id="areas" className="py-20 lg:py-28 bg-slate-950 text-slate-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-slate-800">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-blue-300">Três Esferas de Impacto</p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight text-balance">
              Onde os bloqueios silenciosos costumam se manifestar primeiro.
            </h2>
          </div>
          <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
            O diagnóstico avalia cada área separadamente para revelar qual dimensão está drenando mais energia hoje.
          </p>
        </div>

        {/* Asymmetric Bento Grid */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Primary wide card: Profissional */}
          <article className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900/90 p-7 sm:p-9 flex flex-col justify-between">
            <div>
              <p className="text-xs text-slate-400">
                Pilar 01 · 4 indicadores diagnósticos
              </p>
              <h3 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                {prof.label}
              </h3>
              <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-2xl">{prof.description}</p>

              <ul className="mt-7 space-y-3 border-t border-slate-800 pt-6">
                {prof.manifestations.map((item) => (
                  <li key={item} className="text-sm text-slate-300 flex items-start gap-3">
                    <span className="text-blue-400 font-semibold select-none" aria-hidden="true">
                      —
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-5 border-t border-slate-800 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-400">Foco: Autonomia e merecimento executivo</span>
              <button
                type="button"
                onClick={() => onSelectPillar('profissional')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Avaliar este pilar</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </article>

          {/* Secondary tall card: Emocional */}
          <article className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/60 p-7 sm:p-9 flex flex-col justify-between">
            <div>
              <p className="text-xs text-slate-400">
                Pilar 02 · 4 indicadores diagnósticos
              </p>
              <h3 className="mt-3 font-display text-2xl font-semibold text-white tracking-tight">
                {emo.label}
              </h3>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">{emo.description}</p>

              <ul className="mt-7 space-y-3 border-t border-slate-800 pt-6">
                {emo.manifestations.map((item) => (
                  <li key={item} className="text-sm text-slate-300 flex items-start gap-3">
                    <span className="text-blue-400 font-semibold select-none" aria-hidden="true">
                      —
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-5 border-t border-slate-800 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-400">Foco: Calma e clareza decisória</span>
              <button
                type="button"
                onClick={() => onSelectPillar('emocional')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Avaliar este pilar</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </article>

          {/* Full-width horizontal bottom bento card: Relacionamentos */}
          <article className="lg:col-span-12 rounded-xl border border-slate-800 bg-slate-900/75 p-7 sm:p-9">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6">
                <p className="text-xs text-slate-400">
                  Pilar 03 · 4 indicadores diagnósticos
                </p>
                <h3 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                  {rel.label}
                </h3>
                <p className="mt-3 text-base text-slate-300 leading-relaxed">{rel.description}</p>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <ul className="space-y-3">
                  {rel.manifestations.map((item) => (
                    <li key={item} className="text-sm text-slate-300 flex items-start gap-3">
                      <span className="text-blue-400 font-semibold select-none" aria-hidden="true">
                        —
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-400">Foco: Limites saudáveis e vínculos seguros</span>
                  <button
                    type="button"
                    onClick={() => onSelectPillar('relacionamentos')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Avaliar este pilar</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
