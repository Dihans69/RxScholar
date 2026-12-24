import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';

export function exportSuiteJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  triggerDownload(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
}

export function exportSuiteCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>, filename: string) {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportSuiteXlsx(sheets: Array<{ name: string; rows: Array<Array<string | number | null | undefined>> }>, filename: string) {
  const wb = XLSX.utils.book_new();
  sheets.forEach((sh) => {
    const ws = XLSX.utils.aoa_to_sheet(sh.rows);
    XLSX.utils.book_append_sheet(wb, ws, sh.name.slice(0, 31));
  });
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  triggerDownload(
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`
  );
}

export function exportSuitePdf(params: {
  title: string;
  subtitle: string;
  provenance: string;
  sections: Array<{ heading: string; lines: string[] }>;
  disclaimer: string;
  filename: string;
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 42;
  const writeLine = (txt: string, size = 9, bold = false) => {
    if (y > 780) {
      doc.addPage();
      y = 42;
    }
    doc.setFontSize(size);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    const wrapped = doc.splitTextToSize(txt, 515);
    doc.text(wrapped, 40, y);
    y += wrapped.length * (size + 3) + 2;
  };

  writeLine(`RxScholar — ${params.title}`, 14, true);
  writeLine(params.subtitle, 9.5);
  writeLine(`Provenance: ${params.provenance}  |  Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC`, 8.5, true);
  y += 8;

  params.sections.forEach((sec) => {
    writeLine(sec.heading, 11, true);
    sec.lines.forEach((ln) => writeLine(`• ${ln}`, 8.5));
    y += 5;
  });

  y += 10;
  writeLine(params.disclaimer, 7.5);
  doc.save(params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
