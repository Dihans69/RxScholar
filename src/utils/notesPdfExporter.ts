import { jsPDF } from 'jspdf';
import { NoteItem } from '../types';

/**
 * Generates a professionally formatted multi-page PDF document for offline study
 * from any RxScholar study note item using jsPDF.
 */
export function exportNoteToFormattedPdf(note: NoteItem, subjectName?: string): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const pageBottomLimit = pageHeight - 16;

  let cursorY = margin;

  const checkPageBreak = (neededHeight: number) => {
    if (cursorY + neededHeight > pageBottomLimit) {
      doc.addPage();
      cursorY = margin + 8;
      drawRunningHeader();
    }
  };

  const drawRunningHeader = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(16, 149, 106); // Emerald-600
    doc.text('RxScholar', margin, 9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 140, 150);
    doc.text('— Academic Pharmaceutical Knowledge & Research Dossier', margin + 17, 9);
    doc.setDrawColor(220, 230, 235);
    doc.setLineWidth(0.3);
    doc.line(margin, 11, pageWidth - margin, 11);
  };

  // Draw Cover/Top Header Banner on First Page
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(margin, cursorY, contentWidth, 24, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('RxScholar Pharmacy Study Notes', margin + 6, cursorY + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(167, 243, 208); // emerald-200
  const metaLine = `${note.course || 'B.Pharm / M.Pharm'} • ${note.semester || 'Academic Curriculum'} • ${subjectName || note.subjectId} • ${note.topic || 'General Pharmacology'}`;
  doc.text(metaLine, margin + 6, cursorY + 16);

  cursorY += 28;

  // Note Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(note.title, contentWidth);
  doc.text(titleLines, margin, cursorY);
  cursorY += titleLines.length * 6.5 + 2;

  // Metadata ribbon
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const dateStr = note.createdAt ? new Date(note.createdAt).toLocaleDateString() : new Date().toLocaleDateString();
  const authorStr = typeof note.author === 'string' ? note.author : (note.author?.name || 'RxScholar Faculty Board');
  doc.text(`Author: ${authorStr}  |  Date: ${dateStr}  |  Est. Reading Time: ${note.readingTimeMinutes || 12} mins  |  Target Exam: GPAT/NIPER/Semester`, margin, cursorY);
  cursorY += 4;

  doc.setDrawColor(16, 185, 129); // emerald-500 rule
  doc.setLineWidth(0.8);
  doc.line(margin, cursorY, margin + 45, cursorY);
  cursorY += 6;

  // Executive Summary / Objectives Box
  if (note.summary || note.shortDescription) {
    const summaryText = note.summary || note.shortDescription || '';
    const summaryLines = doc.splitTextToSize(summaryText, contentWidth - 10);
    const boxHeight = summaryLines.length * 4.5 + 10;

    checkPageBreak(boxHeight + 4);

    doc.setFillColor(240, 253, 244); // emerald-50
    doc.setDrawColor(187, 247, 208); // emerald-200
    doc.roundedRect(margin, cursorY, contentWidth, boxHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(6, 95, 70); // emerald-800
    doc.text('Key Learning Objectives & Executive Overview:', margin + 4, cursorY + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(summaryLines, margin + 4, cursorY + 11);

    cursorY += boxHeight + 6;
  }

  // Key Points list if available
  const takeaways = note.keyTakeaways || (note as any).keyPoints;
  if (takeaways && takeaways.length > 0) {
    checkPageBreak(18 + takeaways.length * 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Core Scientific Principles & Highlights', margin, cursorY);
    cursorY += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);

    takeaways.forEach((kp: string) => {
      const bulletLines = doc.splitTextToSize(`• ${kp}`, contentWidth - 6);
      checkPageBreak(bulletLines.length * 4.2 + 2);
      doc.text(bulletLines, margin + 3, cursorY);
      cursorY += bulletLines.length * 4.2 + 1;
    });
    cursorY += 4;
  }

  // Note Content Sections
  const noteSections = (note as any).sections;
  if (noteSections && noteSections.length > 0) {
    noteSections.forEach((sec: any, idx: number) => {
      checkPageBreak(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(16, 149, 106); // emerald-600
      doc.text(`${idx + 1}. ${sec.title}`, margin, cursorY);
      cursorY += 5;

      if (sec.content) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 41, 59);
        const secLines = doc.splitTextToSize(sec.content, contentWidth);
        secLines.forEach((line: string) => {
          checkPageBreak(4.5);
          doc.text(line, margin, cursorY);
          cursorY += 4.5;
        });
        cursorY += 3;
      }

      if (sec.keyTakeaways && sec.keyTakeaways.length > 0) {
        checkPageBreak(10);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text('Clinical Takeaways:', margin + 4, cursorY);
        cursorY += 4;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        sec.keyTakeaways.forEach((kt) => {
          const ktLines = doc.splitTextToSize(`- ${kt}`, contentWidth - 8);
          checkPageBreak(ktLines.length * 3.8 + 1);
          doc.text(ktLines, margin + 6, cursorY);
          cursorY += ktLines.length * 3.8 + 1;
        });
        cursorY += 3;
      }
    });
  } else if (note.content) {
    // Single block content
    checkPageBreak(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(16, 149, 106);
    doc.text('Detailed Academic Explanations', margin, cursorY);
    cursorY += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    const contentLines = doc.splitTextToSize(note.content, contentWidth);
    contentLines.forEach((line: string) => {
      checkPageBreak(4.5);
      doc.text(line, margin, cursorY);
      cursorY += 4.5;
    });
    cursorY += 4;
  }

  // Tags and Review Questions / References
  if (note.tags && note.tags.length > 0) {
    checkPageBreak(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Subject Index Keywords: ${note.tags.join(', ')}`, margin, cursorY);
    cursorY += 6;
  }

  // Final Study Disclaimer & Verification seal
  checkPageBreak(16);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 4;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'This academic dossier is officially rendered from the RxScholar Knowledge Platform. Formatted for offline review and exam prep.',
    margin,
    cursorY
  );

  // Apply Running Footers with Page Numbers to All Pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.text(`RxScholar Knowledge Base • ${note.title.slice(0, 45)}...`, margin, pageHeight - 8);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin - 18, pageHeight - 8);
  }

  const cleanFileName = (note.title || 'RxScholar_Notes')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);

  doc.save(`${cleanFileName}_RxScholar_Notes.pdf`);
}
