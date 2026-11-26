import { useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';

interface HeroSectionProps {
  onStartQuiz: () => void;
  onExploreMethod: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_neuroprime_sanctuary_1795508293512.jpg';

export function HeroSection({ onStartQuiz, onExploreMethod }: HeroSectionProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <section id="inicio" className="pt-10 pb-16 lg:pt-16 lg:pb-24 border-b border-slate-200 bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 2-column balanced split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium tracking-wide text-slate-500 mb-5">
                Protocolo Integrado · Investigação, Liberação e Ressignificação
              </p>

              <h1
                className="font-display font-semibold text-slate-900 tracking-tight leading-[1.12] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Identifique os padrões invisíveis que limitam suas decisões e relações.
              </h1>

              <p className="mt-6 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                O Método NeuroPrime investiga a origem de travas emocionais e comportamentais nas esferas{' '}
                <strong className="font-semibold text-slate-800">Profissional</strong>,{' '}
                <strong className="font-semibold text-slate-800">Emocional</strong> e{' '}
                <strong className="font-semibold text-slate-800">Relacionamentos</strong>, substituindo respostas de
                autodefesa por clareza prática.
              </p>
            </div>

            <div className="mt-9 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={onStartQuiz}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900 focus-visible:ring-offset-2"
              >
                <span>Fazer Mapeamento Gratuito</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onExploreMethod}
                className="inline-flex items-center justify-center px-5 py-3.5 text-sm font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Conhecer as 3 Fases
              </button>
            </div>

            <p className="mt-5 text-xs text-slate-500">
              Avaliação estruturada · 12 indicadores comportamentais · Devolutiva imediata
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative w-full h-full min-h-[280px] sm:min-h-[360px] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
              {!imageError ? (
                <img
                  src={HERO_IMAGE}
                  alt="Ambiente de consultório minimalista e iluminado do Método NeuroPrime"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-100 via-slate-200 to-slate-100 text-slate-600">
                  <Compass className="w-10 h-10 mb-3 text-blue-900" />
                  <p className="font-display text-lg font-semibold text-slate-900">Método NeuroPrime</p>
                  <p className="text-sm text-slate-600 mt-1">Investigação, Liberação e Ressignificação</p>
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/30 via-transparent to-transparent pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip directly below hero split */}
        <div className="mt-12 lg:mt-16 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">12</p>
            <p className="mt-1 text-sm font-medium text-slate-800">Dimensões Mapeadas</p>
            <p className="mt-0.5 text-xs text-slate-500">Indicadores objetivos de autossabotagem e tensão</p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">3</p>
            <p className="mt-1 text-sm font-medium text-slate-800">Pilares Integrados</p>
            <p className="mt-0.5 text-xs text-slate-500">Profissional, Emocional e Relacionamentos</p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">3 fases</p>
            <p className="mt-1 text-sm font-medium text-slate-800">Protocolo Sequencial</p>
            <p className="mt-0.5 text-xs text-slate-500">Investigação, Liberação e Ressignificação</p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">3 min</p>
            <p className="mt-1 text-sm font-medium text-slate-800">Tempo Médio</p>
            <p className="mt-0.5 text-xs text-slate-500">Relatório comparativo imediato por área</p>
          </div>
        </div>
      </div>
    </section>
  );
}
