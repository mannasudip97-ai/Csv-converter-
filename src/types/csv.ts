export type SupportedDelimiter = ',' | ';' | '\t' | '^' | '|';

export type ColumnDataType = 'text' | 'number' | 'integer' | 'decimal' | 'currency' | 'percent' | 'date';

export interface DelimiterCandidate {
  delimiter: SupportedDelimiter;
  label: string;
  symbol: string;
  avgColumns: number;
  consistency: number; // 0..1 ratio of lines matching modal column count
  score: number;
  sampleLineColumns: number;
}

export interface DelimiterDetectionResult {
  detected: SupportedDelimiter;
  label: string;
  symbol: string;
  confidence: number; // 0..1
  candidates: DelimiterCandidate[];
  linesSampled: number;
}

export interface ColumnSchema {
  index: number;
  letter: string;
  header: string;
  type: ColumnDataType;
  maxWidth: number;
  nonEmptyCount: number;
  emptyCount: number;
  sampleValue: string;
  formatLabel: string;
  numFmt?: string;
}

export interface CsvDataset {
  fileName: string;
  fileSizeBytes: number;
  delimiter: SupportedDelimiter;
  delimiterLabel: string;
  delimiterAutoDetected: boolean;
  delimiterConfidence: number;
  hasHeader: boolean;
  headers: string[];
  rows: string[][];
  rowCount: number;
  columnCount: number;
  columns: ColumnSchema[];
  parseDurationMs: number;
  warnings: string[];
  sourceTextLength: number;
  loadedAt: string;
}

export interface ExcelExportOptions {
  sheetName: string;
  freezeTopRow: boolean;
  enableAutoFilter: boolean;
  autoFitColumns: boolean;
  styleHeaders: boolean;
  applyNumberDateFormats: boolean;
  zebraStriping: boolean;
  wrapText: boolean;
}

export interface ExcelVerificationReport {
  verified: boolean;
  fileName: string;
  fileSizeBytes: number;
  sheetCount: number;
  sheetNames: string[];
  totalWorksheetRows: number;
  dataRowCount: number;
  columnCount: number;
  expectedDataRows: number;
  expectedColumns: number;
  headerRowPresent: boolean;
  autoFilterRef: string | null;
  freezeTopRow: boolean;
  styledHeaderCells: number;
  durationMs: number;
  mismatches: string[];
}

export interface PdfExportOptions {
  title: string;
  fontSize: 'compact' | 'standard';
  repeatHeader: boolean;
  showPageNumbers: boolean;
  maxRowsPreview?: number; // undefined = all rows
  selectedColumnIndices?: number[]; // undefined = all columns
}

export interface ConversionProgress {
  stage: string;
  percent: number;
  detail?: string;
}

export interface GeneratedFile {
  blob: Blob;
  url: string;
  fileName: string;
  sizeBytes: number;
  createdAt: string;
  mimeType: string;
}

export type AppView = 'converter' | 'excel-preview' | 'pdf-preview' | 'flutter-source';

export function columnIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeBaseName(fileName: string): string {
  return fileName
    .replace(/\.(csv|txt|tsv|dat)$/i, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_') || 'converted_data';
}
