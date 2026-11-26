import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const SPREADSHEET_ID_RE = /^[a-zA-Z0-9_-]{10,120}$/;

const SHEET_HEADERS = [
  'Protocolo',
  'Data/Hora',
  'Nome',
  'E-mail',
  'WhatsApp',
  'Índice Geral (%)',
  'Nível',
  'Pilar Prioritário',
  'Profissional (%)',
  'Emocional (%)',
  'Relacionamentos (%)',
  'Status de Contato',
  'Observações',
];

interface CapturedLeadRecord {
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

const capturedLeads: CapturedLeadRecord[] = [];

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

interface LeadPayload {
  name: string;
  email: string;
  phone: string;
  consent: boolean;
  eventId?: string;
  gaClientId?: string;
  sourceUrl?: string;
  diagnostic?: {
    overallIndex: number;
    overallSeverity: string;
    primaryPillar: string;
    pillarScores: Record<string, number>;
  };
}

async function dispatchGa4MeasurementLead(
  payload: LeadPayload,
  protocolId: string
): Promise<{ sent: boolean; reason?: string }> {
  const measurementId = (
    process.env.GA_MEASUREMENT_ID ||
    process.env.VITE_GA_MEASUREMENT_ID ||
    'G-FHG5LRG8R9'
  ).trim();
  const apiSecret = process.env.GA_API_SECRET?.trim();

  if (!measurementId || !apiSecret) {
    return { sent: false, reason: 'ga4_secret_not_configured' };
  }

  const rawClientId = typeof payload.gaClientId === 'string' ? payload.gaClientId.trim() : '';
  const clientId = /^[a-zA-Z0-9._-]{4,80}$/.test(rawClientId)
    ? rawClientId
    : payload.eventId && /^[a-zA-Z0-9._-]{4,80}$/.test(payload.eventId)
      ? payload.eventId
      : protocolId;

  const endpoint = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(
    measurementId
  )}&api_secret=${encodeURIComponent(apiSecret)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      events: [
        {
          name: 'generate_lead',
          params: {
            currency: 'BRL',
            value: 1,
            protocol_id: protocolId,
            primary_pillar: payload.diagnostic?.primaryPillar || '',
            overall_index: payload.diagnostic?.overallIndex ?? 0,
            overall_severity: payload.diagnostic?.overallSeverity || '',
            engagement_time_msec: 1,
          },
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`GA4 Measurement Protocol error (${response.status})`);
  }

  return { sent: true };
}

async function dispatchMetaCapiLead(
  payload: LeadPayload,
  clientIp: string | undefined,
  userAgent: string | undefined
): Promise<{ sent: boolean; reason?: string }> {
  const pixelId = (
    process.env.META_PIXEL_ID ||
    process.env.VITE_META_PIXEL_ID ||
    '2079766132822347'
  ).trim();
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN?.trim();

  if (!pixelId || !accessToken) {
    return { sent: false, reason: 'capi_not_configured' };
  }

  const firstName = payload.name.trim().split(/\s+/)[0] || '';
  const normalizedPhone = normalizePhone(payload.phone);

  const eventPayload: Record<string, unknown> = {
    event_name: 'Lead',
    event_time: Math.floor(Date.now() / 1000),
    action_source: 'website',
    event_source_url: payload.sourceUrl || process.env.APP_URL || 'https://www.metodoneuroprime.com.br/',
    user_data: {
      em: [sha256(payload.email)],
      ph: [sha256(normalizedPhone)],
      fn: [sha256(firstName)],
      client_ip_address: clientIp,
      client_user_agent: userAgent,
    },
    custom_data: {
      content_name: 'Diagnóstico Método NeuroPrime',
      primary_pillar: payload.diagnostic?.primaryPillar,
      overall_index: payload.diagnostic?.overallIndex,
    },
  };

  if (payload.eventId) {
    eventPayload.event_id = payload.eventId;
  }

  const body: Record<string, unknown> = {
    data: [eventPayload],
  };

  const testCode = process.env.META_TEST_EVENT_CODE?.trim();
  if (testCode) {
    body.test_event_code = testCode;
  }

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Meta CAPI error (${response.status}): ${errText}`);
  }

  return { sent: true };
}

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

async function requireVerifiedGoogleToken(
  req: Request,
  res: Response,
  requiredAnyScopes: string[] = ['https://www.googleapis.com/auth/spreadsheets'],
  missingScopeMessage = 'Permissão para o Google Workspace não foi marcada no login. Reconecte e autorize os serviços solicitados.'
): Promise<string | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Token de acesso do Google ausente.',
      code: 'AUTH_EXPIRED',
    });
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      error: 'Token de acesso do Google inválido.',
      code: 'AUTH_EXPIRED',
    });
    return null;
  }

  try {
    const verifyRes = await fetch('https://oauth2.googleapis.com/tokeninfo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ access_token: token }).toString(),
    });

    if (!verifyRes.ok) {
      res.status(401).json({
        error: 'Sessão Google expirada ou inválida. Clique em conectar novamente.',
        code: 'AUTH_EXPIRED',
      });
      return null;
    }

    const info = (await verifyRes.json()) as { scope?: string; expires_in?: string };
    const grantedScopes = (info.scope || '').split(/\s+/).filter(Boolean);
    if (
      requiredAnyScopes.length > 0 &&
      !requiredAnyScopes.some((scope) => grantedScopes.includes(scope))
    ) {
      res.status(403).json({
        error: missingScopeMessage,
        code: 'MISSING_SCOPE',
      });
      return null;
    }

    return token;
  } catch {
    res.status(502).json({
      error: 'Não foi possível validar a sessão com os servidores do Google.',
    });
    return null;
  }
}

async function findOrCreateDriveFolder(token: string, folderName: string): Promise<string | null> {
  const escapedFolder = folderName.replace(/'/g, "\\'");
  const searchQ = encodeURIComponent(
    `name='${escapedFolder}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const folderSearchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${searchQ}&fields=files(id,name)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (folderSearchRes.ok) {
    const folderSearchData = (await folderSearchRes.json()) as { files?: Array<{ id: string }> };
    if (folderSearchData.files && folderSearchData.files.length > 0) {
      return folderSearchData.files[0].id;
    }
  }

  const createFolderRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (createFolderRes.ok) {
    const createdFolder = (await createFolderRes.json()) as { id?: string };
    return createdFolder.id || null;
  }
  return null;
}

function formatLeadRow(lead: CapturedLeadRecord): Array<string | number> {
  return [
    lead.protocolId,
    lead.receivedAt,
    lead.name,
    lead.email,
    lead.phone,
    lead.overallIndex ?? '',
    lead.overallSeverity || '',
    lead.primaryPillar || '',
    lead.profissionalPct ?? '',
    lead.emocionalPct ?? '',
    lead.relacionamentosPct ?? '',
    'Novo',
    '',
  ];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'metodo-neuroprime' });
  });

  app.post('/api/leads', async (req, res) => {
    const body = req.body as Partial<LeadPayload>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const consent = Boolean(body.consent);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Informe seu nome completo.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Informe um e-mail válido.' });
    }
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 13) {
      return res.status(400).json({ error: 'Informe um número de WhatsApp válido com DDD.' });
    }
    if (!consent) {
      return res.status(400).json({ error: 'É necessário concordar com o tratamento dos dados para liberar o relatório.' });
    }

    const protocolId = `NP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const receivedAt = new Date().toISOString();

    const record: CapturedLeadRecord = {
      protocolId,
      receivedAt,
      name,
      email,
      phone,
      overallIndex: typeof body.diagnostic?.overallIndex === 'number' ? body.diagnostic.overallIndex : null,
      overallSeverity: typeof body.diagnostic?.overallSeverity === 'string' ? body.diagnostic.overallSeverity : '',
      primaryPillar: typeof body.diagnostic?.primaryPillar === 'string' ? body.diagnostic.primaryPillar : '',
      profissionalPct:
        typeof body.diagnostic?.pillarScores?.profissional === 'number'
          ? body.diagnostic.pillarScores.profissional
          : null,
      emocionalPct:
        typeof body.diagnostic?.pillarScores?.emocional === 'number'
          ? body.diagnostic.pillarScores.emocional
          : null,
      relacionamentosPct:
        typeof body.diagnostic?.pillarScores?.relacionamentos === 'number'
          ? body.diagnostic.pillarScores.relacionamentos
          : null,
      syncedToSheets: false,
    };

    capturedLeads.unshift(record);
    if (capturedLeads.length > 500) {
      capturedLeads.length = 500;
    }

    let capiStatus: { sent: boolean; reason?: string } = { sent: false };
    let ga4Status: { sent: boolean; reason?: string } = { sent: false };

    const leadDispatchPayload: LeadPayload = {
      name,
      email,
      phone,
      consent,
      eventId: body.eventId,
      gaClientId: typeof body.gaClientId === 'string' ? body.gaClientId : undefined,
      sourceUrl: body.sourceUrl,
      diagnostic: body.diagnostic,
    };

    try {
      const forwardedFor = req.headers['x-forwarded-for'];
      const clientIp =
        typeof forwardedFor === 'string' ? forwardedFor.split(',')[0].trim() : req.socket.remoteAddress;
      capiStatus = await dispatchMetaCapiLead(
        leadDispatchPayload,
        clientIp,
        req.headers['user-agent']
      );
    } catch (err) {
      console.error('Meta CAPI dispatch failed:', err);
      capiStatus = { sent: false, reason: 'capi_dispatch_error' };
    }

    try {
      ga4Status = await dispatchGa4MeasurementLead(leadDispatchPayload, protocolId);
    } catch (err) {
      console.error('GA4 Measurement Protocol dispatch failed:', err);
      ga4Status = { sent: false, reason: 'ga4_dispatch_error' };
    }

    return res.status(201).json({
      ok: true,
      protocolId,
      receivedAt,
      lead: record,
      attribution: capiStatus,
      ga4Attribution: ga4Status,
    });
  });

  // Authenticated Google Workspace Routes
  app.get('/api/workspace/leads', async (req, res) => {
    const token = await requireVerifiedGoogleToken(req, res, []);
    if (!token) return;
    return res.json({ leads: capturedLeads });
  });

  app.get('/api/workspace/files', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://www.googleapis.com/auth/drive.file',
        'https://www.googleapis.com/auth/drive',
        'https://www.googleapis.com/auth/drive.readonly',
        'https://www.googleapis.com/auth/spreadsheets',
      ],
      'Permissão do Google Drive não foi concedida no login. Reconecte e autorize o Drive.'
    );
    if (!token) return;

    try {
      const query = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
      const fields = encodeURIComponent('files(id,name,webViewLink,modifiedTime)');
      const driveRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime%20desc&pageSize=20&fields=${fields}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await driveRes.json();
      if (!driveRes.ok) {
        return res.status(driveRes.status).json({
          error: data.error?.message || 'Erro ao listar planilhas no Google Drive.',
        });
      }
      return res.json({ files: data.files || [] });
    } catch {
      return res.status(500).json({ error: 'Falha ao consultar arquivos no Google Drive.' });
    }
  });

  app.get('/api/workspace/spreadsheets/:id', async (req, res) => {
    const token = await requireVerifiedGoogleToken(req, res);
    if (!token) return;

    const spreadsheetId = req.params.id;
    if (!SPREADSHEET_ID_RE.test(spreadsheetId)) {
      return res.status(400).json({ error: 'ID da planilha inválido.' });
    }

    try {
      const fields = encodeURIComponent('spreadsheetId,properties.title,spreadsheetUrl,sheets.properties(sheetId,title)');
      const sheetsRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=${fields}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await sheetsRes.json();
      if (!sheetsRes.ok) {
        const rawMessage: string = data.error?.message || '';
        console.error(`Google Sheets metadata error (${sheetsRes.status}) for ${spreadsheetId}: ${rawMessage}`);

        if (
          sheetsRes.status === 400 &&
          rawMessage.toLowerCase().includes('not supported for this document')
        ) {
          return res.status(400).json({
            code: 'NOT_NATIVE_GOOGLE_SHEET',
            error:
              'Este arquivo no Google Drive não está no formato nativo do Planilhas Google (é um arquivo enviado como .CSV ou .XLSX). No Google Drive, abra o arquivo > "Abrir com Planilhas Google" > "Arquivo > Salvar como Planilhas Google" e cole o novo link, ou crie uma planilha nativa com 1 clique.',
          });
        }
        if (sheetsRes.status === 403) {
          return res.status(403).json({
            code: 'PERMISSION_DENIED',
            error:
              'Sua conta Google não tem permissão para acessar/editar esta planilha. Verifique o compartilhamento no Drive ou crie uma nova planilha modelo.',
          });
        }
        if (sheetsRes.status === 404) {
          return res.status(404).json({
            code: 'NOT_FOUND',
            error:
              'Planilha não encontrada no Google Drive desta conta. Confira o ID/URL ou crie uma nova planilha modelo.',
          });
        }
        return res.status(sheetsRes.status).json({
          error: rawMessage || 'Não foi possível ler os metadados da planilha.',
        });
      }

      return res.json({
        spreadsheetId: data.spreadsheetId,
        title: data.properties?.title || 'Planilha sem título',
        spreadsheetUrl: data.spreadsheetUrl,
        sheets: (data.sheets || []).map((s: { properties?: { sheetId?: number; title?: string } }) => ({
          sheetId: s.properties?.sheetId ?? 0,
          title: s.properties?.title ?? 'Página1',
        })),
      });
    } catch {
      return res.status(500).json({ error: 'Falha ao acessar Google Sheets.' });
    }
  });

  app.post('/api/workspace/spreadsheets', async (req, res) => {
    const token = await requireVerifiedGoogleToken(req, res);
    if (!token) return;

    const title =
      typeof req.body?.title === 'string' && req.body.title.trim().length > 0
        ? req.body.title.trim().slice(0, 120)
        : 'Método NeuroPrime — Modelo de Leads';
    const folderName =
      typeof req.body?.folderName === 'string' && req.body.folderName.trim().length > 0
        ? req.body.folderName.trim().slice(0, 80)
        : 'Método NeuroPrime — Drive';

    try {
      // 1. Find or create target Drive folder
      const folderId = await findOrCreateDriveFolder(token, folderName);

      // 2. Create 2-tab template spreadsheet (Leads NeuroPrime + Resumo e Métricas)
      const leadsTabTitle = 'Leads NeuroPrime';
      const summaryTabTitle = 'Resumo e Métricas';
      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          properties: { title },
          sheets: [
            {
              properties: {
                title: leadsTabTitle,
                gridProperties: { frozenRowCount: 1 },
              },
            },
            {
              properties: {
                title: summaryTabTitle,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          ],
        }),
      });
      const createdData = await createRes.json();
      if (!createRes.ok) {
        return res.status(createRes.status).json({
          error: createdData.error?.message || 'Não foi possível criar a planilha no Google Sheets.',
        });
      }

      const spreadsheetId: string = createdData.spreadsheetId;
      const leadsSheetId: number = createdData.sheets?.[0]?.properties?.sheetId ?? 0;
      const summarySheetId: number = createdData.sheets?.[1]?.properties?.sheetId ?? 1;

      // 3. Move spreadsheet into the Drive folder if folder was created/found
      if (folderId && SPREADSHEET_ID_RE.test(spreadsheetId)) {
        await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?addParents=${encodeURIComponent(folderId)}&fields=id`,
          {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` },
          }
        ).catch(() => {});
      }

      // 4. Write header row in Leads NeuroPrime
      const headerRange = encodeURIComponent(`${quoteSheetTitle(leadsTabTitle)}!A1:M1`);
      const headerRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${headerRange}?valueInputOption=RAW`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            values: [SHEET_HEADERS],
          }),
        }
      );
      if (!headerRes.ok) {
        const headerErr = await headerRes.json().catch(() => ({}));
        console.error('Failed writing template headers:', headerRes.status, headerErr);
      }

      // 5. Write executive summary formulas in Resumo e Métricas
      const summaryRange = encodeURIComponent(`${quoteSheetTitle(summaryTabTitle)}!A1:B10`);
      const summaryRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${summaryRange}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            values: [
              ['Indicador — Método NeuroPrime', 'Valor'],
              ['Total de Leads Captados', `=COUNTA('${leadsTabTitle}'!A2:A)`],
              ['Média do Índice Geral (%)', `=IFERROR(ROUND(AVERAGE('${leadsTabTitle}'!F2:F), 1), 0)`],
              ['Pilar Prioritário: Profissional', `=COUNTIF('${leadsTabTitle}'!H2:H, "Profissional")`],
              ['Pilar Prioritário: Emocional', `=COUNTIF('${leadsTabTitle}'!H2:H, "Emocional")`],
              ['Pilar Prioritário: Relacionamentos', `=COUNTIF('${leadsTabTitle}'!H2:H, "Relacionamentos")`],
              ['Nível Crítico', `=COUNTIF('${leadsTabTitle}'!G2:G, "Crítico")`],
              ['Nível Elevado', `=COUNTIF('${leadsTabTitle}'!G2:G, "Elevado")`],
              ['Status: Novo', `=COUNTIF('${leadsTabTitle}'!L2:L, "Novo")`],
              ['Status: Devolutiva realizada', `=COUNTIF('${leadsTabTitle}'!L2:L, "Devolutiva realizada")`],
            ],
          }),
        }
      );
      if (!summaryRes.ok) {
        const summaryErr = await summaryRes.json().catch(() => ({}));
        console.error('Failed writing summary formulas:', summaryRes.status, summaryErr);
      }

      // 6. Apply clean formatting (header styling, column widths, status dropdown validation)
      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [
              {
                repeatCell: {
                  range: {
                    sheetId: leadsSheetId,
                    startRowIndex: 0,
                    endRowIndex: 1,
                    startColumnIndex: 0,
                    endColumnIndex: SHEET_HEADERS.length,
                  },
                  cell: {
                    userEnteredFormat: {
                      backgroundColor: { red: 0.118, green: 0.227, blue: 0.541 },
                      textFormat: {
                        foregroundColor: { red: 1, green: 1, blue: 1 },
                        bold: true,
                        fontSize: 10,
                      },
                      verticalAlignment: 'MIDDLE',
                    },
                  },
                  fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
                },
              },
              {
                repeatCell: {
                  range: {
                    sheetId: summarySheetId,
                    startRowIndex: 0,
                    endRowIndex: 1,
                    startColumnIndex: 0,
                    endColumnIndex: 2,
                  },
                  cell: {
                    userEnteredFormat: {
                      backgroundColor: { red: 0.059, green: 0.09, blue: 0.165 },
                      textFormat: {
                        foregroundColor: { red: 1, green: 1, blue: 1 },
                        bold: true,
                        fontSize: 10,
                      },
                    },
                  },
                  fields: 'userEnteredFormat(backgroundColor,textFormat)',
                },
              },
              {
                setDataValidation: {
                  range: {
                    sheetId: leadsSheetId,
                    startRowIndex: 1,
                    endRowIndex: 1000,
                    startColumnIndex: 11,
                    endColumnIndex: 12,
                  },
                  rule: {
                    condition: {
                      type: 'ONE_OF_LIST',
                      values: [
                        { userEnteredValue: 'Novo' },
                        { userEnteredValue: 'Em contato' },
                        { userEnteredValue: 'Devolutiva realizada' },
                        { userEnteredValue: 'Aguardando retorno' },
                        { userEnteredValue: 'Encerrado' },
                      ],
                    },
                    showCustomUi: true,
                    strict: false,
                  },
                },
              },
              {
                autoResizeDimensions: {
                  dimensions: {
                    sheetId: leadsSheetId,
                    dimension: 'COLUMNS',
                    startIndex: 0,
                    endIndex: SHEET_HEADERS.length,
                  },
                },
              },
              {
                autoResizeDimensions: {
                  dimensions: {
                    sheetId: summarySheetId,
                    dimension: 'COLUMNS',
                    startIndex: 0,
                    endIndex: 2,
                  },
                },
              },
            ],
          }),
        }
      ).catch(() => {});

      return res.status(201).json({
        spreadsheetId,
        title: createdData.properties?.title || title,
        spreadsheetUrl: createdData.spreadsheetUrl,
        folderName,
        sheets: [
          { sheetId: leadsSheetId, title: leadsTabTitle },
          { sheetId: summarySheetId, title: summaryTabTitle },
        ],
      });
    } catch {
      return res.status(500).json({ error: 'Erro ao criar planilha no Google Drive.' });
    }
  });

  app.post('/api/workspace/spreadsheets/:id/append', async (req, res) => {
    const token = await requireVerifiedGoogleToken(req, res);
    if (!token) return;

    const spreadsheetId = req.params.id;
    if (!SPREADSHEET_ID_RE.test(spreadsheetId)) {
      return res.status(400).json({ error: 'ID da planilha inválido.' });
    }

    const sheetTitle = typeof req.body?.sheetTitle === 'string' ? req.body.sheetTitle.trim() : '';
    const leadsInput = Array.isArray(req.body?.leads) ? (req.body.leads as CapturedLeadRecord[]) : [];

    if (!sheetTitle || sheetTitle.length > 100) {
      return res.status(400).json({ error: 'Nome da aba da planilha inválido.' });
    }
    if (leadsInput.length === 0 || leadsInput.length > 500) {
      return res.status(400).json({ error: 'Nenhum registro válido informado para gravação.' });
    }

    try {
      const quotedSheetTitle = quoteSheetTitle(sheetTitle);
      // Check if target tab already has headers; if row 1 is completely empty, prepend header row
      const checkRange = encodeURIComponent(`${quotedSheetTitle}!A1:M1`);
      const checkRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${checkRange}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      let needsHeader = false;
      if (checkRes.ok) {
        const checkData = (await checkRes.json()) as { values?: unknown[][] };
        const firstRow = checkData.values?.[0] || [];
        const hasAnyHeaderCell = firstRow.some((cell) => String(cell ?? '').trim().length > 0);
        if (!hasAnyHeaderCell) {
          needsHeader = true;
        }
      }

      const values: Array<Array<string | number>> = [];
      if (needsHeader) {
        values.push(SHEET_HEADERS);
      }
      for (const lead of leadsInput) {
        values.push(formatLeadRow(lead));
      }

      const appendRange = encodeURIComponent(`${quotedSheetTitle}!A1`);
      const appendRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${appendRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values }),
        }
      );

      const appendData = await appendRes.json();
      if (!appendRes.ok) {
        const rawMessage: string = appendData.error?.message || '';
        console.error(`Google Sheets append error (${appendRes.status}) for ${spreadsheetId}: ${rawMessage}`);

        if (
          appendRes.status === 400 &&
          rawMessage.toLowerCase().includes('not supported for this document')
        ) {
          return res.status(400).json({
            code: 'NOT_NATIVE_GOOGLE_SHEET',
            error:
              'Este arquivo no Google Drive não está no formato nativo do Planilhas Google (.CSV ou .XLSX). Converta para Planilhas Google ou crie uma planilha modelo pelo painel.',
          });
        }
        if (appendRes.status === 403) {
          return res.status(403).json({
            code: 'PERMISSION_DENIED',
            error:
              'Sua conta Google não tem permissão de edição nesta planilha. Verifique se ela pertence à sua conta ou está compartilhada como Editor.',
          });
        }
        return res.status(appendRes.status).json({
          error: rawMessage || 'Não foi possível gravar linhas na planilha.',
        });
      }

      // Mark synced leads in memory
      const syncedProtocols = new Set(leadsInput.map((l) => l.protocolId));
      for (const stored of capturedLeads) {
        if (syncedProtocols.has(stored.protocolId)) {
          stored.syncedToSheets = true;
          stored.spreadsheetId = spreadsheetId;
        }
      }

      return res.json({
        updatedRows: leadsInput.length,
        spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
      });
    } catch {
      return res.status(500).json({ error: 'Falha ao gravar registros no Google Sheets.' });
    }
  });

  // Gmail API Routes
  app.get('/api/workspace/gmail/messages', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://mail.google.com/',
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/gmail.modify',
        'https://www.googleapis.com/auth/gmail.metadata',
      ],
      'Permissão de leitura do Gmail não foi autorizada no login. Reconecte e marque o acesso ao Gmail.'
    );
    if (!token) return;

    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    try {
      const listParams = new URLSearchParams({ maxResults: '8' });
      if (rawQuery) listParams.set('q', rawQuery);
      const listRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages?${listParams.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const listData = (await listRes.json()) as {
        messages?: Array<{ id: string; threadId: string }>;
        error?: { message?: string };
      };
      if (!listRes.ok) {
        return res.status(listRes.status).json({
          error: listData.error?.message || 'Não foi possível listar mensagens do Gmail.',
        });
      }

      const items = (listData.messages || []).slice(0, 8);
      const details = await Promise.all(
        items.map(async (item) => {
          const msgRes = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
              item.id
            )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (!msgRes.ok) return null;
          const msgData = (await msgRes.json()) as {
            id: string;
            threadId: string;
            snippet?: string;
            payload?: { headers?: Array<{ name?: string; value?: string }> };
          };
          const headers = msgData.payload?.headers || [];
          const findHeader = (name: string) =>
            headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

          return {
            id: msgData.id,
            threadId: msgData.threadId,
            subject: findHeader('Subject') || '(Sem assunto)',
            from: findHeader('From') || 'Remetente desconhecido',
            date: findHeader('Date') || '',
            snippet: msgData.snippet || '',
          };
        })
      );

      return res.json({ messages: details.filter(Boolean) });
    } catch {
      return res.status(500).json({ error: 'Falha ao consultar mensagens no Gmail.' });
    }
  });

  app.post('/api/workspace/gmail/send', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://mail.google.com/',
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.compose',
        'https://www.googleapis.com/auth/gmail.modify',
      ],
      'Permissão para enviar e-mails pelo Gmail não foi autorizada no login. Reconecte e marque as caixas do Gmail.'
    );
    if (!token) return;

    const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const rawMime = typeof req.body?.rawMime === 'string' ? req.body.rawMime.trim() : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return res.status(400).json({ error: 'Informe um e-mail de destinatário válido.' });
    }
    if (!subject) {
      return res.status(400).json({ error: 'Informe o assunto do e-mail.' });
    }
    if (!rawMime || !/^[A-Za-z0-9_-]+$/.test(rawMime)) {
      return res.status(400).json({ error: 'Conteúdo do e-mail inválido.' });
    }

    try {
      const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: rawMime }),
      });
      const sendData = (await sendRes.json()) as {
        id?: string;
        threadId?: string;
        error?: { message?: string };
      };
      if (!sendRes.ok) {
        return res.status(sendRes.status).json({
          error: sendData.error?.message || 'Não foi possível enviar o e-mail via Gmail.',
        });
      }
      return res.status(201).json({
        id: sendData.id || '',
        threadId: sendData.threadId,
      });
    } catch {
      return res.status(500).json({ error: 'Falha ao enviar e-mail pelo Gmail.' });
    }
  });

  // Google Calendar API Routes
  app.get('/api/workspace/calendar/events', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/calendar.readonly',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar.events.readonly',
        'https://www.googleapis.com/auth/calendar.events.owned',
        'https://www.googleapis.com/auth/calendar.events.owned.readonly',
      ],
      'Permissão do Google Calendar não foi autorizada no login. Reconecte e marque as caixas da agenda.'
    );
    if (!token) return;

    try {
      const params = new URLSearchParams({
        timeMin: new Date().toISOString(),
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '10',
      });
      const calRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const calData = (await calRes.json()) as {
        items?: Array<{
          id?: string;
          summary?: string;
          description?: string;
          htmlLink?: string;
          hangoutLink?: string;
          start?: { dateTime?: string; date?: string };
          end?: { dateTime?: string; date?: string };
          attendees?: Array<{ email?: string }>;
        }>;
        error?: { message?: string };
      };
      if (!calRes.ok) {
        return res.status(calRes.status).json({
          error: calData.error?.message || 'Não foi possível listar eventos do Google Calendar.',
        });
      }

      const events = (calData.items || []).map((ev) => ({
        id: ev.id || '',
        summary: ev.summary || '(Sem título)',
        description: ev.description || '',
        start: ev.start?.dateTime || ev.start?.date || '',
        end: ev.end?.dateTime || ev.end?.date || '',
        htmlLink: ev.htmlLink,
        hangoutLink: ev.hangoutLink,
        attendees: (ev.attendees || []).map((a) => a.email || '').filter(Boolean),
      }));

      return res.json({ events });
    } catch {
      return res.status(500).json({ error: 'Falha ao consultar eventos no Google Calendar.' });
    }
  });

  app.post('/api/workspace/calendar/events', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar.events.owned',
      ],
      'Permissão para criar eventos no Google Calendar não foi autorizada no login.'
    );
    if (!token) return;

    const summary = typeof req.body?.summary === 'string' ? req.body.summary.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const startIso = typeof req.body?.startIso === 'string' ? req.body.startIso.trim() : '';
    const endIso = typeof req.body?.endIso === 'string' ? req.body.endIso.trim() : '';
    const attendeeEmail = typeof req.body?.attendeeEmail === 'string' ? req.body.attendeeEmail.trim() : '';
    const includeMeet = Boolean(req.body?.includeMeet);

    if (!summary) {
      return res.status(400).json({ error: 'Informe o título do agendamento.' });
    }
    if (Number.isNaN(Date.parse(startIso)) || Number.isNaN(Date.parse(endIso))) {
      return res.status(400).json({ error: 'Horário de início ou término inválido.' });
    }
    if (attendeeEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(attendeeEmail)) {
      return res.status(400).json({ error: 'E-mail do convidado inválido.' });
    }

    try {
      const eventBody: Record<string, unknown> = {
        summary: summary.slice(0, 160),
        description: description.slice(0, 4000),
        start: { dateTime: startIso },
        end: { dateTime: endIso },
      };
      if (attendeeEmail) {
        eventBody.attendees = [{ email: attendeeEmail }];
      }
      if (includeMeet) {
        eventBody.conferenceData = {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        };
      }

      const sendUpdates = attendeeEmail ? 'all' : 'none';
      const confParam = includeMeet ? '&conferenceDataVersion=1' : '';
      const createRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=${sendUpdates}${confParam}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(eventBody),
        }
      );
      const created = (await createRes.json()) as {
        id?: string;
        summary?: string;
        description?: string;
        htmlLink?: string;
        hangoutLink?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
        attendees?: Array<{ email?: string }>;
        error?: { message?: string };
      };
      if (!createRes.ok) {
        return res.status(createRes.status).json({
          error: created.error?.message || 'Não foi possível criar o evento no Google Calendar.',
        });
      }

      return res.status(201).json({
        id: created.id || '',
        summary: created.summary || summary,
        description: created.description || description,
        start: created.start?.dateTime || startIso,
        end: created.end?.dateTime || endIso,
        htmlLink: created.htmlLink,
        hangoutLink: created.hangoutLink,
        attendees: (created.attendees || []).map((a) => a.email || '').filter(Boolean),
      });
    } catch {
      return res.status(500).json({ error: 'Falha ao criar evento no Google Calendar.' });
    }
  });

  // Google Meet API Routes
  app.get('/api/workspace/meet/conferences', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://www.googleapis.com/auth/meetings.space.readonly',
        'https://www.googleapis.com/auth/meetings.space.created',
      ],
      'Permissão do Google Meet não foi autorizada no login. Reconecte e marque as permissões do Meet.'
    );
    if (!token) return;

    try {
      const confRes = await fetch(
        'https://meet.googleapis.com/v2/conferenceRecords?pageSize=8',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const confData = (await confRes.json()) as {
        conferenceRecords?: Array<{
          name?: string;
          startTime?: string;
          endTime?: string;
          space?: string;
        }>;
        error?: { message?: string };
      };
      if (!confRes.ok) {
        return res.status(confRes.status).json({
          error: confData.error?.message || 'Não foi possível consultar conferências no Google Meet.',
        });
      }

      return res.json({
        conferenceRecords: (confData.conferenceRecords || []).map((rec) => ({
          name: rec.name || '',
          startTime: rec.startTime || '',
          endTime: rec.endTime,
          space: rec.space,
        })),
      });
    } catch {
      return res.status(500).json({ error: 'Falha ao consultar conferências no Google Meet.' });
    }
  });

  app.post('/api/workspace/meet/spaces', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://www.googleapis.com/auth/meetings.space.created',
        'https://www.googleapis.com/auth/meetings.space.settings',
      ],
      'Permissão para criar salas no Google Meet não foi autorizada no login. Reconecte e autorize o Google Meet.'
    );
    if (!token) return;

    const rawAccess = typeof req.body?.accessType === 'string' ? req.body.accessType.trim() : 'TRUSTED';
    const accessType = ['OPEN', 'TRUSTED', 'RESTRICTED'].includes(rawAccess) ? rawAccess : 'TRUSTED';

    try {
      const createRes = await fetch('https://meet.googleapis.com/v2/spaces', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          config: { accessType },
        }),
      });
      const created = (await createRes.json()) as {
        name?: string;
        meetingUri?: string;
        meetingCode?: string;
        config?: { accessType?: string };
        error?: { message?: string };
      };
      if (!createRes.ok || !created.meetingUri) {
        return res.status(createRes.status || 500).json({
          error: created.error?.message || 'Não foi possível criar a sala no Google Meet.',
        });
      }

      return res.status(201).json({
        name: created.name || '',
        meetingUri: created.meetingUri,
        meetingCode: created.meetingCode || '',
        accessType: created.config?.accessType || accessType,
      });
    } catch {
      return res.status(500).json({ error: 'Falha ao criar sala no Google Meet.' });
    }
  });

  // Google Docs API Routes
  app.get('/api/workspace/docs', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://www.googleapis.com/auth/drive',
        'https://www.googleapis.com/auth/drive.readonly',
        'https://www.googleapis.com/auth/drive.file',
        'https://www.googleapis.com/auth/documents',
        'https://www.googleapis.com/auth/documents.readonly',
      ],
      'Permissão para listar documentos no Google Drive/Docs não foi autorizada no login.'
    );
    if (!token) return;

    try {
      const query = encodeURIComponent("mimeType='application/vnd.google-apps.document' and trashed=false");
      const fields = encodeURIComponent('files(id,name,webViewLink,modifiedTime)');
      const driveRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime%20desc&pageSize=15&fields=${fields}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = (await driveRes.json()) as {
        files?: Array<{ id: string; name: string; webViewLink?: string; modifiedTime?: string }>;
        error?: { message?: string };
      };
      if (!driveRes.ok) {
        return res.status(driveRes.status).json({
          error: data.error?.message || 'Erro ao listar documentos do Google Docs.',
        });
      }
      return res.json({ files: data.files || [] });
    } catch {
      return res.status(500).json({ error: 'Falha ao listar Google Docs.' });
    }
  });

  app.get('/api/workspace/docs/:id', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      [
        'https://www.googleapis.com/auth/documents',
        'https://www.googleapis.com/auth/documents.readonly',
      ],
      'Permissão de leitura do Google Docs não foi autorizada no login.'
    );
    if (!token) return;

    const documentId = req.params.id;
    if (!SPREADSHEET_ID_RE.test(documentId)) {
      return res.status(400).json({ error: 'ID do documento inválido.' });
    }

    try {
      const docRes = await fetch(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const docData = (await docRes.json()) as {
        documentId?: string;
        title?: string;
        body?: {
          content?: Array<{
            paragraph?: {
              elements?: Array<{ textRun?: { content?: string } }>;
            };
          }>;
        };
        error?: { message?: string };
      };
      if (!docRes.ok) {
        return res.status(docRes.status).json({
          error: docData.error?.message || 'Não foi possível ler o documento do Google Docs.',
        });
      }

      const chunks: string[] = [];
      for (const block of docData.body?.content || []) {
        const line = (block.paragraph?.elements || [])
          .map((el) => el.textRun?.content || '')
          .join('');
        if (line) chunks.push(line);
      }

      return res.json({
        documentId: docData.documentId || documentId,
        title: docData.title || 'Documento sem título',
        documentUrl: `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`,
        content: chunks.join('').trim(),
      });
    } catch {
      return res.status(500).json({ error: 'Falha ao consultar conteúdo no Google Docs.' });
    }
  });

  app.post('/api/workspace/docs', async (req, res) => {
    const token = await requireVerifiedGoogleToken(
      req,
      res,
      ['https://www.googleapis.com/auth/documents'],
      'Permissão para criar documentos no Google Docs não foi autorizada no login.'
    );
    if (!token) return;

    const title =
      typeof req.body?.title === 'string' && req.body.title.trim().length > 0
        ? req.body.title.trim().slice(0, 140)
        : 'Dossiê Diagnóstico — Método NeuroPrime';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const folderName =
      typeof req.body?.folderName === 'string' && req.body.folderName.trim().length > 0
        ? req.body.folderName.trim().slice(0, 80)
        : 'Método NeuroPrime — Drive';

    if (!content) {
      return res.status(400).json({ error: 'Informe o conteúdo do documento antes de salvar.' });
    }

    try {
      const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title }),
      });
      const created = (await createRes.json()) as {
        documentId?: string;
        title?: string;
        error?: { message?: string };
      };
      if (!createRes.ok || !created.documentId) {
        return res.status(createRes.status || 500).json({
          error: created.error?.message || 'Não foi possível criar o documento no Google Docs.',
        });
      }

      const documentId = created.documentId;

      const folderId = await findOrCreateDriveFolder(token, folderName).catch(() => null);
      if (folderId && SPREADSHEET_ID_RE.test(documentId)) {
        await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}?addParents=${encodeURIComponent(folderId)}&fields=id`,
          {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` },
          }
        ).catch(() => {});
      }

      const updateRes = await fetch(
        `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [
              {
                insertText: {
                  location: { index: 1 },
                  text: content,
                },
              },
            ],
          }),
        }
      );
      if (!updateRes.ok) {
        const updateErr = await updateRes.json().catch(() => ({}));
        console.error('Google Docs batchUpdate error:', updateRes.status, updateErr);
      }

      return res.status(201).json({
        documentId,
        title: created.title || title,
        documentUrl: `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`,
        content,
      });
    } catch {
      return res.status(500).json({ error: 'Falha ao criar documento no Google Docs.' });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Método NeuroPrime server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
