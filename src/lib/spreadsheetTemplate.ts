export const TEMPLATE_HEADERS = [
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
] as const;

export const TEMPLATE_SAMPLE_ROW = [
  'NP-EXEMPLO',
  '2026-11-26 09:30',
  'Exemplo — Mariana Albuquerque',
  'mariana@exemplo.com.br',
  '(11) 99999-9999',
  '67',
  'Elevado',
  'Profissional',
  '83',
  '67',
  '50',
  'Novo',
  'Linha de exemplo — pode excluir após importar',
] as const;

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildSpreadsheetTemplateCsv(): string {
  const headerLine = TEMPLATE_HEADERS.map((cell) => escapeCsvCell(cell)).join(',');
  const sampleLine = TEMPLATE_SAMPLE_ROW.map((cell) => escapeCsvCell(cell)).join(',');
  // UTF-8 BOM ensures accents render properly when imported into Google Sheets or Excel
  return `\uFEFF${headerLine}\r\n${sampleLine}\r\n`;
}

export function downloadSpreadsheetTemplateCsv(): void {
  const csvContent = buildSpreadsheetTemplateCsv();
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'modelo-leads-metodo-neuroprime.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
