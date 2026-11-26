import { jsPDF } from 'jspdf';
import type { DiagnosticSummary } from './quizEngine';

export interface PdfReportParams {
  participantName: string;
  participantEmail: string;
  participantPhone: string;
  protocolId: string | null;
  summary: DiagnosticSummary;
}

export function downloadDiagnosticPdf({
  participantName,
  participantEmail,
  participantPhone,
  protocolId,
  summary,
}: PdfReportParams): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;

  const ensureSpace = (neededMm: number, currentY: number): number => {
    if (currentY + neededMm > pageHeight - 20) {
      doc.addPage();
      return 20;
    }
    return currentY;
  };

  // Top Header Band
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('Método NeuroPrime', marginX, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(191, 219, 254); // blue-200
  doc.text('Relatório Diagnóstico — Investigação, Liberação e Ressignificação', marginX, 22);

  const dateStr = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date());

  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${protocolId ? `Registro: ${protocolId}  ·  ` : ''}Emitido em ${dateStr}`,
    marginX,
    28.5
  );

  let y = 44;

  // Participant Metadata Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, contentWidth, 20, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Participante: ${participantName.trim()}`, marginX + 5, y + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `E-mail: ${participantEmail.trim()}   ·   WhatsApp: ${participantPhone.trim()}`,
    marginX + 5,
    y + 14.5
  );

  y += 28;

  // Overall Summary Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 138); // blue-900
  doc.text('SÍNTESE DO DIAGNÓSTICO', marginX, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(summary.profileTitle, contentWidth - 45);
  doc.text(titleLines, marginX, y);

  // Overall Index Box on right
  const badgeX = pageWidth - marginX - 40;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(badgeX, y - 5, 40, 22, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Índice Geral', badgeX + 20, y + 1, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(30, 58, 138);
  doc.text(`${summary.overallIndex}%`, badgeX + 20, y + 8.5, { align: 'center' });

  doc.setFontSize(8);
  doc.text(`Nível ${summary.overallSeverity}`, badgeX + 20, y + 14, { align: 'center' });

  y += Math.max(titleLines.length * 6.5, 14) + 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const descLines = doc.splitTextToSize(summary.profileDescription, contentWidth);
  doc.text(descLines, marginX, y);
  y += descLines.length * 5 + 10;

  // Pillar Breakdown Section
  y = ensureSpace(55, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 138);
  doc.text('DISTRIBUIÇÃO POR ÁREA AVALIADA', marginX, y);
  y += 6;

  for (let i = 0; i < summary.orderedPillars.length; i += 1) {
    const pillar = summary.orderedPillars[i];
    y = ensureSpace(18, y);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, y, contentWidth, 15, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(pillar.label, marginX + 4, y + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Nível ${pillar.severity} (${pillar.rawScore}/${pillar.maxScore} pts)`,
      marginX + 4,
      y + 11.5
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(i === 0 ? 30 : 51, i === 0 ? 58 : 65, i === 0 ? 138 : 85);
    doc.text(`${pillar.percentage}%`, pageWidth - marginX - 4, y + 6, { align: 'right' });

    // Progress bar inside card
    const barX = marginX + 75;
    const barWidth = contentWidth - 98;
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(barX, y + 8.5, barWidth, 2.5, 1, 1, 'F');
    if (pillar.percentage > 0) {
      if (i === 0) {
        doc.setFillColor(30, 58, 138);
      } else {
        doc.setFillColor(71, 85, 105);
      }
      doc.roundedRect(barX, y + 8.5, (barWidth * pillar.percentage) / 100, 2.5, 1, 1, 'F');
    }

    y += 18;
  }

  y += 6;

  // 3-Phase Action Plan
  y = ensureSpace(70, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 138);
  doc.text(`ROTEIRO PRIORITÁRIO — FOCO EM ${summary.primaryPillar.label.toUpperCase()}`, marginX, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const recLines = doc.splitTextToSize(summary.immediateRecommendation, contentWidth);
  doc.text(recLines, marginX, y);
  y += recLines.length * 4.8 + 6;

  const phases = [
    { title: '01. Investigação', body: summary.phasePlan.investigacao },
    { title: '02. Liberação', body: summary.phasePlan.liberacao },
    { title: '03. Ressignificação', body: summary.phasePlan.ressignificacao },
  ];

  for (const phase of phases) {
    const bodyLines = doc.splitTextToSize(phase.body, contentWidth - 8);
    const boxHeight = 10 + bodyLines.length * 4.6;
    y = ensureSpace(boxHeight + 4, y);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, y, contentWidth, boxHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(phase.title, marginX + 4, y + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(bodyLines, marginX + 4, y + 11);

    y += boxHeight + 4;
  }

  // Ethical footer on last page
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, pageHeight - 17, pageWidth - marginX, pageHeight - 17);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const ethicalLines = doc.splitTextToSize(
    'Aviso ético: este mapeamento por formulário tem a finalidade de identificar se o Método NeuroPrime é adequado ao seu momento atual — evitando que você invista em algo que não seja ideal para você — além de promover autoconhecimento. Não substitui a sessão de investigação que define o diagnóstico completo.',
    contentWidth
  );
  doc.text(ethicalLines, marginX, pageHeight - 12);

  const safeSlug = (protocolId || 'relatorio').replace(/[^a-zA-Z0-9_-]/g, '');
  doc.save(`diagnostico-metodo-neuroprime-${safeSlug}.pdf`);
}
