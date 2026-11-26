import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCalendarEventPayload,
  buildLeadDocTemplate,
  buildLeadEmailDraft,
  buildMeetSpaceConfig,
  buildRawMimeEmail,
  extractMeetCode,
} from './workspaceTemplates';
import type { CapturedLeadRecord } from './googleWorkspace';

const sampleLead: CapturedLeadRecord = {
  protocolId: 'NP-A1B2C3',
  receivedAt: '2026-11-26T15:00:00.000Z',
  name: 'Marina Costa',
  email: 'marina@exemplo.com.br',
  phone: '(11) 99999-8888',
  overallIndex: 68,
  overallSeverity: 'Elevado',
  primaryPillar: 'Emocional',
  profissionalPct: 58,
  emocionalPct: 79,
  relacionamentosPct: 62,
  syncedToSheets: false,
};

test('buildLeadEmailDraft populates recipient, protocol and pillar metrics', () => {
  const draft = buildLeadEmailDraft(sampleLead);
  assert.equal(draft.to, 'marina@exemplo.com.br');
  assert.match(draft.subject, /NP-A1B2C3/);
  assert.match(draft.body, /Olá, Marina/);
  assert.match(draft.body, /68%/);
  assert.match(draft.body, /Emocional/);
});

test('buildRawMimeEmail encodes UTF-8 accents as RFC2047 subject and base64url', () => {
  const encoded = buildRawMimeEmail({
    to: 'marina@exemplo.com.br',
    subject: 'Diagnóstico — Método NeuroPrime',
    body: 'Conteúdo com acentuação: investigação e liberação.',
  });

  assert.equal(/[+/=]/.test(encoded), false);
  const standardB64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const decoded = Buffer.from(standardB64, 'base64').toString('utf8');
  assert.match(decoded, /^To: marina@exemplo\.com\.br/m);
  assert.match(decoded, /^Subject: =\?UTF-8\?B\?/m);
  assert.match(decoded, /investigação e liberação/);
});

test('buildCalendarEventPayload calculates duration and includes attendee', () => {
  const event = buildCalendarEventPayload({
    summary: 'Devolutiva NeuroPrime — Marina',
    description: 'Sessão inicial',
    date: '2026-12-01',
    startTime: '14:00',
    durationMinutes: 45,
    attendeeEmail: 'marina@exemplo.com.br',
  });

  const startMs = new Date(event.startIso).getTime();
  const endMs = new Date(event.endIso).getTime();
  assert.equal(endMs - startMs, 45 * 60 * 1000);
  assert.equal(event.attendeeEmail, 'marina@exemplo.com.br');
});

test('buildLeadDocTemplate creates structured dossier with lead scores', () => {
  const doc = buildLeadDocTemplate(sampleLead);
  assert.match(doc.title, /Marina Costa/);
  assert.match(doc.title, /NP-A1B2C3/);
  assert.match(doc.content, /01\. Investigação/);
  assert.match(doc.content, /79%/);
});

test('buildMeetSpaceConfig returns valid Google Meet accessType config', () => {
  assert.deepEqual(buildMeetSpaceConfig('OPEN'), { config: { accessType: 'OPEN' } });
  assert.deepEqual(buildMeetSpaceConfig('RESTRICTED'), { config: { accessType: 'RESTRICTED' } });
});

test('extractMeetCode parses Meet URLs and space paths cleanly', () => {
  assert.equal(extractMeetCode('https://meet.google.com/abc-defg-hij?authuser=0'), 'abc-defg-hij');
  assert.equal(extractMeetCode('spaces/xyz123'), 'xyz123');
});
