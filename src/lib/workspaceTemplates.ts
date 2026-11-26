import type { CapturedLeadRecord } from './googleWorkspace';

export interface LeadEmailDraft {
  to: string;
  subject: string;
  body: string;
}

export interface CalendarEventDraft {
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  attendeeEmail?: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof Buffer !== 'undefined'
      ? Buffer.from(bytes).toString('base64')
      : btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function encodeRfc2047Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const base64 =
    typeof Buffer !== 'undefined'
      ? Buffer.from(bytes).toString('base64')
      : btoa(String.fromCharCode(...bytes));
  return `=?UTF-8?B?${base64}?=`;
}

export function buildRawMimeEmail(params: {
  to: string;
  subject: string;
  body: string;
  from?: string;
}): string {
  const cleanTo = params.to.trim().replace(/[\r\n]+/g, '');
  const cleanSubject = params.subject.trim().replace(/[\r\n]+/g, ' ');
  const lines: string[] = [];

  if (params.from?.trim()) {
    lines.push(`From: ${params.from.trim().replace(/[\r\n]+/g, '')}`);
  }
  lines.push(`To: ${cleanTo}`);
  lines.push(`Subject: ${encodeRfc2047Utf8(cleanSubject)}`);
  lines.push('MIME-Version: 1.0');
  lines.push('Content-Type: text/plain; charset="UTF-8"');
  lines.push('Content-Transfer-Encoding: 8bit');
  lines.push('');
  lines.push(params.body.trim());

  const mimeText = lines.join('\r\n');
  const bytes = new TextEncoder().encode(mimeText);
  return toBase64Url(bytes);
}

export function buildLeadEmailDraft(lead?: CapturedLeadRecord | null): LeadEmailDraft {
  if (!lead) {
    return {
      to: '',
      subject: 'Devolutiva Diagnóstica — Método NeuroPrime',
      body: [
        'Olá,',
        '',
        'Segue o convite para darmos continuidade à sua devolutiva no Método NeuroPrime (Investigação, Liberação e Ressignificação).',
        '',
        'Me responda com o melhor horário para conversarmos.',
        '',
        'Atenciosamente,',
        'Equipe Método NeuroPrime',
      ].join('\n'),
    };
  }

  const firstName = lead.name.trim().split(/\s+/)[0] || lead.name.trim();
  const overallText = lead.overallIndex !== null ? `${lead.overallIndex}%` : 'N/D';
  const severityText = lead.overallSeverity || 'Em análise';
  const pillarText = lead.primaryPillar || 'Não definido';

  return {
    to: lead.email,
    subject: `Seu Diagnóstico Método NeuroPrime (${lead.protocolId})`,
    body: [
      `Olá, ${firstName},`,
      '',
      `Recebemos o seu mapeamento diagnóstico no Método NeuroPrime (Protocolo ${lead.protocolId}).`,
      '',
      'Resumo do seu resultado:',
      `- Índice Geral de Bloqueio: ${overallText} (Nível ${severityText})`,
      `- Pilar Prioritário: ${pillarText}`,
      `- Profissional: ${lead.profissionalPct ?? 'N/D'}%`,
      `- Emocional: ${lead.emocionalPct ?? 'N/D'}%`,
      `- Relacionamentos: ${lead.relacionamentosPct ?? 'N/D'}%`,
      '',
      'Nosso próximo passo é conduzir uma devolutiva personalizada com foco nas 3 fases do Método NeuroPrime: Investigação, Liberação e Ressignificação.',
      '',
      'Responda este e-mail caso prefira ajustar o melhor dia e horário para o nosso encontro.',
      '',
      'Atenciosamente,',
      'Equipe Método NeuroPrime',
    ].join('\n'),
  };
}

export function buildCalendarEventPayload(params: {
  summary: string;
  description: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  attendeeEmail?: string;
}): CalendarEventDraft {
  const safeDuration = Number.isFinite(params.durationMinutes) && params.durationMinutes > 0
    ? Math.min(params.durationMinutes, 480)
    : 45;

  const startLocal = new Date(`${params.date}T${params.startTime}:00`);
  if (Number.isNaN(startLocal.getTime())) {
    throw new Error('Data ou horário inválido para o agendamento.');
  }

  const endLocal = new Date(startLocal.getTime() + safeDuration * 60 * 1000);
  const attendee = params.attendeeEmail?.trim();

  return {
    summary: params.summary.trim(),
    description: params.description.trim(),
    startIso: startLocal.toISOString(),
    endIso: endLocal.toISOString(),
    ...(attendee ? { attendeeEmail: attendee } : {}),
  };
}

export function buildLeadDocTemplate(lead?: CapturedLeadRecord | null): {
  title: string;
  content: string;
} {
  if (!lead) {
    return {
      title: 'Dossiê Diagnóstico — Método NeuroPrime',
      content: [
        'MÉTODO NEUROPRIME — DOSSIÊ DE ATENDIMENTO',
        '',
        '1. Dados do Participante',
        'Nome: ',
        'E-mail: ',
        'WhatsApp: ',
        'Protocolo: ',
        '',
        '2. Síntese dos Pilares',
        '- Profissional: ',
        '- Emocional: ',
        '- Relacionamentos: ',
        '',
        '3. Roteiro das 3 Fases',
        '01. Investigação: Mapear gatilhos e padrões recorrentes de autossabotagem.',
        '02. Liberação: Desativar cargas emocionais associadas às memórias-raiz.',
        '03. Ressignificação: Consolidar novos padrões cognitivos e comportamentais.',
      ].join('\n'),
    };
  }

  return {
    title: `Dossiê NeuroPrime — ${lead.name} (${lead.protocolId})`,
    content: [
      'MÉTODO NEUROPRIME — DOSSIÊ DIAGNÓSTICO INDIVIDUAL',
      `Protocolo: ${lead.protocolId}`,
      `Data de registro: ${lead.receivedAt}`,
      '',
      '1. Identificação do Participante',
      `Nome: ${lead.name}`,
      `E-mail: ${lead.email}`,
      `WhatsApp: ${lead.phone}`,
      '',
      '2. Resultado do Mapeamento',
      `Índice Geral de Bloqueio: ${lead.overallIndex ?? 'N/D'}%`,
      `Classificação: Nível ${lead.overallSeverity || 'Em análise'}`,
      `Pilar Prioritário: ${lead.primaryPillar || 'Não definido'}`,
      `- Profissional: ${lead.profissionalPct ?? 'N/D'}%`,
      `- Emocional: ${lead.emocionalPct ?? 'N/D'}%`,
      `- Relacionamentos: ${lead.relacionamentosPct ?? 'N/D'}%`,
      '',
      '3. Plano de Devolutiva (3 Fases)',
      '01. Investigação: Identificar a origem dos bloqueios no pilar prioritário e seus reflexos práticos.',
      '02. Liberação: Aplicar protocolos de regulação emocional para reduzir o peso dos gatilhos identificados.',
      '03. Ressignificação: Estruturar metas práticas e novos acordos comportamentais para as próximas 4 semanas.',
      '',
      '4. Anotações da Sessão',
      '- ',
    ].join('\n'),
  };
}

export type MeetAccessType = 'OPEN' | 'TRUSTED' | 'RESTRICTED';

export function buildMeetSpaceConfig(accessType: MeetAccessType = 'TRUSTED'): {
  config: { accessType: MeetAccessType };
} {
  const allowed: MeetAccessType[] = ['OPEN', 'TRUSTED', 'RESTRICTED'];
  const normalized: MeetAccessType = allowed.includes(accessType) ? accessType : 'TRUSTED';
  return {
    config: {
      accessType: normalized,
    },
  };
}

export function extractMeetCode(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
  if (urlMatch?.[1]) return urlMatch[1].toLowerCase();
  const spaceMatch = trimmed.match(/spaces\/([a-zA-Z0-9_-]+)/);
  if (spaceMatch?.[1]) return spaceMatch[1];
  return trimmed;
}

