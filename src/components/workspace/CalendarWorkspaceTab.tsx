import { useCallback, useEffect, useState } from 'react';
import { Calendar, ExternalLink, PlusCircle, RefreshCw } from 'lucide-react';
import {
  listCalendarEvents,
  type CalendarEventSummary,
  type CapturedLeadRecord,
} from '../../lib/googleWorkspace';
import { buildCalendarEventPayload } from '../../lib/workspaceTemplates';

interface CalendarWorkspaceTabProps {
  accessToken: string;
  activeLead?: CapturedLeadRecord | null;
  mutating: boolean;
  onError: (msg: string | null) => void;
  onRequestCreateEvent: (payload: {
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    attendeeEmail?: string;
    includeMeet: boolean;
    displayDateTime: string;
  }) => void;
  refreshSignal: number;
}

function getDefaultDateString(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toISOString().slice(0, 10);
}

function formatEventTime(iso: string): string {
  if (!iso) return 'Horário não informado';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function CalendarWorkspaceTab({
  accessToken,
  activeLead,
  mutating,
  onError,
  onRequestCreateEvent,
  refreshSignal,
}: CalendarWorkspaceTabProps) {
  const [summary, setSummary] = useState(
    activeLead
      ? `Devolutiva Método NeuroPrime — ${activeLead.name}`
      : 'Devolutiva Método NeuroPrime'
  );
  const [attendeeEmail, setAttendeeEmail] = useState(activeLead?.email || '');
  const [date, setDate] = useState(getDefaultDateString);
  const [startTime, setStartTime] = useState('14:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [description, setDescription] = useState(
    activeLead
      ? `Sessão diagnóstica NeuroPrime (${activeLead.protocolId})\nPilar Prioritário: ${activeLead.primaryPillar}\nÍndice Geral: ${activeLead.overallIndex ?? 'N/D'}%`
      : 'Sessão de devolutiva diagnóstica do Método NeuroPrime (Investigação, Liberação e Ressignificação).'
  );
  const [includeMeet, setIncludeMeet] = useState(true);

  const [events, setEvents] = useState<CalendarEventSummary[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    onError(null);
    try {
      const items = await listCalendarEvents(accessToken);
      setEvents(items);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Não foi possível carregar eventos do Google Calendar.');
    } finally {
      setLoadingEvents(false);
    }
  }, [accessToken, onError]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents, refreshSignal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) {
      onError('Informe o título do agendamento.');
      return;
    }
    try {
      const payload = buildCalendarEventPayload({
        summary,
        description,
        date,
        startTime,
        durationMinutes,
        attendeeEmail,
      });
      onError(null);
      onRequestCreateEvent({
        ...payload,
        includeMeet,
        displayDateTime: `${formatEventTime(payload.startIso)} (${durationMinutes} min)`,
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Dados de agendamento inválidos.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Schedule Event Form */}
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Agendar devolutiva no Google Calendar</p>
          <p className="text-xs text-slate-500">
            Crie o compromisso na sua agenda principal e envie o convite opcionalmente ao participante.
          </p>
        </div>

        <div>
          <label htmlFor="cal-summary" className="block text-xs font-medium text-slate-700 mb-1">
            Título do evento
          </label>
          <input
            id="cal-summary"
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div>
          <label htmlFor="cal-attendee" className="block text-xs font-medium text-slate-700 mb-1">
            E-mail do participante (opcional)
          </label>
          <input
            id="cal-attendee"
            type="email"
            value={attendeeEmail}
            onChange={(e) => setAttendeeEmail(e.target.value)}
            placeholder="participante@exemplo.com.br"
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="cal-date" className="block text-xs font-medium text-slate-700 mb-1">
              Data
            </label>
            <input
              id="cal-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-2.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div>
            <label htmlFor="cal-time" className="block text-xs font-medium text-slate-700 mb-1">
              Horário
            </label>
            <input
              id="cal-time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-2.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div>
            <label htmlFor="cal-duration" className="block text-xs font-medium text-slate-700 mb-1">
              Duração
            </label>
            <select
              id="cal-duration"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
              <option value={90}>90 min</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="cal-desc" className="block text-xs font-medium text-slate-700 mb-1">
            Pauta / Observações
          </label>
          <textarea
            id="cal-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={includeMeet}
            onChange={(e) => setIncludeMeet(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
          />
          <span>Gerar link automático do Google Meet para esta sessão</span>
        </label>

        <button
          type="submit"
          disabled={mutating}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Agendar no Google Calendar</span>
        </button>
      </form>

      {/* Upcoming Calendar Events */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-900 shrink-0" />
            <p className="text-sm font-semibold text-slate-900">Próximos compromissos</p>
          </div>
          <button
            type="button"
            onClick={() => void loadEvents()}
            disabled={loadingEvents}
            aria-label="Atualizar agenda do Google Calendar"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:text-blue-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingEvents ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {loadingEvents && events.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Carregando compromissos da agenda...</p>
          ) : events.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Nenhum evento futuro encontrado na sua agenda principal.</p>
          ) : (
            events.map((ev) => (
              <div key={ev.id} className="p-3.5 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">{ev.summary}</p>
                  {ev.htmlLink && (
                    <a
                      href={ev.htmlLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Abrir evento ${ev.summary} no Google Calendar`}
                      className="text-blue-900 hover:text-blue-700 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                <p className="text-xs text-slate-600 tabular-nums">{formatEventTime(ev.start)}</p>
                {ev.hangoutLink && (
                  <a
                    href={ev.hangoutLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline"
                  >
                    <span>Entrar via Google Meet</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {ev.attendees.length > 0 && (
                  <p className="text-xs text-slate-500 truncate">Convidados: {ev.attendees.join(', ')}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
