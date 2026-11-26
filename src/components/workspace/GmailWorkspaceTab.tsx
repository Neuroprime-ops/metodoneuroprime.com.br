import { useCallback, useEffect, useState } from 'react';
import { Mail, RefreshCw, Search, Send } from 'lucide-react';
import {
  listGmailMessages,
  type CapturedLeadRecord,
  type GmailMessageSummary,
} from '../../lib/googleWorkspace';
import { buildLeadEmailDraft, buildRawMimeEmail } from '../../lib/workspaceTemplates';

interface GmailWorkspaceTabProps {
  accessToken: string;
  activeLead?: CapturedLeadRecord | null;
  mutating: boolean;
  onError: (msg: string | null) => void;
  onRequestSendEmail: (payload: {
    to: string;
    subject: string;
    bodyPreview: string;
    rawMime: string;
  }) => void;
}

export function GmailWorkspaceTab({
  accessToken,
  activeLead,
  mutating,
  onError,
  onRequestSendEmail,
}: GmailWorkspaceTabProps) {
  const initialDraft = buildLeadEmailDraft(activeLead);
  const [to, setTo] = useState(initialDraft.to);
  const [subject, setSubject] = useState(initialDraft.subject);
  const [body, setBody] = useState(initialDraft.body);

  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(false);

  const loadMessages = useCallback(
    async (query?: string) => {
      setLoadingMessages(true);
      onError(null);
      try {
        const items = await listGmailMessages(accessToken, query);
        setMessages(items);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Não foi possível carregar mensagens do Gmail.');
      } finally {
        setLoadingMessages(false);
      }
    },
    [accessToken, onError]
  );

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const handleApplyLeadDraft = () => {
    const draft = buildLeadEmailDraft(activeLead);
    setTo(draft.to);
    setSubject(draft.subject);
    setBody(draft.body);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTo = to.trim();
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
      onError('Informe um endereço de e-mail válido para o destinatário.');
      return;
    }
    if (!cleanSubject) {
      onError('Informe o assunto do e-mail.');
      return;
    }
    if (!cleanBody) {
      onError('Escreva a mensagem do e-mail antes de enviar.');
      return;
    }

    onError(null);
    const rawMime = buildRawMimeEmail({
      to: cleanTo,
      subject: cleanSubject,
      body: cleanBody,
    });
    onRequestSendEmail({
      to: cleanTo,
      subject: cleanSubject,
      bodyPreview: cleanBody,
      rawMime,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Compose & Send Email */}
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Enviar devolutiva por Gmail</p>
            <p className="text-xs text-slate-500">
              Envie o resumo do diagnóstico diretamente pela sua conta Google.
            </p>
          </div>
          {activeLead && (
            <button
              type="button"
              onClick={handleApplyLeadDraft}
              className="px-2.5 py-1.5 text-xs font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Usar lead atual
            </button>
          )}
        </div>

        <div>
          <label htmlFor="gmail-to" className="block text-xs font-medium text-slate-700 mb-1">
            Destinatário
          </label>
          <input
            id="gmail-to"
            type="email"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="nome@empresa.com.br"
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div>
          <label htmlFor="gmail-subject" className="block text-xs font-medium text-slate-700 mb-1">
            Assunto
          </label>
          <input
            id="gmail-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Seu Diagnóstico Método NeuroPrime"
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div>
          <label htmlFor="gmail-body" className="block text-xs font-medium text-slate-700 mb-1">
            Mensagem
          </label>
          <textarea
            id="gmail-body"
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <button
          type="submit"
          disabled={mutating}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          <span>Enviar pelo Gmail</span>
        </button>
      </form>

      {/* Recent Gmail Messages */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-900 shrink-0" />
            <p className="text-sm font-semibold text-slate-900">Caixa de entrada recente</p>
          </div>
          <button
            type="button"
            onClick={() => void loadMessages(searchQuery)}
            disabled={loadingMessages}
            aria-label="Atualizar mensagens do Gmail"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:text-blue-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMessages ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar por assunto ou remetente..."
            aria-label="Buscar mensagens no Gmail"
            className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
          <button
            type="button"
            onClick={() => void loadMessages(searchQuery)}
            disabled={loadingMessages}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg cursor-pointer shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Buscar</span>
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {loadingMessages && messages.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Carregando mensagens do Gmail...</p>
          ) : messages.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Nenhuma mensagem encontrada para este filtro.</p>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="p-3.5 space-y-1">
                <p className="text-xs font-semibold text-slate-900 truncate">{msg.subject}</p>
                <p className="text-xs text-slate-500 truncate">{msg.from}</p>
                {msg.snippet && (
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{msg.snippet}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
