export type PillarKey = 'profissional' | 'emocional' | 'relacionamentos';

export interface QuizOption {
  value: 0 | 1 | 2 | 3;
  label: string;
  description: string;
}

export interface QuizQuestion {
  id: string;
  pillar: PillarKey;
  dimension: string;
  prompt: string;
  context: string;
}

export interface PillarMeta {
  key: PillarKey;
  label: string;
  shortLabel: string;
  headline: string;
  description: string;
  manifestations: string[];
  interventionFocus: {
    investigacao: string;
    liberacao: string;
    ressignificacao: string;
  };
}

export type BlockingSeverity = 'Baixo' | 'Moderado' | 'Elevado' | 'Crítico';

export interface PillarResult {
  pillar: PillarKey;
  label: string;
  rawScore: number;
  maxScore: number;
  percentage: number;
  severity: BlockingSeverity;
}

export interface DiagnosticSummary {
  overallIndex: number;
  overallSeverity: BlockingSeverity;
  primaryPillar: PillarResult;
  secondaryPillar: PillarResult;
  pillarResults: Record<PillarKey, PillarResult>;
  orderedPillars: PillarResult[];
  profileTitle: string;
  profileDescription: string;
  immediateRecommendation: string;
  phasePlan: {
    investigacao: string;
    liberacao: string;
    ressignificacao: string;
  };
}

export const QUIZ_OPTIONS: readonly QuizOption[] = [
  {
    value: 0,
    label: 'Raramente ou nunca',
    description: 'Não percebo esse padrão no meu dia a dia atual',
  },
  {
    value: 1,
    label: 'Ocasionalmente',
    description: 'Surge apenas em momentos pontuais de maior pressão',
  },
  {
    value: 2,
    label: 'Frequentemente',
    description: 'Repete-se várias vezes por mês e exige esforço para conter',
  },
  {
    value: 3,
    label: 'Quase sempre',
    description: 'Está presente de forma recorrente e limita minhas decisões',
  },
] as const;

export const PILLAR_METADATA: Record<PillarKey, PillarMeta> = {
  profissional: {
    key: 'profissional',
    label: 'Área Profissional e Propósito',
    shortLabel: 'Profissional',
    headline: 'Teto invisível, autossabotagem executiva e hiperexigência',
    description:
      'Avalia como crenças de merecimento, medo de exposição e perfeccionismo defensivo interferem na progressão de carreira, precificação e clareza estratégica.',
    manifestations: [
      'Adiar entregas decisivas por receio de avaliação crítica',
      'Dificuldade em sustentar honorários, promoções ou protagonismo',
      'Exaustão recorrente mesmo quando resultados externos são positivos',
    ],
    interventionFocus: {
      investigacao:
        'Mapear o momento em que competência passou a ser associada a risco de rejeição ou sobrecarga de responsabilidade.',
      liberacao:
        'Desarmar a resposta fisiológica de alerta diante de visibilidade, cobrança e tomada de risco calculado.',
      ressignificacao:
        'Consolidar autonomia executiva baseada em critério próprio, separando valor pessoal de validação externa contínua.',
    },
  },
  emocional: {
    key: 'emocional',
    label: 'Regulação Emocional',
    shortLabel: 'Emocional',
    headline: 'Hipervigilância, ruminação mental e fadiga decisória',
    description:
      'Mapeia a carga de tensão antecipatória, dificuldade em desacelerar o sistema nervoso e o custo energético de manter controle constante sobre imprevistos.',
    manifestations: [
      'Sensação persistente de urgência mesmo em dias sem demandas críticas',
      'Oscilação entre hiperfoco produtivo e exaustão súbita',
      'Culpa imediata ao tentar descansar ou desconectar do trabalho',
    ],
    interventionFocus: {
      investigacao:
        'Identificar os gatilhos internos que mantêm o sistema nervoso em estado de prontidão e hipervigilância contínua.',
      liberacao:
        'Reduzir a reatividade somática associada à perda de controle, abrindo espaço real para recuperação emocional.',
      ressignificacao:
        'Substituir o ciclo de urgência artificial por presença regulada, ampliando clareza nas decisões complexas.',
    },
  },
  relacionamentos: {
    key: 'relacionamentos',
    label: 'Relacionamentos e Vínculos',
    shortLabel: 'Relacionamentos',
    headline: 'Defensividade afetiva, excesso de adaptação e limites frágeis',
    description:
      'Investiga padrões inconscientes de repetição nos vínculos íntimos e familiares, dificuldade em sustentar limites claros e receio de abandono ou invasão.',
    manifestations: [
      'Ceder além do próprio limite para evitar conflito ou afastamento',
      'Fechar-se emocionalmente quando a intimidade exige vulnerabilidade',
      'Atrair dinâmicas em que você assume sozinho o peso emocional da relação',
    ],
    interventionFocus: {
      investigacao:
        'Reconhecer os acordos silenciosos e lealdades afetivas que orientam suas escolhas e reações nos vínculos.',
      liberacao:
        'Dissolver o medo automático de desagradar ou perder conexão ao expressar necessidades reais.',
      ressignificacao:
        'Construir vínculos baseados em reciprocidade adulta, segurança interna e comunicação direta sem culpa.',
    },
  },
};

export const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  // Profissional (4)
  {
    id: 'prof_1',
    pillar: 'profissional',
    dimension: 'Procrastinação Protetora',
    prompt:
      'Quando um projeto tem alto potencial de visibilidade ou crescimento, você tende a travar ou adiar o início por receio de não entregar algo impecável?',
    context: 'Padrão de perfeccionismo defensivo na execução profissional.',
  },
  {
    id: 'prof_2',
    pillar: 'profissional',
    dimension: 'Teto de Merecimento',
    prompt:
      'Ao alcançar um novo patamar financeiro ou de reconhecimento, surge uma sensação sutil de desconforto, receio de perder ou movimento de autossabotagem?',
    context: 'Termostato interno de segurança e merecimento.',
  },
  {
    id: 'prof_3',
    pillar: 'profissional',
    dimension: 'Síndrome de Inadequação',
    prompt:
      'Mesmo diante de evidências concretas da sua competência, você sente que precisa provar seu valor o tempo todo para não ser questionado?',
    context: 'Sobrecarga por busca contínua de validação externa.',
  },
  {
    id: 'prof_4',
    pillar: 'profissional',
    dimension: 'Posicionamento e Valor',
    prompt:
      'Você evita negociações firmes, ajustes de honorários ou conversas sobre promoção por desconforto em se posicionar com autoridade?',
    context: 'Relação entre autoestima e posicionamento de mercado.',
  },
  // Emocional (4)
  {
    id: 'emo_1',
    pillar: 'emocional',
    dimension: 'Hipervigilância Mental',
    prompt:
      'Sua mente permanece acelerada antecipando problemas futuros, mesmo quando o ambiente atual está objetivamente sob controle?',
    context: 'Estado de alerta crônico no sistema nervoso autônomo.',
  },
  {
    id: 'emo_2',
    pillar: 'emocional',
    dimension: 'Culpa no Descanso',
    prompt:
      'Quando tenta pausar, tirar um fim de semana livre ou não produzir, você experimenta inquietação ou culpa como se estivesse ficando para trás?',
    context: 'Associação rígida entre valor pessoal e produtividade.',
  },
  {
    id: 'emo_3',
    pillar: 'emocional',
    dimension: 'Ruminação Pós-Conflito',
    prompt:
      'Após conversas difíceis ou erros pequenos, você revisita mentalmente o episódio por horas ou dias tentando corrigir o que disse?',
    context: 'Autoexigência punitiva e dificuldade de fechamento emocional.',
  },
  {
    id: 'emo_4',
    pillar: 'emocional',
    dimension: 'Exaustão Silenciosa',
    prompt:
      'Você percebe que sustenta uma postura funcional e resolutiva para os outros enquanto internamente sente esgotamento ou vazio?',
    context: 'Desconexão entre desempenho externo e vitalidade interna.',
  },
  // Relacionamentos (4)
  {
    id: 'rel_1',
    pillar: 'relacionamentos',
    dimension: 'Dificuldade de Limites',
    prompt:
      'Você diz "sim" para demandas afetivas ou familiares quando gostaria de dizer "não", apenas para preservar a harmonia e evitar desgaste?',
    context: 'Hiperadaptação como estratégia de manutenção de vínculo.',
  },
  {
    id: 'rel_2',
    pillar: 'relacionamentos',
    dimension: 'Defensividade na Intimidade',
    prompt:
      'Quando uma relação começa a exigir maior entrega e transparência emocional, surge impulso de se distanciar ou encontrar falhas para se proteger?',
    context: 'Mecanismo de proteção contra vulnerabilidade e rejeição.',
  },
  {
    id: 'rel_3',
    pillar: 'relacionamentos',
    dimension: 'Repetição de Dinâmicas',
    prompt:
      'Você nota que acaba ocupando sempre o mesmo papel nos vínculos — como quem cuida demais, resolve tudo ou se sente pouco correspondido?',
    context: 'Reedição inconsciente de padrões relacionais.',
  },
  {
    id: 'rel_4',
    pillar: 'relacionamentos',
    dimension: 'Leitura de Rejeição',
    prompt:
      'Pequenas mudanças de tom, silêncios ou atrasos de resposta de pessoas próximas geram imediatamente insegurança ou necessidade de reparação?',
    context: 'Sensibilidade elevada a sinais ambíguos de afastamento.',
  },
];

export type QuizAnswers = Record<string, 0 | 1 | 2 | 3>;

export function classifySeverity(percentage: number): BlockingSeverity {
  if (percentage < 25) return 'Baixo';
  if (percentage < 50) return 'Moderado';
  if (percentage < 75) return 'Elevado';
  return 'Crítico';
}

export function evaluateQuiz(answers: QuizAnswers): DiagnosticSummary {
  const missingIds = QUIZ_QUESTIONS.filter((q) => answers[q.id] === undefined).map((q) => q.id);
  if (missingIds.length > 0) {
    throw new Error(`Avaliação incompleta. Questões pendentes: ${missingIds.join(', ')}`);
  }

  const totals: Record<PillarKey, { raw: number; max: number }> = {
    profissional: { raw: 0, max: 0 },
    emocional: { raw: 0, max: 0 },
    relacionamentos: { raw: 0, max: 0 },
  };

  for (const question of QUIZ_QUESTIONS) {
    const val = answers[question.id];
    if (val < 0 || val > 3) {
      throw new Error(`Resposta inválida para a questão ${question.id}: ${val}`);
    }
    totals[question.pillar].raw += val;
    totals[question.pillar].max += 3;
  }

  const pillarOrder: PillarKey[] = ['emocional', 'profissional', 'relacionamentos'];

  const pillarResults = {} as Record<PillarKey, PillarResult>;
  for (const key of pillarOrder) {
    const { raw, max } = totals[key];
    const percentage = max > 0 ? Math.round((raw / max) * 100) : 0;
    pillarResults[key] = {
      pillar: key,
      label: PILLAR_METADATA[key].shortLabel,
      rawScore: raw,
      maxScore: max,
      percentage,
      severity: classifySeverity(percentage),
    };
  }

  const orderedPillars = [...Object.values(pillarResults)].sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    return pillarOrder.indexOf(a.pillar) - pillarOrder.indexOf(b.pillar);
  });

  const primaryPillar = orderedPillars[0];
  const secondaryPillar = orderedPillars[1];

  const totalRaw = Object.values(totals).reduce((sum, t) => sum + t.raw, 0);
  const totalMax = Object.values(totals).reduce((sum, t) => sum + t.max, 0);
  const overallIndex = totalMax > 0 ? Math.round((totalRaw / totalMax) * 100) : 0;
  const overallSeverity = classifySeverity(overallIndex);

  const primaryMeta = PILLAR_METADATA[primaryPillar.pillar];

  let profileTitle = 'Equilíbrio Funcional com Ajustes Pontuais';
  let profileDescription =
    'Seus indicadores mostram boa base de autorregulação geral, com pontos específicos de atenção que podem ser refinados preventivamente antes que se transformem em desgaste crônico.';

  if (overallIndex >= 70) {
    profileTitle = `Sobrecarga Sistêmica com Foco em ${primaryPillar.label}`;
    profileDescription = `Há uma ativação intensa e simultânea nos seus padrões de proteção, com impacto mais agudo na dimensão ${primaryMeta.label.toLowerCase()}. O custo energético atual tende a gerar fadiga silenciosa e travas em decisões importantes.`;
  } else if (overallIndex >= 45) {
    profileTitle = `Padrão Predominante na Esfera ${primaryPillar.label}`;
    profileDescription = `Embora você mantenha funcionalidade no cotidiano, existe um bloqueio recorrente concentrado na área ${primaryMeta.label.toLowerCase()}, frequentemente retroalimentado por ${secondaryPillar.label.toLowerCase()}.`;
  } else if (overallIndex >= 25) {
    profileTitle = `Sinais Iniciais de Tensão em ${primaryPillar.label}`;
    profileDescription = `Você preserva boa autonomia na maior parte das áreas, porém já apresenta sinais consistentes de desgaste na esfera ${primaryMeta.label.toLowerCase()} sob períodos de maior cobrança.`;
  }

  const immediateRecommendation =
    overallIndex >= 45
      ? `Iniciar o protocolo NeuroPrime priorizando a fase de Investigação sobre ${primaryMeta.label.toLowerCase()}, interrompendo o ciclo de compensação automática.`
      : `Realizar uma sessão de mapeamento preventivo para consolidar seus recursos atuais e neutralizar os gatilhos iniciais em ${primaryMeta.label.toLowerCase()}.`;

  return {
    overallIndex,
    overallSeverity,
    primaryPillar,
    secondaryPillar,
    pillarResults,
    orderedPillars,
    profileTitle,
    profileDescription,
    immediateRecommendation,
    phasePlan: primaryMeta.interventionFocus,
  };
}
