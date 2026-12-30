import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  type ConversionProgress,
  type CsvDataset,
  type PdfExportOptions,
  sanitizeBaseName,
} from '../types/csv';

function yieldToUI(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export interface PdfBuildResult {
  blob: Blob;
  url: string;
  fileName: string;
  pageCount: number;
  rowsExported: number;
  columnsExported: number;
  durationMs: number;
}

/**
 * Generates an A4 Landscape multi-page PDF with repeated column headers on every page,
 * page numbers in the footer, and clean readable table formatting.
 */
export async function buildPdfDocument(
  dataset: CsvDataset,
  options: PdfExportOptions,
  onProgress?: (progress: ConversionProgress) => void
): Promise<PdfBuildResult> {
  const start = performance.now();
  const fileName = `${sanitizeBaseName(dataset.fileName)}.pdf`;

  const selectedIndices =
    options.selectedColumnIndices && options.selectedColumnIndices.length > 0
      ? options.selectedColumnIndices
      : dataset.columns.map((c) => c.index);

  const rowLimit =
    options.maxRowsPreview && options.maxRowsPreview > 0
      ? Math.min(options.maxRowsPreview, dataset.rows.length)
      : dataset.rows.length;

  onProgress?.({
    stage: 'Preparing A4 landscape layout',
    percent: 14,
    detail: `${rowLimit.toLocaleString()} rows × ${selectedIndices.length} columns`,
  });
  await yieldToUI();

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // ~841.89 pt
  const pageHeight = doc.internal.pageSize.getHeight(); // ~595.28 pt
  const marginX = 24;
  const marginTop = 44;
  const marginBottom = 30;
  const usableWidth = pageWidth - marginX * 2;

  const headers = [selectedIndices.map((idx) => dataset.headers[idx] ?? `Col ${idx + 1}`)];

  // Auto-scale font size and cell padding based on column count for crisp readability
  const colCount = selectedIndices.length;
  const isCompact = options.fontSize === 'compact' || colCount > 16;
  const baseFontSize =
    colCount >= 40 ? 3.8 : colCount >= 28 ? 4.4 : colCount >= 18 ? (isCompact ? 4.9 : 5.3) : colCount >= 12 ? 6.3 : 7.5;
  const headFontSize = Math.min(baseFontSize + 0.4, 8.2);
  const cellPad = colCount >= 25 ? 2 : colCount >= 16 ? 2.6 : 3.8;

  // Build proportional column widths across the usable A4 landscape width
  const colWeights = selectedIndices.map((idx) => {
    const schema = dataset.columns[idx];
    const headerWeight = Math.max(schema?.header.length ?? 6, 6);
    const contentWeight = Math.min(schema?.maxWidth ?? 12, 26);
    return Math.max(headerWeight * 0.85, contentWeight * 0.72);
  });
  const totalWeight = colWeights.reduce((acc, w) => acc + w, 0) || 1;
  const columnStyles: Record<
    number,
    { cellWidth: number; halign: 'left' | 'right' | 'center' }
  > = {};

  selectedIndices.forEach((origIdx, tableColIdx) => {
    const schema = dataset.columns[origIdx];
    const w = (colWeights[tableColIdx] / totalWeight) * usableWidth;
    const halign =
      schema && (schema.type === 'number' || schema.type === 'integer' || schema.type === 'decimal' || schema.type === 'currency' || schema.type === 'percent')
        ? 'right'
        : schema?.type === 'date'
          ? 'center'
          : 'left';
    columnStyles[tableColIdx] = {
      cellWidth: w,
      halign,
    };
  });

  onProgress?.({
    stage: 'Transforming table rows',
    percent: 32,
    detail: `Formatting ${rowLimit.toLocaleString()} records`,
  });
  await yieldToUI();

  const body: string[][] = new Array(rowLimit);
  for (let r = 0; r < rowLimit; r++) {
    const src = dataset.rows[r];
    const projected = new Array<string>(colCount);
    for (let c = 0; c < colCount; c++) {
      projected[c] = src[selectedIndices[c]] ?? '';
    }
    body[r] = projected;
  }

  onProgress?.({
    stage: 'Rendering PDF pages',
    percent: 58,
    detail: 'Repeating headers on every page',
  });
  await yieldToUI();

  const titleText = options.title.trim() || dataset.fileName;
  const generatedStamp = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  autoTable(doc, {
    head: headers,
    body,
    startY: marginTop,
    margin: { top: marginTop, right: marginX, bottom: marginBottom, left: marginX },
    showHead: options.repeatHeader ? 'everyPage' : 'firstPage',
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: baseFontSize,
      cellPadding: cellPad,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.4,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      fillColor: [30, 64, 175], // Corporate royal blue #1E40AF
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: headFontSize,
      lineColor: [30, 58, 138],
      lineWidth: 0.5,
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
    didDrawPage: () => {
      // Running document header on every page
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(titleText, marginX, 24);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      const subtitle = `${rowLimit.toLocaleString()} records · ${colCount} columns · ${dataset.delimiterLabel}`;
      doc.text(subtitle, pageWidth - marginX, 24, { align: 'right' });

      // Crisp header rule
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.75);
      doc.line(marginX, 32, pageWidth - marginX, 32);
    },
  });

  const totalPages = doc.getNumberOfPages();

  // Add footer with page numbers ("Page X of Y") after total pages are known
  if (options.showPageNumbers) {
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.line(marginX, pageHeight - 20, pageWidth - marginX, pageHeight - 20);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`CSV Converter Pro · A4 Landscape · ${generatedStamp}`, marginX, pageHeight - 9);
      doc.setTextColor(30, 64, 175);
      doc.setFont('helvetica', 'bold');
      doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 9, {
        align: 'right',
      });
    }
  }

  onProgress?.({
    stage: 'Finalizing PDF stream',
    percent: 94,
    detail: `${totalPages} page${totalPages === 1 ? '' : 's'} generated`,
  });
  await yieldToUI();

  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);

  onProgress?.({ stage: 'Complete', percent: 100 });

  return {
    blob,
    url,
    fileName,
    pageCount: totalPages,
    rowsExported: rowLimit,
    columnsExported: colCount,
    durationMs: Math.round(performance.now() - start),
  };
}
