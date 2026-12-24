import PptxGenJS from 'pptxgenjs';
import { jsPDF } from 'jspdf';
import type { CustomPptDeck } from '../server/pptGeneratorService';

export interface PptThemePalette {
  id: string;
  name: string;
  slideBg: string; // hex without #
  titleSlideBg: string;
  surfaceBg: string;
  textPrimary: string;
  textMuted: string;
  defaultAccent: string;
}

export const PPT_THEMES: PptThemePalette[] = [
  {
    id: 'clinical-teal',
    name: 'Clinical Slate & Teal',
    slideBg: 'FFFFFF',
    titleSlideBg: '0F172A',
    surfaceBg: 'F1F5F9',
    textPrimary: '0F172A',
    textMuted: '475569',
    defaultAccent: '0D9488',
  },
  {
    id: 'oxford-navy',
    name: 'Oxford Navy & Cobalt',
    slideBg: 'FFFFFF',
    titleSlideBg: '0F172A',
    surfaceBg: 'EFF6FF',
    textPrimary: '1E293B',
    textMuted: '475569',
    defaultAccent: '2563EB',
  },
  {
    id: 'emerald-pharma',
    name: 'Pharmacy Emerald',
    slideBg: 'FFFFFF',
    titleSlideBg: '064E3B',
    surfaceBg: 'ECFDF5',
    textPrimary: '0F172A',
    textMuted: '475569',
    defaultAccent: '059669',
  },
  {
    id: 'burgundy-research',
    name: 'Academic Burgundy',
    slideBg: 'FFFFFF',
    titleSlideBg: '2D0C17',
    surfaceBg: 'FFF1F2',
    textPrimary: '18181B',
    textMuted: '52525B',
    defaultAccent: 'BE123C',
  },
  {
    id: 'dark-obsidian',
    name: 'Dark Scientific Obsidian',
    slideBg: '0F172A',
    titleSlideBg: '020617',
    surfaceBg: '1E293B',
    textPrimary: 'F8FAFC',
    textMuted: '94A3B8',
    defaultAccent: '06B6D4',
  },
];

function cleanHex(hex: string, fallback: string): string {
  const cleaned = (hex || '').replace('#', '').trim();
  return /^[0-9A-Fa-f]{6}$/.test(cleaned) ? cleaned.toUpperCase() : fallback;
}

function getFontFace(choice: CustomPptDeck['fontChoice']): string {
  if (choice === 'serif') return 'Georgia';
  if (choice === 'mono') return 'Courier New';
  return 'Arial';
}

export async function exportDeckToPptx(deck: CustomPptDeck): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = deck.deckTitle;
  pptx.subject = deck.topic;
  if (deck.presenterName) pptx.author = deck.presenterName;

  const theme = PPT_THEMES.find((t) => t.id === deck.themeId) || PPT_THEMES[0];
  const accent = cleanHex(deck.accentColor, theme.defaultAccent);
  const fontFace = getFontFace(deck.fontChoice);

  deck.slides.forEach((s, index) => {
    const slide = pptx.addSlide();
    const isTitleSlide = s.layout === 'title' || index === 0;

    if (isTitleSlide) {
      slide.background = { color: theme.titleSlideBg };

      // Top accent strip
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.7,
        y: 0.9,
        w: 1.4,
        h: 0.08,
        fill: { color: accent },
      });

      slide.addText(deck.style.toUpperCase(), {
        x: 0.7,
        y: 1.15,
        w: 11.5,
        h: 0.35,
        fontFace,
        fontSize: 11,
        bold: true,
        color: accent,
      });

      slide.addText(s.title || deck.deckTitle, {
        x: 0.7,
        y: 1.65,
        w: 11.6,
        h: 1.6,
        fontFace,
        fontSize: 34,
        bold: true,
        color: 'FFFFFF',
        valign: 'top',
      });

      if (s.subtitle || deck.subtitle) {
        slide.addText(s.subtitle || deck.subtitle, {
          x: 0.7,
          y: 3.35,
          w: 11.0,
          h: 0.9,
          fontFace,
          fontSize: 16,
          color: 'CBD5E1',
        });
      }

      if (s.bullets && s.bullets.length > 0) {
        slide.addText(
          s.bullets.slice(0, 4).map((b) => ({ text: b, options: { bullet: true } })),
          {
            x: 0.7,
            y: 4.35,
            w: 11.5,
            h: 1.5,
            fontFace,
            fontSize: 13,
            color: 'E2E8F0',
            paraSpaceAfter: 6,
          }
        );
      }

      const metaFooter = [deck.presenterName, deck.institutionName, deck.audience].filter(Boolean).join('  ·  ');
      if (metaFooter) {
        slide.addText(metaFooter, {
          x: 0.7,
          y: 6.7,
          w: 11.5,
          h: 0.4,
          fontFace,
          fontSize: 10,
          color: '94A3B8',
        });
      }
    } else {
      slide.background = { color: theme.slideBg };

      // Thin top accent line
      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 13.33,
        h: 0.08,
        fill: { color: accent },
      });

      // Header
      slide.addText(s.title, {
        x: 0.65,
        y: 0.4,
        w: 11.8,
        h: 0.6,
        fontFace,
        fontSize: 24,
        bold: true,
        color: theme.textPrimary,
      });

      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.65,
          y: 0.98,
          w: 11.8,
          h: 0.4,
          fontFace,
          fontSize: 12,
          color: theme.textMuted,
        });
      }

      const contentTop = s.subtitle ? 1.5 : 1.2;

      if (s.layout === 'two-column') {
        const leftTitle = s.leftColumnTitle || 'Core Concept';
        const rightTitle = s.rightColumnTitle || 'Applied Analysis';
        const leftItems = s.leftColumnBullets?.length ? s.leftColumnBullets : s.bullets.slice(0, Math.ceil(s.bullets.length / 2));
        const rightItems = s.rightColumnBullets?.length ? s.rightColumnBullets : s.bullets.slice(Math.ceil(s.bullets.length / 2));

        slide.addShape(pptx.ShapeType.rect, {
          x: 0.65,
          y: contentTop,
          w: 5.8,
          h: 4.5,
          fill: { color: theme.surfaceBg },
          line: { color: 'CBD5E1', width: 0.75 },
        });
        slide.addText(leftTitle, {
          x: 0.9,
          y: contentTop + 0.2,
          w: 5.3,
          h: 0.4,
          fontFace,
          fontSize: 15,
          bold: true,
          color: accent,
        });
        slide.addText(
          leftItems.map((b) => ({ text: b, options: { bullet: true } })),
          {
            x: 0.9,
            y: contentTop + 0.7,
            w: 5.3,
            h: 3.5,
            fontFace,
            fontSize: 13,
            color: theme.textPrimary,
            valign: 'top',
            paraSpaceAfter: 8,
          }
        );

        slide.addShape(pptx.ShapeType.rect, {
          x: 6.85,
          y: contentTop,
          w: 5.8,
          h: 4.5,
          fill: { color: theme.surfaceBg },
          line: { color: 'CBD5E1', width: 0.75 },
        });
        slide.addText(rightTitle, {
          x: 7.1,
          y: contentTop + 0.2,
          w: 5.3,
          h: 0.4,
          fontFace,
          fontSize: 15,
          bold: true,
          color: accent,
        });
        slide.addText(
          rightItems.map((b) => ({ text: b, options: { bullet: true } })),
          {
            x: 7.1,
            y: contentTop + 0.7,
            w: 5.3,
            h: 3.5,
            fontFace,
            fontSize: 13,
            color: theme.textPrimary,
            valign: 'top',
            paraSpaceAfter: 8,
          }
        );
      } else if (s.layout === 'comparison-table' && s.tableHeaders?.length && s.tableRows?.length) {
        const rows: PptxGenJS.TableRow[] = [
          s.tableHeaders.map((h) => ({
            text: h,
            options: { bold: true, color: 'FFFFFF', fill: { color: accent }, fontFace, fontSize: 12 },
          })),
          ...s.tableRows.map((row, rIdx) =>
            row.map((cell) => ({
              text: cell,
              options: {
                color: theme.textPrimary,
                fill: { color: rIdx % 2 === 0 ? theme.slideBg : theme.surfaceBg },
                fontFace,
                fontSize: 11,
              },
            }))
          ),
        ];

        slide.addTable(rows, {
          x: 0.65,
          y: contentTop,
          w: 12.0,
          border: { pt: 0.75, color: 'CBD5E1' },
          autoPage: false,
          margin: [6, 8, 6, 8],
        });

        if (s.bullets.length > 0) {
          slide.addText(
            s.bullets.slice(0, 3).map((b) => ({ text: b, options: { bullet: true } })),
            {
              x: 0.65,
              y: 4.85,
              w: 12.0,
              h: 1.2,
              fontFace,
              fontSize: 12,
              color: theme.textMuted,
              paraSpaceAfter: 4,
            }
          );
        }
      } else if (s.layout === 'key-metrics' && s.metrics?.length) {
        const count = Math.min(4, s.metrics.length);
        const cardW = (12.0 - (count - 1) * 0.25) / count;
        s.metrics.slice(0, 4).forEach((m, mIdx) => {
          const xPos = 0.65 + mIdx * (cardW + 0.25);
          slide.addShape(pptx.ShapeType.rect, {
            x: xPos,
            y: contentTop,
            w: cardW,
            h: 2.0,
            fill: { color: theme.surfaceBg },
            line: { color: accent, width: 1 },
          });
          slide.addText(m.label.toUpperCase(), {
            x: xPos + 0.15,
            y: contentTop + 0.18,
            w: cardW - 0.3,
            h: 0.4,
            fontFace,
            fontSize: 10,
            bold: true,
            color: theme.textMuted,
          });
          slide.addText(m.value, {
            x: xPos + 0.15,
            y: contentTop + 0.62,
            w: cardW - 0.3,
            h: 0.65,
            fontFace,
            fontSize: 22,
            bold: true,
            color: accent,
          });
          if (m.note) {
            slide.addText(m.note, {
              x: xPos + 0.15,
              y: contentTop + 1.32,
              w: cardW - 0.3,
              h: 0.5,
              fontFace,
              fontSize: 10,
              color: theme.textMuted,
            });
          }
        });

        if (s.bullets.length > 0) {
          slide.addText(
            s.bullets.map((b) => ({ text: b, options: { bullet: true } })),
            {
              x: 0.65,
              y: contentTop + 2.3,
              w: 12.0,
              h: 2.3,
              fontFace,
              fontSize: 14,
              color: theme.textPrimary,
              paraSpaceAfter: 8,
            }
          );
        }
      } else {
        // Default bullets or summary layout
        const bulletHeight = s.callout ? 3.6 : 4.6;
        slide.addText(
          (s.bullets || []).map((b) => ({ text: b, options: { bullet: true } })),
          {
            x: 0.75,
            y: contentTop + 0.1,
            w: 11.7,
            h: bulletHeight,
            fontFace,
            fontSize: 15,
            color: theme.textPrimary,
            valign: 'top',
            paraSpaceAfter: 10,
          }
        );

        if (s.callout) {
          slide.addShape(pptx.ShapeType.rect, {
            x: 0.65,
            y: 5.35,
            w: 12.0,
            h: 0.9,
            fill: { color: theme.surfaceBg },
            line: { color: accent, width: 1 },
          });
          slide.addText(`Key Takeaway: ${s.callout}`, {
            x: 0.85,
            y: 5.45,
            w: 11.6,
            h: 0.7,
            fontFace,
            fontSize: 12,
            bold: true,
            color: accent,
            valign: 'middle',
          });
        }
      }

      // Slide Footer
      const footerLeft = [deck.institutionName, deck.deckTitle].filter(Boolean).join(' · ');
      slide.addText(footerLeft, {
        x: 0.65,
        y: 6.95,
        w: 10.0,
        h: 0.35,
        fontFace,
        fontSize: 9,
        color: theme.textMuted,
      });
      slide.addText(`${index + 1} / ${deck.slides.length}`, {
        x: 11.3,
        y: 6.95,
        w: 1.4,
        h: 0.35,
        align: 'right',
        fontFace,
        fontSize: 9,
        color: theme.textMuted,
      });
    }

    if (s.speakerNotes) {
      slide.addNotes(s.speakerNotes);
    }
  });

  const safeName = (deck.deckTitle || deck.topic || 'presentation')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  await pptx.writeFile({ fileName: `${safeName || 'rxscholar_deck'}.pptx` });
}

export function exportDeckToPdf(deck: CustomPptDeck): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [297, 167], // 16:9 widescreen PDF
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const theme = PPT_THEMES.find((t) => t.id === deck.themeId) || PPT_THEMES[0];

  deck.slides.forEach((s, idx) => {
    if (idx > 0) doc.addPage();
    const isTitle = s.layout === 'title' || idx === 0;

    if (isTitle) {
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(26);
      const wrappedTitle = doc.splitTextToSize(s.title || deck.deckTitle, pageW - 40);
      doc.text(wrappedTitle, 20, 48);

      if (s.subtitle || deck.subtitle) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(13);
        doc.setTextColor(203, 213, 225);
        doc.text(doc.splitTextToSize(s.subtitle || deck.subtitle, pageW - 40), 20, 74);
      }

      doc.setFontSize(10);
      doc.setTextColor(148, 163, 184);
      doc.text(
        [deck.presenterName, deck.institutionName, deck.audience].filter(Boolean).join(' · ') || theme.name,
        20,
        pageH - 16
      );
    } else {
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.setFillColor(13, 148, 136);
      doc.rect(0, 0, pageW, 3, 'F');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text(doc.splitTextToSize(s.title, pageW - 36), 18, 22);

      let y = 33;
      if (s.subtitle) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(11);
        doc.setTextColor(100, 116, 139);
        doc.text(s.subtitle, 18, y);
        y += 10;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11.5);
      doc.setTextColor(30, 41, 59);

      const items =
        s.layout === 'two-column'
          ? [
              ...(s.leftColumnBullets || []).map((b) => `[${s.leftColumnTitle || 'Left'}] ${b}`),
              ...(s.rightColumnBullets || []).map((b) => `[${s.rightColumnTitle || 'Right'}] ${b}`),
            ]
          : s.bullets;

      items.forEach((b) => {
        const lines = doc.splitTextToSize(`•  ${b}`, pageW - 42);
        doc.text(lines, 20, y);
        y += lines.length * 6 + 3;
      });

      if (s.callout) {
        doc.setFillColor(241, 245, 249);
        doc.rect(18, pageH - 34, pageW - 36, 14, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(doc.splitTextToSize(`Key Takeaway: ${s.callout}`, pageW - 44), 22, pageH - 25);
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(deck.deckTitle, 18, pageH - 8);
      doc.text(`${idx + 1} / ${deck.slides.length}`, pageW - 18, pageH - 8, { align: 'right' });
    }
  });

  const safeName = (deck.deckTitle || deck.topic || 'presentation')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  doc.save(`${safeName || 'rxscholar_slides'}_handout.pdf`);
}
