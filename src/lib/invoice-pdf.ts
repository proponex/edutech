export interface PurchaseInvoiceData {
  invoiceNumber: string;
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  studentName: string;
  studentEmail: string;
  studentId: string;
  channelName: string;
  educatorName?: string | null;
  itemType: 'course' | 'exam';
  itemId: string;
  packageLabel: string;
  scopeDetail?: string | null;
  durationLabel: string;
  amountPaise: number;
  currency: string;
  status: string;
  paymentMethod?: string | null;
  paidAt: string;
  validFrom?: string | null;
  validUntil?: string | null;
}

function toAsciiPdfSafe(input: string): string {
  return String(input || '')
    .replace(/\u20B9/g, 'INR ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2022]/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pdfStringLiteral(text: string): string {
  const safe = toAsciiPdfSafe(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  return `(${safe})`;
}

function wrapLines(text: string, maxChars: number): string[] {
  const clean = toAsciiPdfSafe(text);
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatAmountPdf(paise: number, currency = 'INR'): string {
  const rupees = (Number(paise) || 0) / 100;
  const formatted = rupees.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${toAsciiPdfSafe(currency || 'INR').toUpperCase()} ${formatted}`;
}

function formatDatePdf(iso?: string | null): string {
  if (!iso) return 'N/A';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'N/A';
    return toAsciiPdfSafe(
      dt.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    );
  } catch {
    return 'N/A';
  }
}

function drawText(
  ops: string[],
  opts: {
    x: number;
    y: number;
    text: string;
    size?: number;
    bold?: boolean;
    rgb?: [number, number, number];
    alignRight?: boolean;
  }
) {
  const font = opts.bold ? '/F2' : '/F1';
  const size = opts.size || 10;
  const [r, g, b] = opts.rgb || [0.07, 0.07, 0.07];
  const safe = toAsciiPdfSafe(opts.text);
  // Approximate Helvetica average glyph width ~0.52 * fontSize for clean right alignment
  const drawX = opts.alignRight ? opts.x - safe.length * (size * 0.52) : opts.x;
  ops.push(
    `BT ${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${drawX.toFixed(
      2
    )} ${opts.y.toFixed(2)} Tm ${pdfStringLiteral(safe)} Tj ET`
  );
}

function drawFilledRect(
  ops: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  fillRgb: [number, number, number],
  strokeRgb?: [number, number, number],
  lineWidth = 1.2
) {
  ops.push(`${fillRgb[0].toFixed(3)} ${fillRgb[1].toFixed(3)} ${fillRgb[2].toFixed(3)} rg`);
  if (strokeRgb) {
    ops.push(
      `${strokeRgb[0].toFixed(3)} ${strokeRgb[1].toFixed(3)} ${strokeRgb[2].toFixed(3)} RG ${lineWidth} w`
    );
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`);
  } else {
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }
}

function drawLine(ops: string[], x1: number, y1: number, x2: number, y2: number, width = 1, rgb: [number, number, number] = [0.07, 0.07, 0.07]) {
  ops.push(
    `${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(
      2
    )} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`
  );
}

/**
 * Generates a self-contained single-page PDF 1.4 receipt for a student's individual
 * channel access purchase, using standard WinAnsi Type1 Helvetica fonts.
 */
export function generatePurchaseInvoicePdf(data: PurchaseInvoiceData): Buffer {
  const PAGE_W = 595;
  const MARGIN = 44;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const ops: string[] = [];

  // Subtle cream/white background
  drawFilledRect(ops, 0, 0, PAGE_W, 842, [0.996, 0.994, 0.988]);

  // Top Orange SaaS Header Banner
  drawFilledRect(ops, MARGIN, 706, CONTENT_W, 92, [0.976, 0.451, 0.086], [0.918, 0.345, 0.047], 1.5);
  drawText(ops, {
    x: MARGIN + 20,
    y: 766,
    text: 'EDUTECH  |  PREPNX',
    size: 18,
    bold: true,
    rgb: [1, 1, 1],
  });
  drawText(ops, {
    x: MARGIN + 20,
    y: 745,
    text: 'CHANNEL ACCESS PURCHASE INVOICE & RECEIPT',
    size: 9.5,
    bold: true,
    rgb: [1, 0.93, 0.84],
  });
  drawText(ops, {
    x: MARGIN + 20,
    y: 724,
    text: `Invoice No: ${data.invoiceNumber}`,
    size: 10,
    bold: true,
    rgb: [1, 1, 1],
  });

  // PAID status pill inside header
  const statusUpper = toAsciiPdfSafe(data.status || 'PAID').toUpperCase();
  drawFilledRect(ops, PAGE_W - MARGIN - 112, 742, 92, 26, [0.93, 0.98, 0.94], [0.82, 0.84, 0.87], 1.2);
  drawText(ops, {
    x: PAGE_W - MARGIN - 86,
    y: 751,
    text: statusUpper === 'CAPTURED' ? 'PAID' : statusUpper,
    size: 11,
    bold: true,
    rgb: [0.03, 0.45, 0.25],
  });

  // Billed To (Left Box) & Invoice Metadata (Right Box)
  const metaY = 584;
  const boxGap = 14;
  const halfW = (CONTENT_W - boxGap) / 2;

  drawFilledRect(ops, MARGIN, metaY, halfW, 102, [1, 1, 1], [0.82, 0.84, 0.87], 1.2);
  drawText(ops, { x: MARGIN + 14, y: metaY + 80, text: 'BILLED TO STUDENT', size: 8.5, bold: true, rgb: [0.918, 0.345, 0.047] });
  drawText(ops, { x: MARGIN + 14, y: metaY + 60, text: data.studentName || 'Student', size: 12, bold: true });
  drawText(ops, { x: MARGIN + 14, y: metaY + 42, text: data.studentEmail || 'Verified Account', size: 9.5, rgb: [0.26, 0.26, 0.26] });
  drawText(ops, { x: MARGIN + 14, y: metaY + 22, text: `Student ID: ${data.studentId.slice(0, 18)}`, size: 8.5, rgb: [0.4, 0.4, 0.4] });

  const rightBoxX = MARGIN + halfW + boxGap;
  drawFilledRect(ops, rightBoxX, metaY, halfW, 102, [1, 1, 1], [0.82, 0.84, 0.87], 1.2);
  drawText(ops, { x: rightBoxX + 14, y: metaY + 80, text: 'RECEIPT DETAILS', size: 8.5, bold: true, rgb: [0.918, 0.345, 0.047] });
  drawText(ops, { x: rightBoxX + 14, y: metaY + 60, text: `Payment Date: ${formatDatePdf(data.paidAt)}`, size: 9.5, bold: true });
  drawText(ops, { x: rightBoxX + 14, y: metaY + 42, text: `Method: ${toAsciiPdfSafe(data.paymentMethod || 'Razorpay Online').toUpperCase()}`, size: 9.5, rgb: [0.26, 0.26, 0.26] });
  drawText(ops, { x: rightBoxX + 14, y: metaY + 22, text: `Payment ID: ${data.razorpayPaymentId || 'Verified'}`, size: 8.5, rgb: [0.26, 0.26, 0.26] });

  // Itemized Channel Purchase Table
  const tableTop = 556;
  const headerH = 28;
  drawFilledRect(ops, MARGIN, tableTop - headerH, CONTENT_W, headerH, [1.0, 0.93, 0.835], [0.82, 0.84, 0.87], 1.2);
  drawText(ops, { x: MARGIN + 14, y: tableTop - 18, text: 'CHANNEL ACCESS / ITEM DESCRIPTION', size: 8.5, bold: true });
  drawText(ops, { x: MARGIN + 275, y: tableTop - 18, text: 'PLAN & DURATION', size: 8.5, bold: true });
  drawText(ops, { x: PAGE_W - MARGIN - 16, y: tableTop - 18, text: 'AMOUNT', size: 8.5, bold: true, alignRight: true });

  const itemTitleLines = wrapLines(data.channelName, 36).slice(0, 2);
  const subDetails: string[] = [];
  if (data.educatorName) subDetails.push(`Educator: ${data.educatorName}`);
  if (data.scopeDetail) subDetails.push(`Access Scope: ${data.scopeDetail}`);
  if (data.validFrom || data.validUntil) {
    subDetails.push(
      `Access Window: ${data.validFrom ? formatDatePdf(data.validFrom) : formatDatePdf(data.paidAt)} to ${
        data.validUntil ? formatDatePdf(data.validUntil) : 'Active Cycle'
      }`
    );
  }

  const rowH = Math.max(92, 34 + itemTitleLines.length * 16 + subDetails.length * 15);
  const rowBottom = tableTop - headerH - rowH;
  drawFilledRect(ops, MARGIN, rowBottom, CONTENT_W, rowH, [1, 1, 1], [0.82, 0.84, 0.87], 1.2);

  let cursorY = tableTop - headerH - 22;
  for (const line of itemTitleLines) {
    drawText(ops, { x: MARGIN + 14, y: cursorY, text: line, size: 11.5, bold: true });
    cursorY -= 16;
  }
  for (const detail of subDetails) {
    drawText(ops, { x: MARGIN + 14, y: cursorY, text: detail, size: 9, rgb: [0.42, 0.45, 0.5] });
    cursorY -= 14;
  }

  // Middle column: Package & Duration
  const planY = tableTop - headerH - 22;
  drawText(ops, { x: MARGIN + 275, y: planY, text: data.packageLabel, size: 10, bold: true });
  drawText(ops, { x: MARGIN + 275, y: planY - 16, text: data.durationLabel, size: 9.5, rgb: [0.918, 0.345, 0.047], bold: true });

  // Right column: Amount
  const amountText = data.amountPaise > 0 ? formatAmountPdf(data.amountPaise, data.currency) : 'INR 0.00 (Free)';
  drawText(ops, {
    x: PAGE_W - MARGIN - 16,
    y: planY,
    text: amountText,
    size: 11.5,
    bold: true,
    alignRight: true,
  });

  // Totals Summary Card
  const totalBoxTop = rowBottom - 16;
  const totalBoxH = 82;
  const totalBoxY = totalBoxTop - totalBoxH;
  drawFilledRect(ops, MARGIN, totalBoxY, CONTENT_W, totalBoxH, [1.0, 0.969, 0.929], [0.82, 0.84, 0.87], 1.2);

  drawText(ops, { x: MARGIN + 16, y: totalBoxY + 56, text: 'Order Reference:', size: 9, bold: true, rgb: [0.3, 0.3, 0.3] });
  drawText(ops, { x: MARGIN + 106, y: totalBoxY + 56, text: data.razorpayOrderId || data.orderId, size: 9 });
  drawText(ops, { x: MARGIN + 16, y: totalBoxY + 38, text: 'Channel ID:', size: 9, bold: true, rgb: [0.3, 0.3, 0.3] });
  drawText(ops, { x: MARGIN + 106, y: totalBoxY + 38, text: data.itemId.slice(0, 28), size: 9 });
  drawText(ops, { x: MARGIN + 16, y: totalBoxY + 20, text: 'Internal Ref:', size: 9, bold: true, rgb: [0.3, 0.3, 0.3] });
  drawText(ops, { x: MARGIN + 106, y: totalBoxY + 20, text: data.orderId.slice(0, 28), size: 8.5, rgb: [0.35, 0.35, 0.35] });

  drawLine(ops, MARGIN + 332, totalBoxY + 36, PAGE_W - MARGIN - 16, totalBoxY + 36, 1, [0.996, 0.843, 0.667]);
  drawText(ops, { x: MARGIN + 336, y: totalBoxY + 50, text: 'Subtotal', size: 9.5, rgb: [0.3, 0.3, 0.3] });
  drawText(ops, { x: PAGE_W - MARGIN - 16, y: totalBoxY + 50, text: amountText, size: 9.5, alignRight: true });
  drawText(ops, { x: MARGIN + 336, y: totalBoxY + 17, text: 'TOTAL PAID', size: 11.5, bold: true });
  drawText(ops, { x: PAGE_W - MARGIN - 16, y: totalBoxY + 17, text: amountText, size: 12.5, bold: true, rgb: [0.03, 0.45, 0.25], alignRight: true });

  // Verification & Footer Notes
  drawLine(ops, MARGIN, 118, PAGE_W - MARGIN, 118, 1, [0.898, 0.906, 0.922]);
  drawText(ops, {
    x: MARGIN,
    y: 98,
    text: 'This is a system-generated receipt confirming individual channel access on EduTech / Prepnx.',
    size: 8.5,
    rgb: [0.35, 0.35, 0.35],
  });
  drawText(ops, {
    x: MARGIN,
    y: 83,
    text: `Generated on ${formatDatePdf(new Date().toISOString())}  |  Verified payment ledger record`,
    size: 8.5,
    rgb: [0.45, 0.45, 0.45],
  });

  const contentStream = ops.join('\n');
  const streamByteLen = Buffer.byteLength(contentStream, 'latin1');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const chunks: Buffer[] = [Buffer.from(header, 'latin1')];
  let currentOffset = Buffer.byteLength(header, 'latin1');
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(currentOffset);
    const buf = Buffer.from(obj, 'latin1');
    chunks.push(buf);
    currentOffset += buf.length;
  }

  const xrefOffset = currentOffset;
  const xrefLines = [
    `xref\n0 ${objects.length + 1}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  ];
  chunks.push(Buffer.from(xrefLines.join(''), 'latin1'));

  return Buffer.concat(chunks);
}
