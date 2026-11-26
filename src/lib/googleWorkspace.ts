import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.acls',
  'https://www.googleapis.com/auth/calendar.acls.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/calendar.calendarlist',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.calendars',
  'https://www.googleapis.com/auth/calendar.calendars.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.events.owned',
  'https://www.googleapis.com/auth/calendar.events.owned.readonly',
  'https://www.googleapis.com/auth/calendar.events.public.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/calendar.freebusy',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.settings.readonly',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/meetings.space.readonly',
  'https://www.googleapis.com/auth/meetings.space.settings',
] as const;

const LEGACY_XLSX_SPREADSHEET_ID = '11QSVMwPIileoMBRccvO9VzohIZba86EA';

export const DEFAULT_SPREADSHEET_ID = extractSpreadsheetId(
  import.meta.env.VITE_DEFAULT_SPREADSHEET_ID?.trim() || '1WfAbpS--qszm9gIyp_hqq9wleXn5pLgggfms-E95VD4'
);

const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'consent',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface WorkspaceSpreadsheetFile {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: Array<{
    sheetId: number;
    title: string;
  }>;
}

export interface CapturedLeadRecord {
  protocolId: string;
  receivedAt: string;
  name: string;
  email: string;
  phone: string;
  overallIndex: number | null;
  overallSeverity: string;
  primaryPillar: string;
  profissionalPct: number | null;
  emocionalPct: number | null;
  relacionamentosPct: number | null;
  syncedToSheets: boolean;
  spreadsheetId?: string;
}

export function initAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else {
      if (!isSigningIn) {
        cachedAccessToken = null;
      }
      onAuthFailure?.(user);
    }
  });
}

export async function googleSignIn(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter o token de acesso do Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'este domínio';
      throw new Error(
        `Domínio "${host}" não autorizado no Firebase Authentication. Adicione-o em Authentication > Settings > Authorized domains.`
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('O navegador bloqueou a janela de login do Google. Permita popups para este site e tente novamente.');
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('A janela de login do Google foi fechada antes de concluir a autorização.');
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export async function logout(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const sheetsMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (sheetsMatch?.[1]) return sheetsMatch[1];
  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9-_]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  const queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9-_]+)/);
  if (queryMatch?.[1]) return queryMatch[1];
  return trimmed;
}

const SAVED_SPREADSHEET_KEY = 'neuroprime_spreadsheet_id';

export function getPreferredSpreadsheetId(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(SAVED_SPREADSHEET_KEY)?.trim();
      if (saved && saved !== LEGACY_XLSX_SPREADSHEET_ID) {
        return saved;
      }
      if (saved === LEGACY_XLSX_SPREADSHEET_ID) {
        window.localStorage.removeItem(SAVED_SPREADSHEET_KEY);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }
  return DEFAULT_SPREADSHEET_ID;
}

export function savePreferredSpreadsheetId(spreadsheetId: string): void {
  if (typeof window !== 'undefined' && spreadsheetId.trim()) {
    try {
      window.localStorage.setItem(SAVED_SPREADSHEET_KEY, spreadsheetId.trim());
    } catch {
      // Ignore storage access restrictions
    }
  }
}

async function workspaceFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const payload = data as { error?: string; code?: string };
    const message =
      payload.error || `Erro na comunicação com Google Workspace (${response.status}).`;
    const err = new Error(message) as Error & { code?: string };
    err.code = payload.code;
    throw err;
  }
  return data as T;
}

export async function fetchPendingLeads(accessToken: string): Promise<CapturedLeadRecord[]> {
  const res = await workspaceFetch<{ leads: CapturedLeadRecord[] }>('/api/workspace/leads', accessToken);
  return res.leads;
}

export async function listDriveSpreadsheets(accessToken: string): Promise<WorkspaceSpreadsheetFile[]> {
  const res = await workspaceFetch<{ files: WorkspaceSpreadsheetFile[] }>('/api/workspace/files', accessToken);
  return res.files;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  return workspaceFetch<SpreadsheetMetadata>(
    `/api/workspace/spreadsheets/${encodeURIComponent(spreadsheetId)}`,
    accessToken
  );
}

export async function createNeuroPrimeSpreadsheet(
  accessToken: string,
  title: string,
  folderName?: string
): Promise<SpreadsheetMetadata & { folderName?: string }> {
  return workspaceFetch<SpreadsheetMetadata & { folderName?: string }>('/api/workspace/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({ title, folderName }),
  });
}

export async function appendLeadsToSpreadsheet(
  accessToken: string,
  params: {
    spreadsheetId: string;
    sheetTitle: string;
    leads: CapturedLeadRecord[];
  }
): Promise<{ updatedRows: number; spreadsheetUrl: string }> {
  return workspaceFetch<{ updatedRows: number; spreadsheetUrl: string }>(
    `/api/workspace/spreadsheets/${encodeURIComponent(params.spreadsheetId)}/append`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        sheetTitle: params.sheetTitle,
        leads: params.leads,
      }),
    }
  );
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

export interface CalendarEventSummary {
  id: string;
  summary: string;
  description?: string;
  start: string;
  end: string;
  htmlLink?: string;
  hangoutLink?: string;
  attendees: string[];
}

export interface GoogleMeetSpace {
  name: string;
  meetingUri: string;
  meetingCode: string;
  accessType?: string;
}

export interface GoogleMeetConferenceRecord {
  name: string;
  startTime: string;
  endTime?: string;
  space?: string;
}

export interface GoogleDocFileSummary {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export interface GoogleDocPreview {
  documentId: string;
  title: string;
  documentUrl: string;
  content: string;
}

export async function listGmailMessages(
  accessToken: string,
  query?: string
): Promise<GmailMessageSummary[]> {
  const qs = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  const res = await workspaceFetch<{ messages: GmailMessageSummary[] }>(
    `/api/workspace/gmail/messages${qs}`,
    accessToken
  );
  return res.messages;
}

export async function sendGmailMessage(
  accessToken: string,
  params: { to: string; subject: string; rawMime: string }
): Promise<{ id: string; threadId?: string }> {
  return workspaceFetch<{ id: string; threadId?: string }>('/api/workspace/gmail/send', accessToken, {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function listCalendarEvents(accessToken: string): Promise<CalendarEventSummary[]> {
  const res = await workspaceFetch<{ events: CalendarEventSummary[] }>(
    '/api/workspace/calendar/events',
    accessToken
  );
  return res.events;
}

export async function createCalendarEvent(
  accessToken: string,
  params: {
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    attendeeEmail?: string;
    includeMeet?: boolean;
  }
): Promise<CalendarEventSummary> {
  return workspaceFetch<CalendarEventSummary>('/api/workspace/calendar/events', accessToken, {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function createMeetSpace(
  accessToken: string,
  accessType: 'OPEN' | 'TRUSTED' | 'RESTRICTED' = 'TRUSTED'
): Promise<GoogleMeetSpace> {
  return workspaceFetch<GoogleMeetSpace>('/api/workspace/meet/spaces', accessToken, {
    method: 'POST',
    body: JSON.stringify({ accessType }),
  });
}

export async function listMeetConferences(
  accessToken: string
): Promise<GoogleMeetConferenceRecord[]> {
  const res = await workspaceFetch<{ conferenceRecords: GoogleMeetConferenceRecord[] }>(
    '/api/workspace/meet/conferences',
    accessToken
  );
  return res.conferenceRecords;
}

export async function listGoogleDocs(accessToken: string): Promise<GoogleDocFileSummary[]> {
  const res = await workspaceFetch<{ files: GoogleDocFileSummary[] }>(
    '/api/workspace/docs',
    accessToken
  );
  return res.files;
}

export async function getGoogleDocPreview(
  accessToken: string,
  documentId: string
): Promise<GoogleDocPreview> {
  return workspaceFetch<GoogleDocPreview>(
    `/api/workspace/docs/${encodeURIComponent(documentId)}`,
    accessToken
  );
}

export async function createNeuroPrimeGoogleDoc(
  accessToken: string,
  params: {
    title: string;
    content: string;
    folderName?: string;
  }
): Promise<GoogleDocPreview> {
  return workspaceFetch<GoogleDocPreview>('/api/workspace/docs', accessToken, {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
