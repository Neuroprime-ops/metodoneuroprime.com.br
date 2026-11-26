import test from 'node:test';
import assert from 'node:assert/strict';
import { QUIZ_QUESTIONS, evaluateQuiz, classifySeverity, type QuizAnswers } from './quizEngine.ts';

function buildAnswers(fill: 0 | 1 | 2 | 3): QuizAnswers {
  const answers: QuizAnswers = {};
  for (const q of QUIZ_QUESTIONS) {
    answers[q.id] = fill;
  }
  return answers;
}

test('classifySeverity maps percentage boundaries accurately', () => {
  assert.equal(classifySeverity(0), 'Baixo');
  assert.equal(classifySeverity(24), 'Baixo');
  assert.equal(classifySeverity(25), 'Moderado');
  assert.equal(classifySeverity(49), 'Moderado');
  assert.equal(classifySeverity(50), 'Elevado');
  assert.equal(classifySeverity(74), 'Elevado');
  assert.equal(classifySeverity(75), 'Crítico');
  assert.equal(classifySeverity(100), 'Crítico');
});

test('evaluateQuiz returns 0% across all pillars when all answers are 0', () => {
  const summary = evaluateQuiz(buildAnswers(0));
  assert.equal(summary.overallIndex, 0);
  assert.equal(summary.overallSeverity, 'Baixo');
  assert.equal(summary.pillarResults.profissional.percentage, 0);
  assert.equal(summary.pillarResults.emocional.percentage, 0);
  assert.equal(summary.pillarResults.relacionamentos.percentage, 0);
});

test('evaluateQuiz returns 100% across all pillars when all answers are 3', () => {
  const summary = evaluateQuiz(buildAnswers(3));
  assert.equal(summary.overallIndex, 100);
  assert.equal(summary.overallSeverity, 'Crítico');
  assert.equal(summary.pillarResults.profissional.percentage, 100);
  assert.equal(summary.pillarResults.emocional.percentage, 100);
  assert.equal(summary.pillarResults.relacionamentos.percentage, 100);
});

test('evaluateQuiz correctly identifies primary bottleneck pillar', () => {
  const answers = buildAnswers(0);
  for (const q of QUIZ_QUESTIONS) {
    if (q.pillar === 'relacionamentos') {
      answers[q.id] = 3;
    } else if (q.pillar === 'profissional') {
      answers[q.id] = 1;
    }
  }
  const summary = evaluateQuiz(answers);
  assert.equal(summary.primaryPillar.pillar, 'relacionamentos');
  assert.equal(summary.primaryPillar.percentage, 100);
  assert.equal(summary.secondaryPillar.pillar, 'profissional');
  assert.equal(summary.secondaryPillar.percentage, 33);
  assert.equal(summary.pillarResults.emocional.percentage, 0);
});

test('evaluateQuiz throws when questions are missing', () => {
  const answers = buildAnswers(1);
  delete answers['prof_1'];
  assert.throws(() => evaluateQuiz(answers), /Avaliação incompleta/);
});
