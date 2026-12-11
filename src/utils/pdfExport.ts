import { isComponentOwned } from '../engine/mentorEngine';
import { ProjectBlueprint } from '../types';

function escapePdfText(str: string): string {
  // Strip non-ASCII chars cleanly for standard PDF Type1 Helvetica encoding
  const ascii = str
    .replace(/→/g, '->')
    .replace(/–|—/g, '-')
    .replace(/₹/g, 'Rs.')
    .replace(/Ω/g, 'Ohm')
    .replace(/°/g, ' deg')
    .replace(/×/g, 'x')
    .replace(/µ/g, 'u')
    .replace(/[^\x20-\x7E]/g, '');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapLines(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const rawLine of text.split('\n')) {
    if (rawLine.length <= maxChars) {
      out.push(rawLine);
      continue;
    }
    const words = rawLine.split(' ');
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length > maxChars) {
        if (current) out.push(current);
        current = w;
      } else {
        current = current ? `${current} ${w}` : w;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function renderDiagramJpegBytes(bp: ProjectBlueprint): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  return new Promise((resolve) => {
    try {
      const ns = 'http://www.w3.org/2000/svg';
      const existing = document.getElementById('project-wiring-svg') as SVGSVGElement | null;
      let svgStr = '';

      if (existing) {
        svgStr = new XMLSerializer().serializeToString(existing);
      } else {
        const inputs = bp.diagramModules.filter((m) => m.role === 'input');
        const mcu = bp.diagramModules.find((m) => m.role === 'mcu') || bp.diagramModules[0];
        const outputs = bp.diagramModules.filter((m) => m.role === 'output');
        const power = bp.diagramModules.find((m) => m.role === 'power');
        const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('xmlns', ns);
        svg.setAttribute('viewBox', '0 0 680 360');
        svg.setAttribute('width', '680');
        svg.setAttribute('height', '360');
        svg.innerHTML = `
          <rect width="680" height="360" fill="#ffffff"/>
          <text x="18" y="24" font-size="12" font-weight="700" fill="#0f172a" font-family="sans-serif">${esc(bp.title.slice(0, 56))} - Block Diagram</text>
          ${inputs
            .map((m, i) => {
              const top = 52 + i * 105;
              return `<path d="M 192 ${top + 38} C 228 ${top + 38}, 228 160, 258 160" fill="none" stroke="#2563eb" stroke-width="2"/><rect x="18" y="${top}" width="174" height="78" rx="10" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/><text x="28" y="${top + 20}" font-size="9" font-weight="700" fill="#2563eb">INPUT</text><text x="28" y="${top + 40}" font-size="11" font-weight="700" fill="#0f172a">${esc(m.label.slice(0, 22))}</text>`;
            })
            .join('')}
          ${mcu ? `<rect x="258" y="92" width="164" height="136" rx="12" fill="#ecfdf5" stroke="#059669" stroke-width="2"/><text x="272" y="114" font-size="9.5" font-weight="700" fill="#059669">CONTROLLER</text><text x="272" y="138" font-size="12.5" font-weight="700" fill="#0f172a">${esc(mcu.label.slice(0, 20))}</text>` : ''}
          ${outputs
            .map((m, i) => {
              const top = 52 + i * 105;
              return `<path d="M 422 160 C 452 160, 452 ${top + 38}, 488 ${top + 38}" fill="none" stroke="#059669" stroke-width="2"/><rect x="488" y="${top}" width="174" height="78" rx="10" fill="#fffbeb" stroke="#d97706" stroke-width="1.5"/><text x="498" y="${top + 20}" font-size="9" font-weight="700" fill="#d97706">OUTPUT</text><text x="498" y="${top + 40}" font-size="11" font-weight="700" fill="#0f172a">${esc(m.label.slice(0, 22))}</text>`;
            })
            .join('')}
          ${power ? `<line x1="340" y1="228" x2="340" y2="268" stroke="#dc2626" stroke-width="2"/><rect x="180" y="268" width="320" height="62" rx="10" fill="#fff1f2" stroke="#e11d48" stroke-width="1.5"/><text x="196" y="290" font-size="9.5" font-weight="700" fill="#e11d48">POWER &amp; COMMON GND</text><text x="196" y="310" font-size="11" font-weight="700" fill="#0f172a">${esc(power.label)}</text>` : ''}
        `;
        svgStr = new XMLSerializer().serializeToString(svg);
      }

      const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const w = 1020;
        const h = 540;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        const b64 = dataUrl.split(',')[1];
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        resolve({ bytes, width: w, height: h });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

export async function exportProjectGuidePdf(bp: ProjectBlueprint, ownedPartIds: string[]): Promise<void> {
  const diagramJpeg = await renderDiagramJpegBytes(bp);

  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 42;
  const pages: string[] = [];
  let stream = '';
  let y = 785;

  const startNewPage = () => {
    if (stream) pages.push(stream);
    stream = '';
    y = 790;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < 46) startNewPage();
  };

  const addHeading = (text: string, r = 0.145, g = 0.388, b = 0.922) => {
    ensureSpace(28);
    y -= 6;
    stream += `${r} ${g} ${b} rg BT /F2 12 Tf ${margin} ${y} Td (${escapePdfText(text)}) Tj ET\n`;
    y -= 18;
  };

  const addBody = (text: string, mono = false) => {
    const font = mono ? '/F3' : '/F1';
    const size = mono ? 8.5 : 10;
    const step = mono ? 11.5 : 14;
    const maxChars = mono ? 88 : 84;
    const lines = wrapLines(text, maxChars);

    for (const line of lines) {
      ensureSpace(step + 2);
      stream += `0.06 0.09 0.16 rg BT ${font} ${size} Tf ${margin} ${y} Td (${escapePdfText(line)}) Tj ET\n`;
      y -= step;
    }
    y -= 6;
  };

  // Header Banner on Page 1
  stream += `0.145 0.388 0.922 rg 0 ${pageHeight - 76} ${pageWidth} 76 re f\n`;
  stream += `1 1 1 rg BT /F2 15 Tf ${margin} ${pageHeight - 36} Td (${escapePdfText(bp.title)}) Tj ET\n`;
  stream += `0.88 0.93 1 rg BT /F1 9.5 Tf ${margin} ${pageHeight - 56} Td (${escapePdfText(`${bp.difficulty}  |  Est. Time: ${bp.estimatedTime}  |  JugaadLab Engineering Guide`)}) Tj ET\n`;
  y = pageHeight - 102;

  addHeading('1. Project Brief & Real-Life Impact');
  addBody(bp.projectBrief);
  addBody('Real-Life Uses:\n' + bp.realLifeUses.map((u) => `- ${u}`).join('\n'));

  addHeading('2. Components Check (Have vs Missing & Add-ons)');
  addBody(
    bp.components
      .map((c) => {
        const owned = isComponentOwned(c.name, ownedPartIds);
        const tag = c.category === 'addon' ? '[ADD-ON]' : owned ? '[HAVE]' : '[MISSING]';
        return `${tag} ${c.name} (${c.qty}) - ${c.purpose} ${c.estimatedCostInr ? `(${c.estimatedCostInr})` : ''}`;
      })
      .join('\n')
  );

  addHeading('3. Missing Part Substitutes (Jugaad Solutions)', 0.02, 0.59, 0.41);
  addBody(
    bp.substitutes
      .map((s) => `* Missing: ${s.missingPart}\n  Use Instead: ${s.useInstead}\n  How: ${s.howToAdapt}`)
      .join('\n\n')
  );

  addHeading('4. Safety & Smoke-Prevention Warnings', 0.85, 0.12, 0.28);
  addBody(bp.safetyWarnings.map((w) => `! ${w}`).join('\n'));

  if (diagramJpeg) {
    const imgW = pageWidth - margin * 2;
    const imgH = (imgW * diagramJpeg.height) / diagramJpeg.width;
    ensureSpace(imgH + 34);
    addHeading('5. Visual Block & Wiring Diagram');
    y -= imgH;
    stream += `q ${imgW} 0 0 ${imgH.toFixed(1)} ${margin} ${y.toFixed(1)} cm /Im1 Do Q\n`;
    y -= 14;
  } else {
    addHeading('5. Wiring Connections');
  }

  addBody(
    bp.wiring
      .map((w) => `- ${w.fromModule} [${w.fromPin}] -> ${w.toModule} [${w.toPin}] (${w.wireColor}) ${w.note ? '- ' + w.note : ''}`)
      .join('\n')
  );

  addHeading('6. Setup, Speed Optimization & Source Code');
  addBody('Setup Steps:\n' + bp.setupSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n'));
  addBody('Optimization Tips:\n' + bp.optimizationTips.map((t) => `- ${t}`).join('\n'));
  addBody(bp.code, true);

  addHeading('7. Data Storage & Upgrade Roadmap', 0.02, 0.59, 0.41);
  addBody(`Data Architecture: ${bp.dataStorage}`);
  addBody(bp.upgrades.map((u) => `- ${u.level} - ${u.title}: ${u.details}`).join('\n'));

  addHeading('8. Viva / Exhibition Q&A Prep');
  addBody(bp.vivaQA.map((qa) => `Q: ${qa.question}\nA: ${qa.answer}`).join('\n\n'));

  if (stream) pages.push(stream);

  // Assemble valid PDF 1.4 binary
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let totalLen = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    totalLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    totalLen += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Fixed objects:
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Courier
  // Optional 6: Image XObject (/Im1)
  // Then for each page: Page obj + Content stream obj
  const imgObjId = diagramJpeg ? 6 : null;
  const firstPageObjId = imgObjId ? 7 : 6;
  const pageIds = pages.map((_, idx) => firstPageObjId + idx * 2);

  const addObj = (id: number, body: string, binaryStream?: Uint8Array) => {
    offsets[id] = totalLen;
    pushStr(`${id} 0 obj\n${body}`);
    if (binaryStream) {
      pushStr('\nstream\n');
      pushBytes(binaryStream);
      pushStr('\nendstream\n');
    }
    pushStr('endobj\n');
  };

  addObj(1, `<< /Type /Catalog /Pages 2 0 R >>\n`);
  addObj(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\n`);
  addObj(3, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\n`);
  addObj(4, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\n`);
  addObj(5, `<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\n`);

  if (diagramJpeg && imgObjId) {
    addObj(
      imgObjId,
      `<< /Type /XObject /Subtype /Image /Width ${diagramJpeg.width} /Height ${diagramJpeg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${diagramJpeg.bytes.length} >>`,
      diagramJpeg.bytes
    );
  }

  pages.forEach((pageStream, idx) => {
    const pageId = firstPageObjId + idx * 2;
    const contentId = pageId + 1;
    const xObjRes = imgObjId ? ` /XObject << /Im1 ${imgObjId} 0 R >>` : '';
    addObj(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>${xObjRes} >> /Contents ${contentId} 0 R >>\n`
    );
    const streamBytes = encoder.encode(pageStream);
    addObj(contentId, `<< /Length ${streamBytes.length} >>`, streamBytes);
  });

  const xrefOffset = totalLen;
  const totalObjs = offsets.length;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let i = 1; i < totalObjs; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const fileSlug = bp.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
  a.download = `${fileSlug}-engineering-guide.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
