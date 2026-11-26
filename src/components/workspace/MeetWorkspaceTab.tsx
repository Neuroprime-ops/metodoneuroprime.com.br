import { useCallback, useEffect, useState } from 'react';
import { Copy, Check, ExternalLink, RefreshCw, Video } from 'lucide-react';
import {
  listMeetConferences,
  type CapturedLeadRecord,
  type GoogleMeetConferenceRecord,
  type GoogleMeetSpace,
} from '../../lib/googleWorkspace';
import type { MeetAccessType } from '../../lib/workspaceTemplates';

interface MeetWorkspaceTabProps {
  accessToken: string;
  activeLead?: CapturedLeadRecord | null;
  mutating: boolean;
  latestMeetSpace: GoogleMeetSpace | null;
  onError: (msg: string | null) => void;
  onRequestCreateMeet: (payload: {
    accessType: MeetAccessType;
    accessLabel: string;
  }) => void;
  refreshSignal: number;
}

const ACCESS_LABELS: Record<MeetAccessType, string> = {
  TRUSTED: 'Padrão (convidados entram direto; demais pedem permissão)',
  OPEN: 'Aberta (qualquer pessoa com o link entra direto)',
  RESTRICTED: 'Restrita (somente convidados da conta ou autorizados)',
};

function formatConferenceTime(iso?: string): string {
  if (!iso) return 'Em andamento / sem horário';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function MeetWorkspaceTab({
  accessToken,
  activeLead,
  mutating,
  latestMeetSpace,
  onError,
  onRequestCreateMeet,
  refreshSignal,
}: MeetWorkspaceTabProps) {
  const [accessType, setAccessType] = useState<MeetAccessType>('TRUSTED');
  const [conferences, setConferences] = useState<GoogleMeetConferenceRecord[]>([]);
  const [loadingConferences, setLoadingConferences] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  const loadConferences = useCallback(async () => {
    setLoadingConferences(true);
    onError(null);
    try {
      const items = await listMeetConferences(accessToken);
      setConferences(items);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Não foi possível carregar conferências do Google Meet.');
    } finally {
      setLoadingConferences(false);
    }
  }, [accessToken, onError]);

  useEffect(() => {
    void loadConferences();
  }, [loadConferences, refreshSignal]);

  const handleCopyUri = async (uri: string) => {
    try {
      await navigator.clipboard.writeText(uri);
      setCopiedUri(true);
      window.setTimeout(() => setCopiedUri(false), 2500);
    } catch {
      onError('Não foi possível copiar o link automaticamente. Selecione e copie manualmente.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Create Google Meet Space */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Criar sala no Google Meet</p>
          <p className="text-xs text-slate-500">
            Gere uma sala instantânea para conduzir a sessão de devolutiva
            {activeLead ? ` com ${activeLead.name} (${activeLead.protocolId})` : ' do Método NeuroPrime'}.
          </p>
        </div>

        <div>
          <label htmlFor="meet-access-type" className="block text-xs font-medium text-slate-700 mb-1">
            Política de entrada na sala
          </label>
          <select
            id="meet-access-type"
            value={accessType}
            onChange={(e) => setAccessType(e.target.value as MeetAccessType)}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          >
            <option value="TRUSTED">{ACCESS_LABELS.TRUSTED}</option>
            <option value="OPEN">{ACCESS_LABELS.OPEN}</option>
            <option value="RESTRICTED">{ACCESS_LABELS.RESTRICTED}</option>
          </select>
        </div>

        <button
          type="button"
          disabled={mutating}
          onClick={() =>
            onRequestCreateMeet({
              accessType,
              accessLabel: ACCESS_LABELS[accessType],
            })
          }
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          <Video className="w-4 h-4" />
          <span>Criar Sala no Google Meet</span>
        </button>

        {latestMeetSpace && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-blue-900">
              Sala ativa criada (Código: <span className="font-mono">{latestMeetSpace.meetingCode}</span>)
            </p>
            <p className="text-xs font-mono text-slate-800 break-all">{latestMeetSpace.meetingUri}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={latestMeetSpace.meetingUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg"
              >
                <span>Entrar no Google Meet</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => void handleCopyUri(latestMeetSpace.meetingUri)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                {copiedUri ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUri ? 'Link copiado' : 'Copiar link'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Recent Conference Records */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-blue-900 shrink-0" />
            <p className="text-sm font-semibold text-slate-900">Histórico de conferências Meet</p>
          </div>
          <button
            type="button"
            onClick={() => void loadConferences()}
            disabled={loadingConferences}
            aria-label="Atualizar conferências do Google Meet"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:text-blue-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingConferences ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {loadingConferences && conferences.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Carregando histórico do Google Meet...</p>
          ) : conferences.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">
              Nenhuma conferência registrada recentemente nesta conta.
            </p>
          ) : (
            conferences.map((conf) => (
              <div key={conf.name} className="p-3.5 space-y-1">
                <p className="text-xs font-semibold text-slate-900 truncate font-mono">
                  {conf.space || conf.name}
                </p>
                <p className="text-xs text-slate-600 tabular-nums">
                  Início: {formatConferenceTime(conf.startTime)}
                </p>
                {conf.endTime && (
                  <p className="text-xs text-slate-500 tabular-nums">
                    Fim: {formatConferenceTime(conf.endTime)}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
