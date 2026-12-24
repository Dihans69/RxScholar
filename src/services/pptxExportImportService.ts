import PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import { jsPDF } from 'jspdf';
import { PPT_VISUAL_THEMES } from '../data/presentationPresets';
import type {
  PresentationDocument,
  PresentationSlide,
  SlideElement,
  SlideTransitionKind,
} from '../types/presentationTypes';

function cleanHex(hex: string | undefined, fallback: string): string {
  const c = (hex || '').replace('#', '').trim();
  return /^[0-9A-Fa-f]{6}$/.test(c) ? c.toUpperCase() : fallback;
}

function getFontFace(choice: PresentationDocument['fontChoice']): string {
  if (choice === 'serif') return 'Georgia';
  if (choice === 'mono') return 'Courier New';
  return 'Arial';
}

function mapTransitionToOOXMLTag(transitionType: SlideTransitionKind, direction?: string): string | null {
  switch (transitionType) {
    case 'none':
      return null;
    case 'fade':
    case 'zoom-3d-morph':
    case 'dissolve-particles':
      return '<p:fade/>';
    case 'push':
    case 'cube-rotate':
      return `<p:push dir="${direction === 'right' ? 'r' : direction === 'up' ? 'u' : direction === 'down' ? 'd' : 'l'}"/>`;
    case 'wipe':
      return `<p:wipe dir="${direction === 'right' ? 'r' : direction === 'up' ? 'u' : direction === 'down' ? 'd' : 'l'}"/>`;
    case 'split':
      return '<p:split orient="horz" dir="out"/>';
    case 'cover':
      return `<p:cover dir="${direction === 'right' ? 'r' : 'l'}"/>`;
    case 'uncover':
      return `<p:uncover dir="${direction === 'right' ? 'r' : 'l'}"/>`;
    default:
      return '<p:fade/>';
  }
}

function buildOOXMLTimingXml(shapeIds: number[], animations: PresentationSlide['animations']): string {
  if (!animations || animations.length === 0 || shapeIds.length === 0) return '';
  const targetSpid = shapeIds[0];
  const presetId = animations[0]?.pptxPresetId || 10;
  const dur = Math.max(200, Math.min(3000, animations[0]?.durationMs || 500));
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst><p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="5" presetID="${presetId}" presetClass="entr" presetSubtype="0" fill="hold" nodeType="clickEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:set><p:cBhvr><p:cTn id="6" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${targetSpid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set><p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="7" dur="${dur}"/><p:tgtEl><p:spTgt spid="${targetSpid}"/></p:tgtEl></p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
}

/**
 * Generates a genuinely editable .pptx binary (Uint8Array) using PptxGenJS + JSZip OOXML post-processing
 * for native <p:transition> and <p:timing> animations. Works identically in Browser and Node/Vitest.
 */
export async function buildPptxUint8Array(deck: PresentationDocument): Promise<{
  bytes: Uint8Array;
  compatibilityNotes: string[];
}> {
  const pptx = new PptxGenJS();
  const isFourThree = deck.aspectRatio === '4:3';
  const slideW = isFourThree ? 10 : 13.333;
  const slideH = 7.5;
  pptx.layout = isFourThree ? 'LAYOUT_4x3' : 'LAYOUT_16x9';
  pptx.title = deck.title;
  pptx.subject = deck.topic;
  if (deck.presenterName) pptx.author = deck.presenterName;

  const theme = PPT_VISUAL_THEMES.find((t) => t.id === deck.themeId) || PPT_VISUAL_THEMES[0];
  const accent = cleanHex(deck.accentColor, cleanHex(theme.defaultAccent, '0D9488'));
  const fontFace = getFontFace(deck.fontChoice);
  const compatibilityNotes: string[] = [];

  (deck.slides || []).forEach((s, idx) => {
    const slide = pptx.addSlide();
    const isTitle = s.layout === 'title' || idx === 0;
    const bgHex = cleanHex(
      s.backgroundHex,
      cleanHex(isTitle ? theme.titleSlideBg : theme.slideBg, 'FFFFFF')
    );
    slide.background = { color: bgHex };

    // Top subtle accent ribbon on content slides
    if (!isTitle) {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: slideW,
        h: 0.08,
        fill: { color: accent },
      });
    } else {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.75,
        y: 1.0,
        w: 1.5,
        h: 0.09,
        fill: { color: accent },
      });
    }

    const toInX = (pct: number) => (pct / 100) * slideW;
    const toInY = (pct: number) => (pct / 100) * slideH;

    let has3DModel = false;

    for (const el of s.elements || []) {
      const x = toInX(el.x);
      const y = toInY(el.y);
      const w = Math.max(0.5, toInX(el.w));
      const h = Math.max(0.35, toInY(el.h));
      const txtHex = cleanHex(el.textColor, cleanHex(isTitle ? '#FFFFFF' : theme.textPrimary, '0F172A'));
      const fillHex = el.fill ? cleanHex(el.fill, cleanHex(theme.surfaceBg, 'F1F5F9')) : undefined;
      const strokeHex = el.stroke ? cleanHex(el.stroke, cleanHex(theme.borderHex, 'CBD5E1')) : undefined;

      if (el.type === 'heading' || el.type === 'text') {
        slide.addText(el.text || '', {
          x,
          y,
          w,
          h,
          fontFace,
          fontSize: el.fontSize ? Math.round(el.fontSize * 0.78) : el.type === 'heading' ? 22 : 13,
          bold: el.fontWeight === 'bold' || el.type === 'heading',
          color: txtHex,
          align: el.align || 'left',
          valign: 'top',
          margin: 4,
        });
      } else if (el.type === 'bullets') {
        if (fillHex) {
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w,
            h,
            fill: { color: fillHex },
            line: strokeHex ? { color: strokeHex, pt: 1 } : undefined,
          });
        }
        const rows = (el.bullets || []).map((b) => ({
          text: b,
          options: { bullet: true, breakLine: true },
        }));
        if (rows.length > 0) {
          slide.addText(rows, {
            x: x + 0.12,
            y: y + 0.1,
            w: Math.max(0.4, w - 0.24),
            h: Math.max(0.3, h - 0.2),
            fontFace,
            fontSize: el.fontSize ? Math.round(el.fontSize * 0.85) : 13,
            color: txtHex,
            paraSpaceAfter: 6,
            valign: 'top',
          });
        }
      } else if (el.type === 'callout' || el.type === 'shape') {
        slide.addShape(el.shapeKind === 'circle' ? pptx.ShapeType.ellipse : pptx.ShapeType.roundRect, {
          x,
          y,
          w,
          h,
          fill: { color: fillHex || cleanHex(theme.surfaceBg, 'F1F5F9') },
          line: { color: strokeHex || accent, pt: 1.5 },
        });
        if (el.text) {
          slide.addText(el.text, {
            x: x + 0.12,
            y: y + 0.08,
            w: Math.max(0.3, w - 0.24),
            h: Math.max(0.25, h - 0.16),
            fontFace,
            fontSize: 12,
            bold: true,
            color: txtHex,
            valign: 'middle',
          });
        }
      } else if (el.type === 'table' && el.tableHeaders && el.tableHeaders.length > 0) {
        const headerRow = el.tableHeaders.map((hdr) => ({
          text: hdr,
          options: {
            bold: true,
            color: 'FFFFFF',
            fill: { color: accent },
            fontFace,
            fontSize: 11,
          },
        }));
        const bodyRows = (el.tableRows || []).map((row, rIdx) =>
          row.map((cell) => ({
            text: cell,
            options: {
              color: cleanHex(theme.textPrimary, '0F172A'),
              fill: { color: rIdx % 2 === 0 ? cleanHex(theme.surfaceBg, 'F8FAFC') : 'FFFFFF' },
              fontFace,
              fontSize: 10.5,
            },
          }))
        );
        slide.addTable([headerRow, ...bodyRows], {
          x,
          y,
          w,
          border: { pt: 0.75, color: cleanHex(theme.borderHex, 'CBD5E1') },
        });
      } else if (el.type === 'chart' && el.chartSpec) {
        const cs = el.chartSpec;
        const chartKind =
          cs.chartType === 'line' || cs.chartType === 'area'
            ? pptx.ChartType.line
            : cs.chartType === 'pie'
            ? pptx.ChartType.pie
            : pptx.ChartType.bar;
        const chartData = cs.series.map((ser) => ({
          name: ser.name,
          labels: cs.labels,
          values: ser.values,
        }));
        slide.addChart(chartKind, chartData, {
          x,
          y,
          w,
          h,
          showTitle: true,
          title: cs.title,
          showLegend: true,
          legendPos: 'b',
          barDir: 'col',
        });
      } else if (el.type === 'diagram' && el.diagramSpec) {
        // Native editable grouped cards + connectors in PowerPoint
        slide.addShape(pptx.ShapeType.roundRect, {
          x,
          y,
          w,
          h,
          fill: { color: cleanHex(theme.surfaceBg, 'F8FAFC') },
          line: { color: accent, pt: 1.25 },
        });
        slide.addText(`${el.diagramSpec.title} [${el.diagramSpec.authenticity}]`, {
          x: x + 0.15,
          y: y + 0.1,
          w: w - 0.3,
          h: 0.35,
          fontFace,
          fontSize: 11,
          bold: true,
          color: accent,
        });
        const nodes = el.diagramSpec.nodes || [];
        const cardH = Math.min(0.85, (h - 0.75) / Math.max(1, nodes.length) - 0.1);
        nodes.forEach((node, nIdx) => {
          const cy = y + 0.52 + nIdx * (cardH + 0.1);
          slide.addShape(pptx.ShapeType.roundRect, {
            x: x + 0.2,
            y: cy,
            w: w - 0.4,
            h: cardH,
            fill: { color: 'FFFFFF' },
            line: { color: cleanHex(node.color, accent), pt: 1.2 },
          });
          slide.addText(
            `${nIdx + 1}. ${node.label}${node.sublabel ? ` — ${node.sublabel}` : ''}`,
            {
              x: x + 0.3,
              y: cy + 0.04,
              w: w - 0.6,
              h: cardH - 0.08,
              fontFace,
              fontSize: 10.5,
              color: '0F172A',
              valign: 'middle',
            }
          );
        });
      } else if (el.type === 'model3d' && el.model3dSpec) {
        has3DModel = true;
        if (el.model3dSpec.snapshotDataUrl && el.model3dSpec.snapshotDataUrl.startsWith('data:image/')) {
          slide.addImage({
            data: el.model3dSpec.snapshotDataUrl,
            x,
            y,
            w,
            h,
          });
        } else {
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w,
            h,
            fill: { color: '0F172A' },
            line: { color: accent, pt: 1.5 },
          });
          slide.addText(
            `3D Model: ${el.model3dSpec.modelName}\nFormat: ${el.model3dSpec.format.toUpperCase()} (${el.model3dSpec.authenticityLabel})\n\nInteractive WebGL rotation/exploded view is available inside RxScholar Presenter Mode. Export .GLB separately for PowerPoint Insert -> 3D Models.`,
            {
              x: x + 0.25,
              y: y + 0.25,
              w: w - 0.5,
              h: h - 0.5,
              fontFace,
              fontSize: 11,
              color: 'E2E8F0',
              valign: 'middle',
              align: 'center',
            }
          );
        }
      } else if (el.type === 'image' && el.imageUrl && el.imageUrl.startsWith('data:image/')) {
        slide.addImage({ data: el.imageUrl, x, y, w, h });
      }
    }

    // Footer & slide number
    slide.addText(`${deck.title}  ·  Slide ${idx + 1} of ${deck.slides.length}`, {
      x: 0.5,
      y: slideH - 0.38,
      w: slideW - 1.0,
      h: 0.28,
      fontFace,
      fontSize: 9,
      color: isTitle ? '94A3B8' : cleanHex(theme.textMuted, '64748B'),
      align: 'right',
    });

    const speakerText = [
      s.speakerNotes || '',
      has3DModel
        ? '[RxScholar 3D Disclosure: Interactive 3D scene exported as static snapshot/placeholder inside .pptx. Download .glb separately or present in RxScholar Presenter Mode.]'
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    if (speakerText) {
      slide.addNotes(speakerText);
    }

    if (has3DModel) {
      compatibilityNotes.push(
        `Slide ${idx + 1}: 3D scene rendered as PowerPoint raster fallback + metadata disclosure.`
      );
    }
    if (s.transition && !s.transition.pptxCompatible) {
      compatibilityNotes.push(
        `Slide ${idx + 1}: Transition "${s.transition.type}" mapped to PowerPoint-compatible fallback.`
      );
    }
  });

  // References slide appended when deck has references and didn't explicitly include a references slide
  if (
    (deck.references?.length || 0) > 0 &&
    !(deck.slides || []).some((sl) => sl.layout === 'references')
  ) {
    const refSlide = pptx.addSlide();
    refSlide.background = { color: cleanHex(theme.slideBg, 'FFFFFF') };
    refSlide.addText('References & Verified Citations', {
      x: 0.65,
      y: 0.5,
      w: slideW - 1.3,
      h: 0.6,
      fontFace,
      fontSize: 22,
      bold: true,
      color: cleanHex(theme.textPrimary, '0F172A'),
    });
    refSlide.addText(
      deck.references.slice(0, 12).map((r, i) => ({
        text: `[${i + 1}] ${r.formattedText}${r.doi ? ` DOI: ${r.doi}` : ''}`,
        options: { breakLine: true },
      })),
      {
        x: 0.65,
        y: 1.3,
        w: slideW - 1.3,
        h: 5.5,
        fontFace,
        fontSize: 11,
        color: cleanHex(theme.textPrimary, '1E293B'),
        paraSpaceAfter: 8,
        valign: 'top',
      }
    );
  }

  const rawArrayBuffer = (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer;

  // Post-process OOXML zip to inject real <p:transition> and <p:timing> animations
  const zip = await JSZip.loadAsync(rawArrayBuffer);
  for (let i = 0; i < (deck.slides || []).length; i++) {
    const s = deck.slides[i];
    const slideXmlPath = `ppt/slides/slide${i + 1}.xml`;
    const file = zip.file(slideXmlPath);
    if (!file) continue;

    let xml = await file.async('string');
    const transitionTag = s.transition
      ? mapTransitionToOOXMLTag(s.transition.type, s.transition.direction)
      : null;

    if (transitionTag && !xml.includes('<p:transition')) {
      const durMs = Math.max(200, Math.min(2000, s.transition.durationMs || 450));
      const transitionBlock = `<p:transition spd="med" dur="${durMs}">${transitionTag}</p:transition>`;
      xml = xml.replace('</p:sld>', `${transitionBlock}</p:sld>`);
    }

    if (s.animations && s.animations.length > 0 && !xml.includes('<p:timing')) {
      const spIds = Array.from(xml.matchAll(/<p:cNvPr id="(\d+)"/g))
        .map((m) => Number(m[1]))
        .filter((id) => id > 1);
      const timingBlock = buildOOXMLTimingXml(spIds, s.animations);
      if (timingBlock) {
        xml = xml.replace('</p:sld>', `${timingBlock}</p:sld>`);
      }
    }

    zip.file(slideXmlPath, xml);
  }

  const finalBytes = await zip.generateAsync({ type: 'uint8array' });
  return { bytes: finalBytes, compatibilityNotes };
}

export async function exportDeckToPptx(deck: PresentationDocument): Promise<{
  compatibilityNotes: string[];
}> {
  const { bytes, compatibilityNotes } = await buildPptxUint8Array(deck);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${(deck.title || 'presentation').replace(/[^a-z0-9-_]+/gi, '_')}.pptx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return { compatibilityNotes };
}

/**
 * Genuine PPTX importer: unzips .pptx, parses presentation relations & slide XML via fast-xml-parser,
 * converts shapes/text/tables/notes into editable RxScholar slides, and reports unsupported features.
 */
export async function importPptxFromArrayBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  ownerId = 'local_user'
): Promise<{
  presentation: PresentationDocument;
  importWarnings: string[];
}> {
  const zip = await JSZip.loadAsync(buffer);
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const warnings: string[] = [];

  const slideFiles = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
    .sort((a, b) => {
      const numA = Number(a.match(/slide(\d+)\.xml/)?.[1] || 0);
      const numB = Number(b.match(/slide(\d+)\.xml/)?.[1] || 0);
      return numA - numB;
    });

  if (slideFiles.length === 0) {
    throw new Error('Invalid PPTX file: no slides found under ppt/slides/.');
  }

  const SLIDE_W_EMU = 12192000; // default 16:9 width in EMU
  const SLIDE_H_EMU = 6858000;

  const extractRunText = (tNode: any): string => {
    if (tNode === undefined || tNode === null) return '';
    if (typeof tNode === 'object') return String(tNode['#text'] ?? '');
    return String(tNode);
  };

  const extractTextsDeep = (node: any): string[] => {
    if (!node || typeof node !== 'object') return [];
    const results: string[] = [];
    if ('a:p' in node) {
      const paras = Array.isArray(node['a:p']) ? node['a:p'] : [node['a:p']];
      for (const p of paras) {
        const runs = p?.['a:r'] ? (Array.isArray(p['a:r']) ? p['a:r'] : [p['a:r']]) : [];
        const lineText = runs.map((r: any) => extractRunText(r?.['a:t'])).join('').trim();
        if (lineText) results.push(lineText);
      }
      return results;
    }
    for (const val of Object.values(node)) {
      results.push(...extractTextsDeep(val));
    }
    return results;
  };

  const slides: PresentationSlide[] = [];

  for (let i = 0; i < slideFiles.length; i++) {
    const sPath = slideFiles[i];
    const xmlStr = await zip.file(sPath)!.async('string');
    const parsed = parser.parse(xmlStr);
    const sld = parsed['p:sld'] || {};
    const spTree = sld['p:cSld']?.['p:spTree'] || {};

    if (
      xmlStr.includes('<c:chart') ||
      xmlStr.includes('drawingml/2006/chart') ||
      xmlStr.includes('diagrams/')
    ) {
      warnings.push(
        `Slide ${i + 1}: Embedded SmartArt or external chart relationship imported as summary placeholder — inspect and re-edit chart data if needed.`
      );
    }

    const shapesRaw = spTree['p:sp'] ? (Array.isArray(spTree['p:sp']) ? spTree['p:sp'] : [spTree['p:sp']]) : [];
    const elements: SlideElement[] = [];
    let detectedTitle = `Imported Slide ${i + 1}`;
    let textShapeIndex = 0;

    shapesRaw.forEach((sp: any, sIdx: number) => {
      const xfrm = sp['p:spPr']?.['a:xfrm'] || {};
      const offX = Number(xfrm['a:off']?.['@_x'] || 0);
      const offY = Number(xfrm['a:off']?.['@_y'] || 0);
      const extCx = Number(xfrm['a:ext']?.['@_cx'] || 0);
      const extCy = Number(xfrm['a:ext']?.['@_cy'] || 0);

      const xPct = Math.max(2, Math.min(90, Math.round((offX / SLIDE_W_EMU) * 100) || 5));
      const yPct = Math.max(3, Math.min(88, Math.round((offY / SLIDE_H_EMU) * 100) || (textShapeIndex === 0 ? 6 : 22)));
      const wPct = Math.max(15, Math.min(92, Math.round((extCx / SLIDE_W_EMU) * 100) || 88));
      const hPct = Math.max(10, Math.min(80, Math.round((extCy / SLIDE_H_EMU) * 100) || 20));

      const paras = extractTextsDeep(sp['p:txBody']);
      if (paras.length === 0) return;

      const phType = sp['p:nvSpPr']?.['p:nvPr']?.['p:ph']?.['@_type'];
      const isTitleShape =
        phType === 'title' ||
        phType === 'ctrTitle' ||
        (textShapeIndex === 0 && yPct < 55) ||
        yPct < 18;
      textShapeIndex++;

      if (isTitleShape && detectedTitle.startsWith('Imported Slide')) {
        detectedTitle = paras[0];
        elements.push({
          id: `imp_hd_${i}_${sIdx}`,
          type: 'heading',
          x: xPct,
          y: yPct,
          w: wPct,
          h: Math.max(12, hPct),
          rotation: 0,
          zIndex: 2,
          opacity: 1,
          text: paras.join(' '),
          textColor: '#0F172A',
          fontSize: 24,
          fontWeight: 'bold',
        });
      } else if (paras.length > 1) {
        elements.push({
          id: `imp_bul_${i}_${sIdx}`,
          type: 'bullets',
          x: xPct,
          y: yPct,
          w: wPct,
          h: hPct,
          rotation: 0,
          zIndex: 2,
          opacity: 1,
          bullets: paras,
          textColor: '#1E293B',
          fontSize: 15,
        });
      } else {
        elements.push({
          id: `imp_txt_${i}_${sIdx}`,
          type: 'text',
          x: xPct,
          y: yPct,
          w: wPct,
          h: hPct,
          rotation: 0,
          zIndex: 2,
          opacity: 1,
          text: paras[0],
          textColor: '#1E293B',
          fontSize: 15,
        });
      }
    });

    // Extract Tables (<p:graphicFrame> -> <a:tbl>)
    const gFrames = spTree['p:graphicFrame']
      ? Array.isArray(spTree['p:graphicFrame'])
        ? spTree['p:graphicFrame']
        : [spTree['p:graphicFrame']]
      : [];
    gFrames.forEach((gf: any, gIdx: number) => {
      const tbl = gf['a:graphic']?.['a:graphicData']?.['a:tbl'];
      if (!tbl) return;
      const trs = tbl['a:tr'] ? (Array.isArray(tbl['a:tr']) ? tbl['a:tr'] : [tbl['a:tr']]) : [];
      const rows: string[][] = trs.map((tr: any) => {
        const tcs = tr['a:tc'] ? (Array.isArray(tr['a:tc']) ? tr['a:tc'] : [tr['a:tc']]) : [];
        return tcs.map((tc: any) => extractTextsDeep(tc['a:txBody']).join(' '));
      });
      if (rows.length > 0) {
        elements.push({
          id: `imp_tbl_${i}_${gIdx}`,
          type: 'table',
          x: 5,
          y: 22,
          w: 90,
          h: 58,
          rotation: 0,
          zIndex: 3,
          opacity: 1,
          tableHeaders: rows[0],
          tableRows: rows.slice(1),
        });
      }
    });

    // Extract Speaker Notes if present
    let speakerNotes = '';
    const notesFile = zip.file(`ppt/notesSlides/notesSlide${i + 1}.xml`);
    if (notesFile) {
      const nXml = await notesFile.async('string');
      const nParsed = parser.parse(nXml);
      const nTexts = extractTextsDeep(nParsed['p:notes']?.['p:cSld']?.['p:spTree']);
      speakerNotes = nTexts.filter((t) => !/^\d+$/.test(t)).join('\n');
    }

    const hasTransition = Boolean(sld['p:transition']);
    slides.push({
      id: `imp_slide_${i + 1}_${Date.now()}`,
      slideNumber: i + 1,
      layout: i === 0 ? 'title' : elements.some((e) => e.type === 'table') ? 'comparison-table' : 'bullets',
      title: detectedTitle,
      backgroundHex: '#FFFFFF',
      accentHex: '#0D9488',
      transition: {
        type: hasTransition ? 'fade' : 'none',
        durationMs: 450,
        pptxCompatible: true,
        pptxTag: hasTransition ? 'fade' : undefined,
      },
      elements,
      animations: [],
      speakerNotes,
      citationKeys: [],
      scientificClaimFlag: 'user-edited',
    });
  }

  const now = new Date().toISOString();
  const baseTitle = fileName.replace(/\.pptx$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported Presentation';
  return {
    presentation: {
      id: `imp_${Date.now()}`,
      ownerId,
      title: baseTitle,
      subtitle: `Imported from ${fileName} (${slides.length} slides)`,
      topic: baseTitle,
      purpose: 'general-professional',
      inputMode: 'document',
      visualMode: 'static',
      academicLevel: 'General',
      targetAudience: 'Academic & Professional',
      tone: 'Clear & Concise',
      language: 'English',
      durationMinutes: Math.max(5, slides.length * 2),
      aspectRatio: '16:9',
      themeId: 'clinical-teal',
      accentColor: '#0D9488',
      fontChoice: 'sans',
      visibility: 'private',
      status: 'ready',
      slides,
      references: [],
      versionNumber: 1,
      createdAt: now,
      updatedAt: now,
    },
    importWarnings: warnings,
  };
}

export function exportDeckToPdf(deck: PresentationDocument): void {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'in', format: [13.333, 7.5] });
  const theme = PPT_VISUAL_THEMES.find((t) => t.id === deck.themeId) || PPT_VISUAL_THEMES[0];

  (deck.slides || []).forEach((s, idx) => {
    if (idx > 0) pdf.addPage([13.333, 7.5], 'landscape');
    const isTitle = s.layout === 'title' || idx === 0;
    const bgHex = isTitle ? theme.titleSlideBg : theme.slideBg;
    pdf.setFillColor(bgHex);
    pdf.rect(0, 0, 13.333, 7.5, 'F');

    pdf.setTextColor(isTitle ? '#FFFFFF' : theme.textPrimary);
    pdf.setFontSize(isTitle ? 28 : 20);
    pdf.setFont('helvetica', 'bold');
    const titleLines = pdf.splitTextToSize(s.title, 11.8);
    pdf.text(titleLines, 0.75, isTitle ? 2.2 : 0.85);

    let yPos = isTitle ? 3.4 : 1.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(12);
    pdf.setTextColor(isTitle ? '#E2E8F0' : theme.textPrimary);

    for (const el of s.elements || []) {
      if (el.type === 'bullets' && el.bullets) {
        for (const b of el.bullets) {
          const lines = pdf.splitTextToSize(`• ${b}`, 11.5);
          pdf.text(lines, 0.85, yPos);
          yPos += lines.length * 0.25 + 0.08;
        }
      } else if (el.type === 'callout' && el.text) {
        const lines = pdf.splitTextToSize(`Note: ${el.text}`, 11.5);
        pdf.text(lines, 0.85, 6.2);
      } else if (el.type === 'model3d' && el.model3dSpec) {
        if (el.model3dSpec.snapshotDataUrl?.startsWith('data:image/')) {
          pdf.addImage(el.model3dSpec.snapshotDataUrl, 'PNG', 6.4, 1.5, 6.1, 4.3);
        } else {
          pdf.text(`[3D Scene Snapshot: ${el.model3dSpec.modelName}]`, 6.5, 3.4);
        }
      }
    }

    pdf.setFontSize(9);
    pdf.setTextColor('#64748B');
    pdf.text(`${deck.title}  ·  Slide ${idx + 1} of ${deck.slides.length}`, 0.75, 7.15);
  });

  pdf.save(`${(deck.title || 'presentation').replace(/[^a-z0-9-_]+/gi, '_')}.pdf`);
}

export function exportDeckToStandaloneHtml(deck: PresentationDocument): void {
  const theme = PPT_VISUAL_THEMES.find((t) => t.id === deck.themeId) || PPT_VISUAL_THEMES[0];
  const slidesJson = JSON.stringify(deck.slides || []);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${deck.title.replace(/</g, '&lt;')}</title>
<style>
  body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#020617;color:#f8fafc;display:flex;flex-direction:column;height:100vh}
  .bar{display:flex;justify-content:space-between;align-items:center;padding:12px 20px;background:#0f172a;border-bottom:1px solid #1e293b}
  .stage{flex:1;display:flex;align-items:center;justify-content:center;padding:24px}
  .card{width:min(1060px,95vw);aspect-ratio:16/9;background:${theme.slideBg};color:${theme.textPrimary};border-radius:12px;padding:40px;box-sizing:border-box;overflow:auto;box-shadow:0 24px 60px rgba(0,0,0,0.45);transition:opacity .35s ease,transform .35s ease}
  .card.title{background:${theme.titleSlideBg};color:#fff}
  button{background:${deck.accentColor};color:#fff;border:none;border-radius:8px;padding:8px 16px;font-weight:600;cursor:pointer}
  .notes{padding:12px 24px;background:#0f172a;border-top:1px solid #1e293b;font-size:13px;color:#cbd5e1}
</style>
</head>
<body>
<div class="bar">
  <strong>${deck.title.replace(/</g, '&lt;')}</strong>
  <div><button onclick="prev()">Prev</button> <span id="idx" style="margin:0 12px">1 / ${(deck.slides || []).length}</span> <button onclick="next()">Next</button></div>
</div>
<div class="stage"><div id="card" class="card"></div></div>
<div class="notes" id="notes"></div>
<script>
const slides=${slidesJson};let i=0;
function render(){const s=slides[i];const c=document.getElementById('card');c.className='card '+(i===0||s.layout==='title'?'title':'');
const bul=(s.elements||[]).filter(e=>e.type==='bullets').flatMap(e=>e.bullets||[]);
c.innerHTML='<h1 style="margin-top:0">'+s.title+'</h1>'+(s.subtitle?'<p style="opacity:.8">'+s.subtitle+'</p>':'')+'<ul>'+bul.map(b=>'<li style="margin:10px 0;font-size:20px">'+b+'</li>').join('')+'</ul>';
document.getElementById('idx').textContent=(i+1)+' / '+slides.length;
document.getElementById('notes').textContent='Speaker Notes: '+(s.speakerNotes||'None');}
function prev(){if(i>0){i--;render();}}function next(){if(i<slides.length-1){i++;render();}}
window.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key===' ')next();if(e.key==='ArrowLeft')prev();});
render();
</script>
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(deck.title || 'presentation').replace(/[^a-z0-9-_]+/gi, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
