/**
 * Pembuat Dokumen PDF Laporan Penjualan Jempol Bakery (A4) dengan tabel vektor rapi.
 * Tanpa dependensi eksternal: menghasilkan PDF 1.4 valid dengan header, border, dan alignment.
 */

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_X = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 515 pt
const TOP_Y = 795;
const BOTTOM_Y = 55;

const escapePdfText = (str) =>
  String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

// Estimasi lebar teks Helvetica agar teks rata kanan/tengah presisi
const estimateTextWidth = (text, fontSize) => {
  let units = 0;
  for (const ch of String(text)) {
    if ('ilIj.,:|! '.includes(ch)) units += 0.28;
    else if ('mwMW@%'.includes(ch)) units += 0.82;
    else if (ch >= 'A' && ch <= 'Z') units += 0.66;
    else if (ch >= '0' && ch <= '9') units += 0.55;
    else units += 0.52;
  }
  return units * fontSize;
};

const truncateToWidth = (text, maxWidth, fontSize) => {
  const str = String(text ?? '');
  if (estimateTextWidth(str, fontSize) <= maxWidth) return str;
  let cut = str;
  while (cut.length > 1 && estimateTextWidth(`${cut}...`, fontSize) > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}...`;
};

const wrapTextToWidth = (text, maxWidth, fontSize) => {
  const str = String(text ?? '');
  if (!str) return [''];
  if (estimateTextWidth(str, fontSize) <= maxWidth) return [str];

  const words = str.split(/\s+/);
  const lines = [];
  let current = '';

  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidth(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = estimateTextWidth(word, fontSize) <= maxWidth
        ? word
        : truncateToWidth(word, maxWidth, fontSize);
    }
  });
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
};

const createPdfDocument = ({ title, subtitleLines = [], sections = [] }) => {
  const pages = [];
  let cmds = [];
  let y = TOP_Y;

  const startNewPage = () => {
    if (cmds.length > 0) pages.push(cmds.join('\n'));
    cmds = [];
    y = TOP_Y;
  };

  const ensureSpace = (neededHeight) => {
    if (y - neededHeight < BOTTOM_Y) {
      startNewPage();
      return true;
    }
    return false;
  };

  // --- Header Judul Dokumen ---
  cmds.push('0.25 0.14 0.06 rg'); // Cokelat tua Jempol Bakery
  cmds.push(`BT /F2 16 Tf ${MARGIN_X} ${y} Td (${escapePdfText(title)}) Tj ET`);
  y -= 18;

  cmds.push('0.30 0.30 0.30 rg');
  subtitleLines.forEach((line) => {
    cmds.push(`BT /F1 10 Tf ${MARGIN_X} ${y} Td (${escapePdfText(line)}) Tj ET`);
    y -= 14;
  });

  // Garis pemisah emas/cokelat di bawah judul
  y -= 4;
  cmds.push('0.75 0.55 0.15 RG 1.5 w');
  cmds.push(`${MARGIN_X} ${y} m ${MARGIN_X + CONTENT_WIDTH} ${y} l S`);
  y -= 18;

  // --- Render Setiap Bagian (Summary / Tabel) ---
  sections.forEach((section) => {
    if (section.type === 'summary') {
      ensureSpace(section.rows.length * 16 + 24);
      if (section.heading) {
        cmds.push('0.25 0.14 0.06 rg');
        cmds.push(`BT /F2 11 Tf ${MARGIN_X} ${y} Td (${escapePdfText(section.heading)}) Tj ET`);
        y -= 16;
      }
      section.rows.forEach(([label, value]) => {
        cmds.push('0.20 0.20 0.20 rg');
        cmds.push(`BT /F1 10 Tf ${MARGIN_X} ${y} Td (${escapePdfText(label)}) Tj ET`);
        cmds.push(`BT /F2 10 Tf ${MARGIN_X + 160} ${y} Td (: ${escapePdfText(value)}) Tj ET`);
        y -= 15;
      });
      y -= 10;
      return;
    }

    if (section.type === 'table') {
      const { heading, columns, rows, footerRow } = section;
      const headerHeight = 22;
      const rowHeight = 20;

      const drawTableHeader = () => {
        // Background header kuning krem hangat
        cmds.push('0.98 0.92 0.72 rg');
        cmds.push(`${MARGIN_X} ${y - headerHeight} ${CONTENT_WIDTH} ${headerHeight} re f`);

        // Border luar & garis vertikal
        cmds.push('0.45 0.30 0.15 RG 0.7 w');
        cmds.push(`${MARGIN_X} ${y - headerHeight} ${CONTENT_WIDTH} ${headerHeight} re S`);

        let colX = MARGIN_X;
        columns.forEach((col, idx) => {
          if (idx > 0) {
            cmds.push(`${colX} ${y} m ${colX} ${y - headerHeight} l S`);
          }
          const fontSize = 9;
          const label = truncateToWidth(col.label, col.width - 10, fontSize);
          const textW = estimateTextWidth(label, fontSize);
          let textX = colX + 6;
          if (col.align === 'right') textX = colX + col.width - textW - 6;
          else if (col.align === 'center') textX = colX + (col.width - textW) / 2;

          cmds.push('0.20 0.11 0.04 rg');
          cmds.push(`BT /F2 ${fontSize} Tf ${textX.toFixed(1)} ${y - 15} Td (${escapePdfText(label)}) Tj ET`);
          colX += col.width;
        });
        y -= headerHeight;
      };

      const getRowLayout = (cells) => {
        const fontSize = 9;
        const wrappedCells = columns.map((col, idx) =>
          wrapTextToWidth(cells[idx] ?? '', col.width - 10, fontSize)
        );
        const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
        const height = Math.max(rowHeight, maxLines * 12 + 8);
        return { wrappedCells, height, fontSize };
      };

      const drawTableRow = (cells, { isAlt = false, isFooter = false } = {}) => {
        const { wrappedCells, height, fontSize } = getRowLayout(cells);

        if (isFooter) {
          cmds.push('0.95 0.93 0.88 rg');
          cmds.push(`${MARGIN_X} ${y - height} ${CONTENT_WIDTH} ${height} re f`);
        } else if (isAlt) {
          cmds.push('0.98 0.98 0.97 rg');
          cmds.push(`${MARGIN_X} ${y - height} ${CONTENT_WIDTH} ${height} re f`);
        }

        cmds.push('0.75 0.70 0.65 RG 0.5 w');
        cmds.push(`${MARGIN_X} ${y - height} ${CONTENT_WIDTH} ${height} re S`);

        let colX = MARGIN_X;
        columns.forEach((col, idx) => {
          if (idx > 0) {
            cmds.push(`${colX} ${y} m ${colX} ${y - height} l S`);
          }
          const fontTag = isFooter ? '/F2' : '/F1';
          const lines = wrappedCells[idx];

          lines.forEach((lineText, lineIdx) => {
            const textW = estimateTextWidth(lineText, fontSize);
            let textX = colX + 5;
            if (col.align === 'right') textX = colX + col.width - textW - 5;
            else if (col.align === 'center') textX = colX + (col.width - textW) / 2;

            const textY = y - 13 - lineIdx * 12;
            cmds.push('0.15 0.15 0.15 rg');
            cmds.push(`BT ${fontTag} ${fontSize} Tf ${textX.toFixed(1)} ${textY} Td (${escapePdfText(lineText)}) Tj ET`);
          });
          colX += col.width;
        });
        y -= height;
      };

      ensureSpace(headerHeight + rowHeight + 24);
      if (heading) {
        cmds.push('0.25 0.14 0.06 rg');
        cmds.push(`BT /F2 11 Tf ${MARGIN_X} ${y} Td (${escapePdfText(heading)}) Tj ET`);
        y -= 14;
      }

      drawTableHeader();

      if (!rows || rows.length === 0) {
        drawTableRow(['Tidak ada data pada periode ini.', ...new Array(columns.length - 1).fill('')]);
      } else {
        rows.forEach((rowCells, rowIdx) => {
          const { height } = getRowLayout(rowCells);
          if (ensureSpace(height)) {
            drawTableHeader();
          }
          drawTableRow(rowCells, { isAlt: rowIdx % 2 === 1 });
        });
      }

      if (footerRow) {
        const { height } = getRowLayout(footerRow);
        if (ensureSpace(height)) {
          drawTableHeader();
        }
        drawTableRow(footerRow, { isFooter: true });
      }
      y -= 16;
    }
  });

  if (cmds.length > 0) pages.push(cmds.join('\n'));
  if (pages.length === 0) pages.push('');

  // --- Rakit Objek PDF 1.4 ---
  const objects = [];
  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj');
  const pageObjNums = pages.map((_, idx) => 5 + idx * 2);
  objects.push(
    `2 0 obj << /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >> endobj`
  );
  objects.push('3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj');
  objects.push('4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj');

  pages.forEach((streamContent, idx) => {
    const pageNum = 5 + idx * 2;
    const contentNum = pageNum + 1;
    objects.push(
      `${pageNum} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents ${contentNum} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >> endobj`
    );
    objects.push(
      `${contentNum} 0 obj << /Length ${Buffer.byteLength(streamContent, 'utf8')} >> stream\n${streamContent}\nendstream endobj`
    );
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  });

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'utf8');
};

module.exports = {
  createPdfDocument,
};
