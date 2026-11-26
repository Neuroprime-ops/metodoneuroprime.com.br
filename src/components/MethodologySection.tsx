import { useState } from 'react';
import { Layers } from 'lucide-react';

const PORTRAIT_IMAGE = '/src/assets/images/method_investigation_portrait_1795508294153.jpg';
const STILLNESS_IMAGE = '/src/assets/images/method_resignification_stillness_1795508294580.jpg';

const PHASES = [
  {
    number: '01',
    title: 'Investigação Precisa',
    subtitle: 'Mapeamento da raiz comportamental',
    description:
      'Em vez de atuar apenas sobre sintomas superficiais, investigamos os gatilhos específicos em que a mente aciona procrastinação, hipervigilância ou retração afetiva como tentativa de proteção.',
    deliverable: 'Leitura clara dos padrões que se repetem sob pressão ou exposição.',
  },
  {
    number: '02',
    title: 'Liberação Emocional',
    subtitle: 'Desarme da resposta automática de alerta',
    subtitleDetail: 'Regulação do sistema nervoso',
    description:
      'Reduzimos a carga emocional associada a memórias de cobrança, rejeição ou falha. Quando a reação fisiológica de defesa perde intensidade, o comportamento deixa de ser compulsivo.',
    deliverable: 'Diminuição da ruminação mental e da tensão antecipatória cotidiana.',
  },
  {
    number: '03',
    title: 'Ressignificação Estrutural',
    subtitle: 'Nova arquitetura de escolha e presença',
    description:
      'Consolidamos novos critérios internos de decisão e posicionamento. Você passa a sustentar limites, metas profissionais e vínculos íntimos sem depender de exaustão ou aprovação constante.',
    deliverable: 'Autonomia sustentável nas decisões de carreira, rotina e relacionamentos.',
  },
];

export function MethodologySection() {
  const [portraitError, setPortraitError] = useState(false);
  const [stillnessError, setStillnessError] = useState(false);

  return (
    <section id="metodo" className="py-20 lg:py-28 bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-blue-900">Arquitetura do Método</p>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight text-balance">
            Por que força de vontade isolada raramente dissolve bloqueios recorrentes.
          </h2>
          <p className="mt-4 text-base text-slate-600 leading-relaxed">
            Padrões limitantes operam como mecanismos de proteção aprendidos. O Método NeuroPrime organiza o processo
            terapêutico e comportamental em três etapas progressivas, evitando abordagens genéricas.
          </p>
        </div>

        {/* Editorial 3-step progression + visual anchors */}
        <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-7 divide-y divide-slate-200 border-t border-b border-slate-200">
            {PHASES.map((phase) => (
              <div key={phase.number} className="py-8 first:pt-7 last:pb-7">
                <div className="flex items-baseline gap-4">
                  <span className="font-display text-2xl font-semibold text-blue-900 tabular-nums shrink-0">
                    {phase.number}.
                  </span>
                  <div>
                    <h3 className="text-xl font-semibold text-slate-900 tracking-tight">{phase.title}</h3>
                    <p className="mt-0.5 text-sm text-slate-500">{phase.subtitle}</p>
                    <p className="mt-3 text-base text-slate-600 leading-relaxed">{phase.description}</p>
                    <p className="mt-3 text-sm font-medium text-slate-800">{phase.deliverable}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <figure className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <div className="aspect-[4/3] w-full overflow-hidden">
                {!portraitError ? (
                  <img
                    src={PORTRAIT_IMAGE}
                    alt="Mulher em momento de escuta e reflexão junto à janela iluminada"
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-100 text-slate-500">
                    <Layers className="w-8 h-8 mb-2 text-blue-900" />
                    <span className="text-sm font-medium">Investigação e Escuta Estruturada</span>
                  </div>
                )}
              </div>
              <figcaption className="px-5 py-3.5 text-xs text-slate-500 border-t border-slate-200 bg-slate-50">
                Etapa 01 · Investigação orientada por marcadores comportamentais e história emocional.
              </figcaption>
            </figure>

            <figure className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <div className="aspect-[4/3] w-full overflow-hidden">
                {!stillnessError ? (
                  <img
                    src={STILLNESS_IMAGE}
                    alt="Superfície de água serena com ondulações suaves sobre pedras minerais"
                    referrerPolicy="no-referrer"
                    onError={() => setStillnessError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-100 text-slate-500">
                    <Layers className="w-8 h-8 mb-2 text-blue-900" />
                    <span className="text-sm font-medium">Liberação e Ressignificação</span>
                  </div>
                )}
              </div>
              <figcaption className="px-5 py-3.5 text-xs text-slate-500 border-t border-slate-200 bg-slate-50">
                Etapas 02 e 03 · Regulação da reatividade interna e consolidação de novos posicionamentos.
              </figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
