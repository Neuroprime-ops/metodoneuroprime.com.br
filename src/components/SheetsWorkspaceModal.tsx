import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  LogOut,
  Mail,
  RefreshCw,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  TEMPLATE_HEADERS,
  downloadSpreadsheetTemplateCsv,
} from '../lib/spreadsheetTemplate';
import {
  DEFAULT_SPREADSHEET_ID,
  appendLeadsToSpreadsheet,
  createCalendarEvent,
  createMeetSpace,
  createNeuroPrimeGoogleDoc,
  createNeuroPrimeSpreadsheet,
  extractSpreadsheetId,
  fetchPendingLeads,
  getAccessToken,
  getPreferredSpreadsheetId,
  getSpreadsheetMetadata,
  googleSignIn,
  initAuth,
  listDriveSpreadsheets,
  logout,
  savePreferredSpreadsheetId,
  sendGmailMessage,
  type CapturedLeadRecord,
  type GoogleMeetSpace,
  type SpreadsheetMetadata,
  type WorkspaceSpreadsheetFile,
} from '../lib/googleWorkspace';
import type { MeetAccessType } from '../lib/workspaceTemplates';
import { GoogleSignInButton } from './GoogleSignInButton';
import { GmailWorkspaceTab } from './workspace/GmailWorkspaceTab';
import { CalendarWorkspaceTab } from './workspace/CalendarWorkspaceTab';
import { DocsWorkspaceTab } from './workspace/DocsWorkspaceTab';
import { MeetWorkspaceTab } from './workspace/MeetWorkspaceTab';

interface SheetsWorkspacePanelProps {
  currentLead?: CapturedLeadRecord | null;
  isModal?: boolean;
  onClose?: () => void;
}

type WorkspaceTabId = 'sheets' | 'gmail' | 'calendar' | 'meet' | 'docs';

type PendingMutation =
  | {
      type: 'create_sheet';
      title: string;
      folderName: string;
    }
  | {
      type: 'append_leads';
      spreadsheetId: string;
      spreadsheetTitle: string;
      sheetTitle: string;
      leads: CapturedLeadRecord[];
    }
  | {
      type: 'send_email';
      to: string;
      subject: string;
      bodyPreview: string;
      rawMime: string;
    }
  | {
      type: 'create_event';
      summary: string;
      description: string;
      startIso: string;
      endIso: string;
      attendeeEmail?: string;
      includeMeet: boolean;
      displayDateTime: string;
    }
  | {
      type: 'create_meet';
      accessType: MeetAccessType;
      accessLabel: string;
    }
  | {
      type: 'create_doc';
      title: string;
      content: string;
      folderName: string;
    };

function pickPreferredTab(sheets: Array<{ sheetId: number; title: string }>): string {
  const preferred = sheets.find((s) => s.title.toLowerCase().includes('leads'));
  return preferred?.title || sheets[0]?.title || '';
}

export function SheetsWorkspacePanel({ currentLead, isModal = false, onClose }: SheetsWorkspacePanelProps) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getAccessToken());
  const [authLoading, setAuthLoading] = useState(false);

  const [driveFiles, setDriveFiles] = useState<WorkspaceSpreadsheetFile[]>([]);
  const [pendingLeads, setPendingLeads] = useState<CapturedLeadRecord[]>([]);
  const [selectedSpreadsheet, setSelectedSpreadsheet] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [manualIdInput, setManualIdInput] = useState(() => getPreferredSpreadsheetId());
  const [newSheetTitle, setNewSheetTitle] = useState('Método NeuroPrime — Modelo de Leads');

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('sheets');
  const [calendarRefreshSignal, setCalendarRefreshSignal] = useState(0);
  const [meetRefreshSignal, setMeetRefreshSignal] = useState(0);
  const [docsRefreshSignal, setDocsRefreshSignal] = useState(0);
  const [latestMeetSpace, setLatestMeetSpace] = useState<GoogleMeetSpace | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isNotNativeSheetError, setIsNotNativeSheetError] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lastSavedUrl, setLastSavedUrl] = useState<string | null>(null);
  const [lastSavedLabel, setLastSavedLabel] = useState<string>('Abrir no Google Workspace');
  const [toast, setToast] = useState<{
    id: number;
    title: string;
    description: string;
    url?: string;
    urlLabel?: string;
  } | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingMutation | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadWorkspaceState = useCallback(
    async (token: string, targetSpreadsheetId?: string) => {
      setLoadingData(true);
      setErrorMsg(null);
      setIsNotNativeSheetError(false);
      try {
        const [files, leads] = await Promise.all([
          listDriveSpreadsheets(token),
          fetchPendingLeads(token),
        ]);
        setDriveFiles(files);
        setPendingLeads(leads);

        const candidateId =
          targetSpreadsheetId || selectedSpreadsheet?.spreadsheetId || getPreferredSpreadsheetId();
        if (candidateId) {
          try {
            const meta = await getSpreadsheetMetadata(token, candidateId);
            setSelectedSpreadsheet(meta);
            setSelectedTab(pickPreferredTab(meta.sheets));
            savePreferredSpreadsheetId(meta.spreadsheetId);
            setManualIdInput(meta.spreadsheetId);
            return;
          } catch (configuredErr) {
            const errCode = (configuredErr as { code?: string })?.code;
            const nativeCandidate =
              files.find((f) => f.name.toLowerCase().includes('neuroprime')) || files[0];
            if (nativeCandidate && !selectedSpreadsheet) {
              try {
                const fallbackMeta = await getSpreadsheetMetadata(token, nativeCandidate.id);
                setSelectedSpreadsheet(fallbackMeta);
                setSelectedTab(pickPreferredTab(fallbackMeta.sheets));
                savePreferredSpreadsheetId(fallbackMeta.spreadsheetId);
                setManualIdInput(fallbackMeta.spreadsheetId);
                return;
              } catch {
                // Fall through to showing configuredErr
              }
            }
            setIsNotNativeSheetError(errCode === 'NOT_NATIVE_GOOGLE_SHEET');
            setErrorMsg(
              configuredErr instanceof Error
                ? configuredErr.message
                : 'Não foi possível acessar a planilha configurada.'
            );
          }
        } else if (files.length > 0 && !selectedSpreadsheet) {
          const meta = await getSpreadsheetMetadata(token, files[0].id);
          setSelectedSpreadsheet(meta);
          setSelectedTab(pickPreferredTab(meta.sheets));
          savePreferredSpreadsheetId(meta.spreadsheetId);
          setManualIdInput(meta.spreadsheetId);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar dados do Google Drive.');
      } finally {
        setLoadingData(false);
      }
    },
    [selectedSpreadsheet]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        void loadWorkspaceState(token);
      },
      (firebaseUser) => {
        setUser(firebaseUser);
        setAccessToken(getAccessToken());
      }
    );
    return () => unsubscribe();
  }, [loadWorkspaceState]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setErrorMsg(null);
    setIsNotNativeSheetError(false);
    setSuccessMsg(null);
    try {
      const { user: signedInUser, accessToken: token } = await googleSignIn();
      setUser(signedInUser);
      setAccessToken(token);
      await loadWorkspaceState(token, getPreferredSpreadsheetId());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível conectar sua conta Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setDriveFiles([]);
    setSelectedSpreadsheet(null);
    setSelectedTab('');
    setSuccessMsg(null);
    setErrorMsg(null);
    setToast(null);
  };

  const handleInspectSpreadsheet = async (rawIdOrUrl: string) => {
    if (!accessToken) return;
    const spreadsheetId = extractSpreadsheetId(rawIdOrUrl);
    if (!spreadsheetId) {
      setErrorMsg('Informe o ID ou o link válido de uma planilha do Google Sheets.');
      return;
    }
    setLoadingData(true);
    setErrorMsg(null);
    setIsNotNativeSheetError(false);
    try {
      const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
      setSelectedSpreadsheet(meta);
      setSelectedTab(pickPreferredTab(meta.sheets));
      setManualIdInput(spreadsheetId);
      savePreferredSpreadsheetId(meta.spreadsheetId);
    } catch (err) {
      setIsNotNativeSheetError((err as { code?: string })?.code === 'NOT_NATIVE_GOOGLE_SHEET');
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível abrir a planilha informada.');
    } finally {
      setLoadingData(false);
    }
  };

  const requestCreateSpreadsheet = () => {
    const cleanTitle = newSheetTitle.trim() || 'Método NeuroPrime — Modelo de Leads';
    setErrorMsg(null);
    setPendingConfirmation({
      type: 'create_sheet',
      title: cleanTitle,
      folderName: 'Método NeuroPrime — Drive',
    });
  };

  const requestAppendCurrentLead = () => {
    if (!selectedSpreadsheet || !selectedTab || !currentLead) return;
    setErrorMsg(null);
    setPendingConfirmation({
      type: 'append_leads',
      spreadsheetId: selectedSpreadsheet.spreadsheetId,
      spreadsheetTitle: selectedSpreadsheet.title,
      sheetTitle: selectedTab,
      leads: [currentLead],
    });
  };

  const requestSyncPendingLeads = () => {
    if (!selectedSpreadsheet || !selectedTab) return;
    const unsynced = pendingLeads.filter((l) => !l.syncedToSheets);
    const leadsToSend = unsynced.length > 0 ? unsynced : pendingLeads;
    if (leadsToSend.length === 0) return;

    setErrorMsg(null);
    setPendingConfirmation({
      type: 'append_leads',
      spreadsheetId: selectedSpreadsheet.spreadsheetId,
      spreadsheetTitle: selectedSpreadsheet.title,
      sheetTitle: selectedTab,
      leads: leadsToSend,
    });
  };

  const executeConfirmedMutation = async () => {
    if (!pendingConfirmation || !accessToken) return;
    const action = pendingConfirmation;
    setPendingConfirmation(null);
    setMutating(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (action.type === 'create_sheet') {
        const created = await createNeuroPrimeSpreadsheet(accessToken, action.title, action.folderName);
        setSelectedSpreadsheet(created);
        setSelectedTab(pickPreferredTab(created.sheets));
        setManualIdInput(created.spreadsheetId);
        savePreferredSpreadsheetId(created.spreadsheetId);
        setIsNotNativeSheetError(false);
        setLastSavedUrl(created.spreadsheetUrl);
        setLastSavedLabel('Abrir planilha');
        const createdMessage = `Planilha "${created.title}" criada no seu Google Drive com cabeçalho configurado.`;
        setSuccessMsg(createdMessage);
        setToast({
          id: Date.now(),
          title: 'Planilha criada no Google Drive',
          description: createdMessage,
          url: created.spreadsheetUrl,
          urlLabel: 'Abrir no Google Sheets',
        });
        const files = await listDriveSpreadsheets(accessToken);
        setDriveFiles(files);
      } else if (action.type === 'append_leads') {
        const result = await appendLeadsToSpreadsheet(accessToken, {
          spreadsheetId: action.spreadsheetId,
          sheetTitle: action.sheetTitle,
          leads: action.leads,
        });
        setLastSavedUrl(result.spreadsheetUrl);
        setLastSavedLabel('Abrir planilha');
        const savedMessage = `${result.updatedRows} registro(s) salvo(s) na aba "${action.sheetTitle}" de "${action.spreadsheetTitle}".`;
        setSuccessMsg(savedMessage);
        setToast({
          id: Date.now(),
          title: 'Dados enviados para o Google Sheets',
          description: savedMessage,
          url: result.spreadsheetUrl,
          urlLabel: 'Abrir no Google Sheets',
        });
        const updatedLeads = await fetchPendingLeads(accessToken);
        setPendingLeads(updatedLeads);
      } else if (action.type === 'send_email') {
        await sendGmailMessage(accessToken, {
          to: action.to,
          subject: action.subject,
          rawMime: action.rawMime,
        });
        setLastSavedUrl(null);
        const mailMessage = `E-mail "${action.subject}" enviado para ${action.to} via Gmail.`;
        setSuccessMsg(mailMessage);
        setToast({
          id: Date.now(),
          title: 'E-mail enviado pelo Gmail',
          description: mailMessage,
        });
      } else if (action.type === 'create_event') {
        const createdEvent = await createCalendarEvent(accessToken, {
          summary: action.summary,
          description: action.description,
          startIso: action.startIso,
          endIso: action.endIso,
          attendeeEmail: action.attendeeEmail,
          includeMeet: action.includeMeet,
        });
        setLastSavedUrl(createdEvent.hangoutLink || createdEvent.htmlLink || null);
        setLastSavedLabel(createdEvent.hangoutLink ? 'Abrir sala Meet' : 'Abrir evento');
        const calMessage = createdEvent.hangoutLink
          ? `Evento "${createdEvent.summary}" agendado com sala Google Meet (${createdEvent.hangoutLink}).`
          : `Evento "${createdEvent.summary}" agendado no Google Calendar (${action.displayDateTime}).`;
        setSuccessMsg(calMessage);
        setToast({
          id: Date.now(),
          title: 'Compromisso criado no Google Calendar',
          description: calMessage,
          url: createdEvent.hangoutLink || createdEvent.htmlLink,
          urlLabel: createdEvent.hangoutLink ? 'Entrar no Google Meet' : 'Abrir no Google Calendar',
        });
        setCalendarRefreshSignal((n) => n + 1);
      } else if (action.type === 'create_meet') {
        const space = await createMeetSpace(accessToken, action.accessType);
        setLatestMeetSpace(space);
        setLastSavedUrl(space.meetingUri);
        setLastSavedLabel('Entrar no Google Meet');
        const meetMessage = `Sala Google Meet criada (${space.meetingCode || space.meetingUri}).`;
        setSuccessMsg(meetMessage);
        setToast({
          id: Date.now(),
          title: 'Sala Google Meet criada',
          description: meetMessage,
          url: space.meetingUri,
          urlLabel: 'Abrir sala no Google Meet',
        });
        setMeetRefreshSignal((n) => n + 1);
      } else if (action.type === 'create_doc') {
        const createdDoc = await createNeuroPrimeGoogleDoc(accessToken, {
          title: action.title,
          content: action.content,
          folderName: action.folderName,
        });
        setLastSavedUrl(createdDoc.documentUrl);
        setLastSavedLabel('Abrir documento');
        const docMessage = `Documento "${createdDoc.title}" criado no Google Docs.`;
        setSuccessMsg(docMessage);
        setToast({
          id: Date.now(),
          title: 'Dossiê criado no Google Docs',
          description: docMessage,
          url: createdDoc.documentUrl,
          urlLabel: 'Abrir no Google Docs',
        });
        setDocsRefreshSignal((n) => n + 1);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao atualizar o Google Workspace.');
    } finally {
      setMutating(false);
    }
  };

  const unsyncedCount = pendingLeads.filter((l) => !l.syncedToSheets).length;
  const activeLead = currentLead || pendingLeads[0] || null;

  const content = (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-blue-900">
            Central Google Workspace · Sheets, Drive, Gmail, Calendar, Meet e Docs
          </p>
          <h4 className="mt-1 font-display text-xl sm:text-2xl font-semibold text-slate-900">
            Gerenciar leads, e-mails, reuniões e dossiês
          </h4>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Conecte sua conta Google para salvar diagnósticos em planilhas (padrão:{' '}
            <span className="font-mono text-xs text-slate-700">{DEFAULT_SPREADSHEET_ID}</span>), enviar devolutivas
            pelo Gmail, agendar no Calendar, criar salas no Google Meet e gerar dossiês no Docs.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {accessToken && user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Desconectar</span>
            </button>
          )}
          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {!accessToken ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Conecte sua conta Google</p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Ao conectar, o painel carrega a planilha configurada para enviar os resultados do diagnóstico com 1
                clique, ou permite criar uma nova planilha modelo no Drive.
              </p>
            </div>
            <GoogleSignInButton onClick={handleSignIn} loading={authLoading} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Ou baixe o modelo de planilha (.CSV)</p>
              <p className="mt-1 text-xs text-slate-500">
                Estrutura com 13 colunas ({TEMPLATE_HEADERS.slice(0, 6).join(', ')}...) pronta para importar no Google
                Drive.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadSpreadsheetTemplateCsv}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Baixar Modelo (.CSV)</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Connected account bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
            <div>
              Conectado como <strong className="text-slate-900">{user?.email || 'Conta Google'}</strong>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span className="tabular-nums">
                {pendingLeads.length} lead(s) captado(s) na sessão ({unsyncedCount} pendente(s))
              </span>
            </div>
            <button
              type="button"
              onClick={() => void loadWorkspaceState(accessToken)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:text-blue-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>

          {/* Workspace Service Tabs */}
          <div
            role="tablist"
            aria-label="Serviços do Google Workspace"
            className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
          >
            {(
              [
                { id: 'sheets', label: 'Planilhas', icon: FileSpreadsheet },
                { id: 'gmail', label: 'Gmail', icon: Mail },
                { id: 'calendar', label: 'Agenda', icon: Calendar },
                { id: 'meet', label: 'Meet', icon: Video },
                { id: 'docs', label: 'Docs', icon: FileText },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setErrorMsg(null);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-900 text-white border-blue-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'sheets' && (
            <div role="tabpanel" aria-label="Planilhas" className="space-y-6">
          {/* Active Spreadsheet Target & Save Buttons (prioritized first when connected) */}
          {selectedSpreadsheet && (
            <div className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-5 h-5 text-blue-900 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{selectedSpreadsheet.title}</p>
                    <p className="text-xs text-slate-500">ID: {selectedSpreadsheet.spreadsheetId}</p>
                  </div>
                </div>

                <a
                  href={selectedSpreadsheet.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  <span>Abrir no Google Sheets</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4 border-t border-slate-100">
                <div className="sm:w-64">
                  <label htmlFor="sheet-tab-select" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Aba de destino
                  </label>
                  <select
                    id="sheet-tab-select"
                    value={selectedTab}
                    onChange={(e) => setSelectedTab(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
                  >
                    {selectedSpreadsheet.sheets.map((sheet) => (
                      <option key={sheet.sheetId} value={sheet.title}>
                        {sheet.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {currentLead && (
                    <button
                      type="button"
                      onClick={requestAppendCurrentLead}
                      disabled={mutating || !selectedTab}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Salvar Este Diagnóstico</span>
                    </button>
                  )}

                  {pendingLeads.length > 0 && (
                    <button
                      type="button"
                      onClick={requestSyncPendingLeads}
                      disabled={mutating || !selectedTab}
                      className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 ${
                        currentLead
                          ? 'text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300'
                          : 'text-white bg-blue-900 hover:bg-blue-800'
                      }`}
                    >
                      <Upload className="w-4 h-4" />
                      <span>
                        {unsyncedCount > 0
                          ? `Sincronizar ${unsyncedCount} Lead(s) Pendente(s)`
                          : `Reenviar ${pendingLeads.length} Lead(s)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Switch / Create Spreadsheet Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Select Existing or Configured Sheet */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <p className="text-sm font-semibold text-slate-900">Planilha configurada ou existente</p>
              <p className="text-xs text-slate-500">
                Escolha uma planilha do Drive ou informe a URL/ID de outra planilha do Google Sheets.
              </p>

              {driveFiles.length > 0 && (
                <select
                  value={selectedSpreadsheet?.spreadsheetId || ''}
                  onChange={(e) => {
                    if (e.target.value) void handleInspectSpreadsheet(e.target.value);
                  }}
                  aria-label="Selecionar planilha do Drive"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
                >
                  <option value="">Selecione uma planilha do Drive...</option>
                  {driveFiles.map((file) => (
                    <option key={file.id} value={file.id}>
                      {file.name}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualIdInput}
                  onChange={(e) => setManualIdInput(e.target.value)}
                  placeholder="Cole a URL ou ID da planilha"
                  aria-label="URL ou ID da planilha"
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900"
                />
                <button
                  type="button"
                  onClick={() => void handleInspectSpreadsheet(manualIdInput)}
                  disabled={loadingData || !manualIdInput.trim()}
                  className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Carregar
                </button>
              </div>
            </div>

            {/* Create New Sheet in Drive */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <p className="text-sm font-semibold text-slate-900">Criar planilha modelo no Google Drive</p>
              <p className="text-xs text-slate-500">
                Cria pasta dedicada no Drive e gera a planilha com 2 abas: Leads NeuroPrime (13 colunas + filtro de
                status) e Resumo e Métricas (fórmulas automáticas).
              </p>
              <input
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                aria-label="Nome da nova planilha"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={requestCreateSpreadsheet}
                  disabled={mutating}
                  className="inline-flex items-center justify-center gap-2 flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Criar Modelo no Drive</span>
                </button>
                <button
                  type="button"
                  onClick={downloadSpreadsheetTemplateCsv}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar .CSV</span>
                </button>
              </div>
            </div>
          </div>
            </div>
          )}

          {activeTab === 'gmail' && (
            <div role="tabpanel" aria-label="Gmail">
              <GmailWorkspaceTab
                accessToken={accessToken}
                activeLead={activeLead}
                mutating={mutating}
                onError={setErrorMsg}
                onRequestSendEmail={(payload) =>
                  setPendingConfirmation({ type: 'send_email', ...payload })
                }
              />
            </div>
          )}

          {activeTab === 'calendar' && (
            <div role="tabpanel" aria-label="Agenda">
              <CalendarWorkspaceTab
                accessToken={accessToken}
                activeLead={activeLead}
                mutating={mutating}
                onError={setErrorMsg}
                refreshSignal={calendarRefreshSignal}
                onRequestCreateEvent={(payload) =>
                  setPendingConfirmation({ type: 'create_event', ...payload })
                }
              />
            </div>
          )}

          {activeTab === 'meet' && (
            <div role="tabpanel" aria-label="Meet">
              <MeetWorkspaceTab
                accessToken={accessToken}
                activeLead={activeLead}
                mutating={mutating}
                latestMeetSpace={latestMeetSpace}
                onError={setErrorMsg}
                refreshSignal={meetRefreshSignal}
                onRequestCreateMeet={(payload) =>
                  setPendingConfirmation({ type: 'create_meet', ...payload })
                }
              />
            </div>
          )}

          {activeTab === 'docs' && (
            <div role="tabpanel" aria-label="Docs">
              <DocsWorkspaceTab
                accessToken={accessToken}
                activeLead={activeLead}
                mutating={mutating}
                onError={setErrorMsg}
                refreshSignal={docsRefreshSignal}
                onRequestCreateDoc={(payload) =>
                  setPendingConfirmation({ type: 'create_doc', ...payload })
                }
              />
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="text-sm font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 space-y-3">
          <p>{errorMsg}</p>
          {isNotNativeSheetError && accessToken && (
            <button
              type="button"
              onClick={requestCreateSpreadsheet}
              disabled={mutating}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Criar Planilha Nativa do Google Agora</span>
            </button>
          )}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 text-sm font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{successMsg}</span>
          </div>
          {lastSavedUrl && (
            <a
              href={lastSavedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 underline whitespace-nowrap shrink-0"
            >
              <span>{lastSavedLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Toast Notification for successful Google Workspace updates */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-sm rounded-xl bg-white border border-emerald-200 shadow-lg p-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{toast.description}</p>
              {toast.url && (
                <a
                  href={toast.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:text-blue-700 underline"
                >
                  <span>{toast.urlLabel || 'Abrir no Google Workspace'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Fechar notificação"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Explicit User Confirmation Modal before mutating Google Workspace */}
      {pendingConfirmation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-workspace-title"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <h5 id="confirm-workspace-title" className="font-display text-xl font-semibold text-slate-900">
              {pendingConfirmation.type === 'create_sheet' && 'Confirmar criação no Google Drive'}
              {pendingConfirmation.type === 'append_leads' && 'Confirmar gravação no Google Sheets'}
              {pendingConfirmation.type === 'send_email' && 'Confirmar envio pelo Gmail'}
              {pendingConfirmation.type === 'create_event' && 'Confirmar agendamento no Google Calendar'}
              {pendingConfirmation.type === 'create_meet' && 'Confirmar criação no Google Meet'}
              {pendingConfirmation.type === 'create_doc' && 'Confirmar criação no Google Docs'}
            </h5>

            {pendingConfirmation.type === 'create_sheet' && (
              <p className="text-sm text-slate-600 leading-relaxed">
                Deseja criar a pasta <strong className="text-slate-900">{pendingConfirmation.folderName}</strong> e a
                planilha <strong className="text-slate-900">{pendingConfirmation.title}</strong> na sua conta do Google
                Drive?
              </p>
            )}

            {pendingConfirmation.type === 'append_leads' && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Deseja adicionar <strong className="text-slate-900 tabular-nums">{pendingConfirmation.leads.length}</strong>{' '}
                  registro(s) na aba <strong className="text-slate-900">{pendingConfirmation.sheetTitle}</strong> da
                  planilha <strong className="text-slate-900">{pendingConfirmation.spreadsheetTitle}</strong>?
                </p>
                <ul className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 divide-y divide-slate-200 text-xs text-slate-700">
                  {pendingConfirmation.leads.map((lead) => (
                    <li key={lead.protocolId} className="px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-medium truncate">{lead.name}</span>
                      <span className="text-slate-500 shrink-0 tabular-nums">{lead.protocolId}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pendingConfirmation.type === 'send_email' && (
              <div className="space-y-2.5 text-sm text-slate-600">
                <p>
                  Deseja enviar este e-mail pela sua conta Gmail para{' '}
                  <strong className="text-slate-900">{pendingConfirmation.to}</strong>?
                </p>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                  <p className="font-semibold text-slate-900">Assunto: {pendingConfirmation.subject}</p>
                  <p className="text-slate-600 line-clamp-4 whitespace-pre-line">
                    {pendingConfirmation.bodyPreview}
                  </p>
                </div>
              </div>
            )}

            {pendingConfirmation.type === 'create_event' && (
              <div className="space-y-2.5 text-sm text-slate-600">
                <p>
                  Deseja criar o evento <strong className="text-slate-900">{pendingConfirmation.summary}</strong> no seu
                  Google Calendar para{' '}
                  <strong className="text-slate-900">{pendingConfirmation.displayDateTime}</strong>?
                </p>
                {pendingConfirmation.includeMeet && (
                  <p className="text-xs text-blue-900 font-medium">
                    Um link de videoconferência do Google Meet será gerado automaticamente.
                  </p>
                )}
                {pendingConfirmation.attendeeEmail && (
                  <p className="text-xs text-slate-500">
                    Um convite será enviado para <strong>{pendingConfirmation.attendeeEmail}</strong>.
                  </p>
                )}
              </div>
            )}

            {pendingConfirmation.type === 'create_meet' && (
              <div className="space-y-2 text-sm text-slate-600 leading-relaxed">
                <p>Deseja criar uma nova sala de reunião na sua conta do Google Meet?</p>
                <p className="text-xs text-slate-500">{pendingConfirmation.accessLabel}</p>
              </div>
            )}

            {pendingConfirmation.type === 'create_doc' && (
              <p className="text-sm text-slate-600 leading-relaxed">
                Deseja criar o documento <strong className="text-slate-900">{pendingConfirmation.title}</strong> na
                pasta <strong className="text-slate-900">{pendingConfirmation.folderName}</strong> do Google Docs?
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void executeConfirmedMutation()}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                {pendingConfirmation.type === 'send_email'
                  ? 'Confirmar e Enviar'
                  : 'Confirmar e Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Exportar leads para Google Sheets"
        className="fixed inset-0 z-40 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto"
      >
        <div className="w-full max-w-3xl rounded-xl bg-slate-50 border border-slate-200 p-6 sm:p-8 shadow-xl my-8">
          {content}
        </div>
      </div>
    );
  }

  return <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 sm:p-8">{content}</div>;
}
