import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import {
  columnIndexToLetter,
  type ColumnDataType,
  type ConversionProgress,
  type CsvDataset,
  type ExcelExportOptions,
  type ExcelVerificationReport,
  sanitizeBaseName,
} from '../types/csv';
import { parseDateValue, parseFlexibleNumber } from './csvParser';

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').trim();
  return (cleaned.length > 0 ? cleaned : 'Data').slice(0, 31);
}

function yieldToUI(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function convertCellValue(
  raw: string,
  type: ColumnDataType,
  applyFormats: boolean,
  preferredFmt?: string
): { value: string | number | Date; numFmt?: string } {
  if (!applyFormats || raw.length === 0) {
    return { value: raw };
  }

  const trimmed = raw.replace(/\u00a0/g, ' ').trim();
  if (trimmed.length === 0) {
    return { value: raw };
  }

  switch (type) {
    case 'number': {
      const parsed = parseFlexibleNumber(trimmed);
      if (parsed) {
        return { value: parsed.value, numFmt: preferredFmt ?? (parsed.isInteger ? '0' : '0.00') };
      }
      return { value: raw };
    }
    case 'integer': {
      const parsed = parseFlexibleNumber(trimmed);
      if (parsed) {
        return { value: parsed.value, numFmt: preferredFmt ?? '#,##0' };
      }
      return { value: raw };
    }
    case 'decimal': {
      const parsed = parseFlexibleNumber(trimmed);
      if (parsed) {
        return { value: parsed.value, numFmt: preferredFmt ?? '#,##0.00' };
      }
      return { value: raw };
    }
    case 'currency': {
      const parsed = parseFlexibleNumber(trimmed);
      if (parsed) {
        const sym = parsed.currencySymbol;
        const fmt =
          preferredFmt ??
          (sym === '$' ? '$#,##0.00' : sym ? `"${sym}"#,##0.00` : '$#,##0.00');
        return { value: parsed.value, numFmt: fmt };
      }
      return { value: raw };
    }
    case 'percent': {
      if (/^-?\d+(?:\.\d+)?%$/.test(trimmed)) {
        const n = Number(trimmed.slice(0, -1)) / 100;
        if (Number.isFinite(n)) {
          return { value: n, numFmt: preferredFmt ?? '0.00%' };
        }
      }
      return { value: raw };
    }
    case 'date': {
      const dt = parseDateValue(trimmed);
      if (dt) {
        return { value: dt, numFmt: preferredFmt ?? 'yyyy-mm-dd' };
      }
      return { value: raw };
    }
    default:
      return { value: raw, numFmt: '@' };
  }
}

export interface ExcelBuildResult {
  buffer: ArrayBuffer;
  fileName: string;
  verification: ExcelVerificationReport;
}

/**
 * Generates a professionally styled single-worksheet Excel (.xlsx) binary file.
 * Strictly guarantees EXACTLY ONE worksheet regardless of row or column count.
 */
export async function buildExcelWorkbook(
  dataset: CsvDataset,
  options: ExcelExportOptions,
  onProgress?: (progress: ConversionProgress) => void
): Promise<ExcelBuildResult> {
  const start = performance.now();
  const safeSheetName = sanitizeSheetName(options.sheetName || 'Data');
  const fileName = `${sanitizeBaseName(dataset.fileName)}.xlsx`;

  onProgress?.({
    stage: 'Creating single-sheet workbook',
    percent: 10,
    detail: `Sheet: ${safeSheetName}`,
  });
  await yieldToUI();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CSV Converter Pro';
  workbook.created = new Date();
  workbook.modified = new Date();

  const views: Partial<ExcelJS.WorksheetView>[] = options.freezeTopRow
    ? [
        {
          state: 'frozen',
          xSplit: 0,
          ySplit: 1,
          topLeftCell: 'A2',
          activeCell: 'A2',
        },
      ]
    : [];

  // Create EXACTLY ONE worksheet — never split rows across multiple sheets
  const worksheet = workbook.addWorksheet(safeSheetName, {
    views,
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9, // A4
    },
  });

  // Define columns with auto-adjusted widths computed from header + data
  worksheet.columns = dataset.columns.map((col) => ({
    header: col.header,
    key: `c${col.index}`,
    width: options.autoFitColumns ? col.maxWidth : Math.max(12, Math.min(col.header.length + 4, 24)),
  }));

  // Professional header styling
  const headerRow = worksheet.getRow(1);
  headerRow.height = 28;
  for (let c = 1; c <= dataset.columnCount; c++) {
    const cell = headerRow.getCell(c);
    const colType = dataset.columns[c - 1]?.type ?? 'text';
    if (options.styleHeaders) {
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FFFFFFFF' },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E40AF' }, // Deep corporate royal blue
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF1E3A8A' } },
        bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
        left: { style: 'thin', color: { argb: 'FF2563EB' } },
        right: { style: 'thin', color: { argb: 'FF2563EB' } },
      };
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal:
        colType === 'number' || colType === 'integer' || colType === 'decimal' || colType === 'currency' || colType === 'percent'
          ? 'right'
          : colType === 'date'
            ? 'center'
            : 'left',
      wrapText: options.wrapText,
    };
  }
  headerRow.commit();

  // Add all data rows preserving every record and column
  const totalRows = dataset.rows.length;
  const colTypes = dataset.columns.map((c) => c.type);
  const colCustomFmts = dataset.columns.map((c) => c.numFmt);
  const colFormats: Record<ColumnDataType, string | undefined> = {
    text: '@',
    number: '0',
    integer: '#,##0',
    decimal: '#,##0.00',
    currency: '$#,##0.00',
    percent: '0.00%',
    date: 'yyyy-mm-dd',
  };

  // Pre-build reusable style objects to keep memory & CPU low on 10,000+ rows
  const thinBorder: Partial<ExcelJS.Borders> = {
    bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } },
    right: { style: 'hair', color: { argb: 'FFE2E8F0' } },
  };
  const stripeFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF8FAFC' },
  };
  const baseFont: Partial<ExcelJS.Font> = {
    name: 'Calibri',
    size: 10,
    color: { argb: 'FF0F172A' },
  };

  const batchSize = Math.max(400, Math.floor(totalRows / 14));

  for (let r = 0; r < totalRows; r++) {
    const rawRow = dataset.rows[r];
    const rowValues: Array<string | number | Date> = new Array(dataset.columnCount);
    const cellNumFmts: Array<string | undefined> = new Array(dataset.columnCount);

    for (let c = 0; c < dataset.columnCount; c++) {
      const rawVal = rawRow[c] ?? '';
      const converted = convertCellValue(
        rawVal,
        colTypes[c],
        options.applyNumberDateFormats,
        colCustomFmts[c]
      );
      rowValues[c] = converted.value;
      cellNumFmts[c] =
        converted.numFmt ??
        (options.applyNumberDateFormats
          ? colCustomFmts[c] ?? colFormats[colTypes[c]]
          : undefined);
    }

    const excelRow = worksheet.addRow(rowValues);
    const isEvenStripe = options.zebraStriping && r % 2 === 1;
    let maxLines = 1;

    for (let c = 0; c < dataset.columnCount; c++) {
      const cell = excelRow.getCell(c + 1);
      cell.font = baseFont;
      cell.border = thinBorder;
      if (isEvenStripe) {
        cell.fill = stripeFill;
      }
      const fmt = cellNumFmts[c];
      if (fmt) {
        cell.numFmt = fmt;
      }
      const t = colTypes[c];
      const isTextWrap = options.wrapText && t === 'text';
      if (isTextWrap) {
        const rawText = rawRow[c] ?? '';
        const colW = Math.max(10, Number(worksheet.columns[c]?.width ?? 16));
        const segments = rawText.split(/\r?\n/);
        let lineEstimate = 0;
        for (const seg of segments) {
          lineEstimate += Math.max(1, Math.ceil(seg.length / Math.max(8, colW - 2)));
        }
        if (lineEstimate > maxLines) maxLines = lineEstimate;
      }
      cell.alignment = {
        vertical: 'middle',
        horizontal:
          t === 'number' || t === 'integer' || t === 'decimal' || t === 'currency' || t === 'percent'
            ? 'right'
            : t === 'date'
              ? 'center'
              : 'left',
        wrapText: options.wrapText,
      };
    }

    if (options.wrapText) {
      if (maxLines > 1) {
        excelRow.height = Math.min(180, Math.max(20, maxLines * 14.5 + 4));
      }
    } else {
      excelRow.height = 19;
    }

    if (r > 0 && r % batchSize === 0) {
      const pct = Math.min(76, 15 + Math.round((r / totalRows) * 61));
      onProgress?.({
        stage: 'Writing Excel rows',
        percent: pct,
        detail: `${r.toLocaleString()} of ${totalRows.toLocaleString()} records`,
      });
      await yieldToUI();
    }
  }

  // Enable AutoFilter across entire dataset range
  const lastColLetter = columnIndexToLetter(dataset.columnCount - 1);
  const lastRowNumber = totalRows + 1;
  if (options.enableAutoFilter && dataset.columnCount > 0) {
    worksheet.autoFilter = `A1:${lastColLetter}${lastRowNumber}`;
  }

  // Repeat row 1 when printed from Excel
  worksheet.pageSetup.printTitlesRow = '1:1';

  onProgress?.({
    stage: 'Compressing .xlsx archive',
    percent: 82,
    detail: `Packaging ${lastRowNumber.toLocaleString()} rows × ${dataset.columnCount} columns`,
  });
  await yieldToUI();

  const rawBuffer = await workbook.xlsx.writeBuffer();
  const arrayBuffer =
    rawBuffer instanceof ArrayBuffer
      ? rawBuffer
      : (rawBuffer as Uint8Array).slice().buffer;

  onProgress?.({
    stage: 'Verifying exported workbook',
    percent: 93,
    detail: 'Inspecting worksheet count, rows, columns & filters',
  });
  await yieldToUI();

  const verification = await verifyExcelBuffer(arrayBuffer, fileName, {
    expectedDataRows: totalRows,
    expectedColumns: dataset.columnCount,
    expectFreeze: options.freezeTopRow,
    expectAutoFilter: options.enableAutoFilter,
    expectHeaderStyle: options.styleHeaders,
    durationMs: Math.round(performance.now() - start),
  });

  onProgress?.({ stage: 'Complete', percent: 100 });

  return {
    buffer: arrayBuffer,
    fileName,
    verification,
  };
}

/**
 * Directly inspects the generated OpenXML .xlsx ZIP archive to verify structural integrity:
 * - Exactly ONE worksheet inside xl/worksheets/
 * - Total row & column count match source CSV
 * - AutoFilter range present
 * - Freeze pane present
 * - Header styling present
 */
export async function verifyExcelBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  expected: {
    expectedDataRows: number;
    expectedColumns: number;
    expectFreeze: boolean;
    expectAutoFilter: boolean;
    expectHeaderStyle: boolean;
    durationMs: number;
  }
): Promise<ExcelVerificationReport> {
  const zip = await JSZip.loadAsync(buffer);
  const worksheetFiles = Object.keys(zip.files)
    .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
    .sort();

  const workbookXml = (await zip.file('xl/workbook.xml')?.async('string')) ?? '';
  const sheetNameMatches = [...workbookXml.matchAll(/<sheet\b[^>]*name="([^"]+)"/g)].map(
    (m) => m[1]
  );

  const sheetXml = (await zip.file(worksheetFiles[0] ?? 'xl/worksheets/sheet1.xml')?.async('string')) ?? '';

  // Count rows efficiently via regex without blowing memory on huge sheets
  const rowMatches = sheetXml.match(/<row\b[^>]*>/g);
  const totalWorksheetRows = rowMatches ? rowMatches.length : 0;
  const dataRowCount = Math.max(0, totalWorksheetRows - 1);

  // Extract dimension ref & header row cell count
  const firstRowMatch = sheetXml.match(/<row\b[^>]*\br="1"[^>]*>([\s\S]*?)<\/row>/);
  const headerCellMatches = firstRowMatch ? firstRowMatch[1].match(/<c\b[^>]*>/g) : null;
  const headerCellsCount = headerCellMatches ? headerCellMatches.length : 0;
  const styledHeaderCells = firstRowMatch
    ? (firstRowMatch[1].match(/<c\b[^>]*\bs="[1-9]\d*"[^>]*>/g)?.length ?? 0)
    : 0;

  const autoFilterMatch = sheetXml.match(/<autoFilter\b[^>]*\bref="([^"]+)"/);
  const autoFilterRef = autoFilterMatch ? autoFilterMatch[1] : null;
  const freezeTopRow = /<pane\b[^>]*\bySplit="1"[^>]*\bstate="frozen"/.test(sheetXml) ||
    /<pane\b[^>]*\bstate="frozen"[^>]*\bySplit="1"/.test(sheetXml);

  const mismatches: string[] = [];
  if (worksheetFiles.length !== 1) {
    mismatches.push(`Expected 1 worksheet, found ${worksheetFiles.length}.`);
  }
  if (dataRowCount !== expected.expectedDataRows) {
    mismatches.push(
      `Expected ${expected.expectedDataRows.toLocaleString()} data rows, found ${dataRowCount.toLocaleString()}.`
    );
  }
  if (headerCellsCount !== expected.expectedColumns) {
    mismatches.push(
      `Expected ${expected.expectedColumns} columns, found ${headerCellsCount}.`
    );
  }
  if (expected.expectAutoFilter && !autoFilterRef) {
    mismatches.push('AutoFilter XML tag was not detected.');
  }
  if (expected.expectFreeze && !freezeTopRow) {
    mismatches.push('Freeze top row pane was not detected.');
  }
  if (expected.expectHeaderStyle && styledHeaderCells < expected.expectedColumns) {
    mismatches.push('Not all header cells received styling.');
  }

  return {
    verified: mismatches.length === 0,
    fileName,
    fileSizeBytes: buffer.byteLength,
    sheetCount: worksheetFiles.length,
    sheetNames: sheetNameMatches.length > 0 ? sheetNameMatches : ['Sheet1'],
    totalWorksheetRows,
    dataRowCount,
    columnCount: headerCellsCount,
    expectedDataRows: expected.expectedDataRows,
    expectedColumns: expected.expectedColumns,
    headerRowPresent: headerCellsCount > 0,
    autoFilterRef,
    freezeTopRow,
    styledHeaderCells,
    durationMs: expected.durationMs,
    mismatches,
  };
}
