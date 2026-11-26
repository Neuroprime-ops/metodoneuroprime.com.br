import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, FileDown, Lock, RotateCcw } from 'lucide-react';
import {
  PILLAR_METADATA,
  QUIZ_OPTIONS,
  QUIZ_QUESTIONS,
  evaluateQuiz,
  type DiagnosticSummary,
  type PillarKey,
  type QuizAnswers,
} from '../lib/quizEngine';
import { createEventId, getGaClientId, trackEvent } from '../lib/analytics';
import type { CapturedLeadRecord } from '../lib/googleWorkspace';
import { downloadDiagnosticPdf } from '../lib/pdfReport';
import { SheetsWorkspacePanel } from './SheetsWorkspaceModal';

interface DiagnosticQuizSectionProps {
  preferredPillar: PillarKey | null;
  onClearPreferredPillar: () => void;
}

type Stage = 'questions' | 'lead_gate' | 'report';

function formatBrazilPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function getSeverityBadgeStyle(severity: string): string {
  switch (severity) {
    case 'Crítico':
      return 'text-rose-800 bg-rose-50 border-rose-200';
    case 'Elevado':
      return 'text-amber-800 bg-amber-50 border-amber-200';
    case 'Moderado':
      return 'text-blue-900 bg-blue-50 border-blue-200';
    default:
      return 'text-emerald-800 bg-emerald-50 border-emerald-200';
  }
}

export function DiagnosticQuizSection({
  preferredPillar,
  onClearPreferredPillar,
}: DiagnosticQuizSectionProps) {
  const [stage, setStage] = useState<Stage>('questions');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const [summary, setSummary] = useState<DiagnosticSummary | null>(null);

  // Lead capture form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [protocolId, setProtocolId] = useState<string | null>(null);
  const [savedLeadRecord, setSavedLeadRecord] = useState<CapturedLeadRecord | null>(null);
  const [pdfDownloaded, setPdfDownloaded] = useState(false);

  // Jump to first question of preferred pillar if triggered from PillarsBentoSection
  useEffect(() => {
    if (!preferredPillar) return;
    if (stage === 'questions') {
      const targetIdx = QUIZ_QUESTIONS.findIndex((q) => q.pillar === preferredPillar);
      if (targetIdx >= 0) {
        setCurrentIndex(targetIdx);
      }
    }
    onClearPreferredPillar();
  }, [preferredPillar, stage, onClearPreferredPillar]);

  const currentQuestion = QUIZ_QUESTIONS[currentIndex];
  const currentMeta = PILLAR_METADATA[currentQuestion.pillar];
  const totalQuestions = QUIZ_QUESTIONS.length;
  const answeredCount = Object.keys(answers).length;
  const progressPct = Math.round(((currentIndex + 1) / totalQuestions) * 100);

  const handleSelectAnswer = (value: 0 | 1 | 2 | 3) => {
    const updatedAnswers: QuizAnswers = {
      ...answers,
      [currentQuestion.id]: value,
    };
    setAnswers(updatedAnswers);

    if (currentIndex === 0 && Object.keys(answers).length === 0) {
      trackEvent('quiz_started', { total_questions: totalQuestions });
    }

    if (currentIndex < totalQuestions - 1) {
      setTimeout(() => {
        setCurrentIndex((prev) => Math.min(prev + 1, totalQuestions - 1));
      }, 140);
    } else {
      try {
        const result = evaluateQuiz(updatedAnswers);
        setSummary(result);
        setStage('lead_gate');
        trackEvent('quiz_completed', {
          overall_index: result.overallIndex,
          primary_pillar: result.primaryPillar.pillar,
        });
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handlePrevQuestion = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleNextQuestion = () => {
    if (answers[currentQuestion.id] === undefined) return;
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      try {
        const result = evaluateQuiz(answers);
        setSummary(result);
        setStage('lead_gate');
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleLeadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const phoneDigits = phone.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setFormError('Por favor, informe seu nome completo.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Por favor, informe um endereço de e-mail válido.');
      return;
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      setFormError('Por favor, informe um WhatsApp válido com DDD (ex: (11) 99999-9999).');
      return;
    }
    if (!consent) {
      setFormError('Marque a autorização de contato para visualizar seu relatório completo.');
      return;
    }

    setSubmitting(true);
    const eventId = createEventId('np_lead');

    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          phone,
          consent,
          eventId,
          gaClientId: getGaClientId(),
          sourceUrl: window.location.href,
          diagnostic: summary
            ? {
                overallIndex: summary.overallIndex,
                overallSeverity: summary.overallSeverity,
                primaryPillar: summary.primaryPillar.label,
                pillarScores: {
                  profissional: summary.pillarResults.profissional.percentage,
                  emocional: summary.pillarResults.emocional.percentage,
                  relacionamentos: summary.pillarResults.relacionamentos.percentage,
                },
              }
            : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setFormError(data.error || 'Não foi possível processar seu envio. Tente novamente.');
        setSubmitting(false);
        return;
      }

      setProtocolId(data.protocolId || null);
      if (data.lead) {
        setSavedLeadRecord(data.lead);
      }
      trackEvent(
        'generate_lead',
        {
          primary_pillar: summary?.primaryPillar.pillar,
          overall_index: summary?.overallIndex,
        },
        'Lead',
        eventId
      );
      setStage('report');
    } catch {
      setFormError('Erro de conexão ao registrar o diagnóstico. Verifique sua internet e tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestart = () => {
    setAnswers({});
    setCurrentIndex(0);
    setSummary(null);
    setFormError(null);
    setProtocolId(null);
    setSavedLeadRecord(null);
    setPdfDownloaded(false);
    setStage('questions');
  };

  const handleDownloadPdf = () => {
    if (!summary) return;
    downloadDiagnosticPdf({
      participantName: name,
      participantEmail: email,
      participantPhone: phone,
      protocolId,
      summary,
    });
    setPdfDownloaded(true);
    trackEvent('download_diagnostic_pdf', {
      protocol_id: protocolId,
      primary_pillar: summary.primaryPillar.pillar,
    });
  };

  return (
    <section id="avaliacao" className="py-20 lg:py-28 bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-medium tracking-wide text-blue-900">Avaliação Diagnóstica NeuroPrime</p>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight text-balance">
            Mapeie seus bloqueios em 12 indicadores objetivos.
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Responda considerando a frequência real nas últimas semanas. Não há respostas certas ou erradas.
          </p>
        </div>

        <div className="mt-10 rounded-xl border border-slate-200 bg-slate-50 p-6 sm:p-10">
          {stage === 'questions' && (
            <div>
              {/* Progress Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-200">
                <div className="text-xs text-slate-600 flex items-center gap-2">
                  <span className="font-semibold text-blue-900">{currentMeta.shortLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentQuestion.dimension}</span>
                </div>
                <div className="text-xs font-medium text-slate-600 tabular-nums">
                  Indicador {currentIndex + 1} de {totalQuestions} ({progressPct}%)
                </div>
              </div>

              {/* Clean thin progress bar */}
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-4">
                <div
                  className="h-full bg-blue-900 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Question Prompt */}
              <div className="mt-8">
                <h3 className="font-display text-xl sm:text-2xl font-medium text-slate-900 leading-snug">
                  {currentQuestion.prompt}
                </h3>
                <p className="mt-2 text-xs text-slate-500">{currentQuestion.context}</p>
              </div>

              {/* Options */}
              <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {QUIZ_OPTIONS.map((option) => {
                  const isSelected = answers[currentQuestion.id] === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleSelectAnswer(option.value)}
                      className={`text-left p-4 sm:p-5 rounded-xl border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900 ${
                        isSelected
                          ? 'bg-blue-900 border-blue-900 text-white'
                          : 'bg-white border-slate-200 text-slate-900 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold">{option.label}</span>
                        <span
                          className={`text-xs font-medium tabular-nums ${
                            isSelected ? 'text-blue-200' : 'text-slate-400'
                          }`}
                        >
                          {option.value}/3
                        </span>
                      </div>
                      <p className={`mt-1.5 text-xs leading-relaxed ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Navigation Controls */}
              <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handlePrevQuestion}
                  disabled={currentIndex === 0}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>

                <span className="text-xs text-slate-500 tabular-nums hidden sm:inline">
                  {answeredCount} de {totalQuestions} respondidos
                </span>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  disabled={answers[currentQuestion.id] === undefined}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span>{currentIndex === totalQuestions - 1 ? 'Ver Diagnóstico' : 'Próxima'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {stage === 'lead_gate' && summary && (
            <div className="max-w-xl mx-auto py-2">
              <div className="pb-6 border-b border-slate-200">
                <p className="text-xs font-medium text-blue-900">Mapeamento concluído · 12/12 indicadores</p>
                <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                  Seu índice consolidado está pronto para leitura.
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Identificamos seu pilar prioritário (<strong className="text-slate-900">{summary.primaryPillar.label}</strong>) e
                  a distribuição exata nas 3 áreas. Informe seus dados abaixo para liberar o relatório completo e o plano
                  em 3 fases.
                </p>
              </div>

              <form onSubmit={handleLeadSubmit} noValidate className="mt-6 space-y-4">
                <div>
                  <label htmlFor="lead-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Nome completo
                  </label>
                  <input
                    id="lead-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Mariana Albuquerque"
                    className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900 focus:border-blue-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="lead-whatsapp" className="block text-sm font-medium text-slate-800 mb-1.5">
                      WhatsApp com DDD
                    </label>
                    <input
                      id="lead-whatsapp"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(formatBrazilPhone(e.target.value))}
                      placeholder="(11) 99999-9999"
                      className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900 focus:border-blue-900 tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="lead-email" className="block text-sm font-medium text-slate-800 mb-1.5">
                      E-mail principal
                    </label>
                    <input
                      id="lead-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com.br"
                      className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900 focus:border-blue-900"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-3 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    Autorizo o uso dos meus dados para geração deste relatório diagnóstico pelo Método NeuroPrime, em
                    conformidade com a LGPD.
                  </span>
                </label>

                {formError && (
                  <p role="alert" className="text-sm font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-3">
                    {formError}
                  </p>
                )}

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setStage('questions')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Revisar respostas</span>
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>{submitting ? 'Gerando relatório...' : 'Liberar Meu Diagnóstico'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {stage === 'report' && summary && (
            <div className="space-y-8">
              {/* Top Diagnostic Summary */}
              <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                <div>
                  <p className="text-xs text-slate-500">
                    Relatório de {name.trim()} {protocolId ? `· Registro ${protocolId}` : ''}
                  </p>
                  <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                    {summary.profileTitle}
                  </h3>
                  <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                    {summary.profileDescription}
                  </p>
                </div>

                <div className="shrink-0 bg-white border border-slate-200 rounded-xl p-5 min-w-[190px]">
                  <p className="text-xs text-slate-500">Índice Geral de Bloqueio</p>
                  <p className="mt-1 font-display text-3xl font-semibold text-slate-900 tabular-nums">
                    {summary.overallIndex}%
                  </p>
                  <p
                    className={`mt-2 inline-block px-2.5 py-1 text-xs font-semibold rounded border ${getSeverityBadgeStyle(
                      summary.overallSeverity
                    )}`}
                  >
                    Nível {summary.overallSeverity}
                  </p>
                </div>
              </div>

              {/* Pillar Breakdown Bars */}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-4">Distribuição por Área Avaliada</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {summary.orderedPillars.map((item, idx) => (
                    <div key={item.pillar} className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.label}</span>
                        <span className="text-sm font-semibold text-slate-900 tabular-nums">{item.percentage}%</span>
                      </div>

                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mt-3">
                        <div
                          className={`h-full transition-all duration-300 ${
                            idx === 0 ? 'bg-blue-900' : 'bg-slate-600'
                          }`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                        <span>Nível {item.severity}</span>
                        <span className="tabular-nums">
                          {item.rawScore}/{item.maxScore} pts
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3-Phase Action Plan for Primary Pillar */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                <p className="text-xs font-medium text-blue-900">
                  Roteiro Prioritário · Foco em {summary.primaryPillar.label}
                </p>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">{summary.immediateRecommendation}</p>

                <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-slate-200">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">01. Investigação</p>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{summary.phasePlan.investigacao}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">02. Liberação</p>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{summary.phasePlan.liberacao}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">03. Ressignificação</p>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{summary.phasePlan.ressignificacao}</p>
                  </div>
                </div>
              </div>

              {/* Google Sheets & Drive Integration */}
              <SheetsWorkspacePanel currentLead={savedLeadRecord} />

              {/* Next Steps & Actions */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Refazer avaliação</span>
                </button>

                <div className="flex flex-wrap items-center gap-3">
                  {pdfDownloaded && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>PDF salvo</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>Baixar Resultados em PDF</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
