import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  RotateCcw,
  Share2,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import {
  type ColumnDataType,
  type ConversionProgress,
  type CsvDataset,
  type ExcelExportOptions,
  type ExcelVerificationReport,
  type GeneratedFile,
  type PdfExportOptions,
  type SupportedDelimiter,
  formatBytes,
} from '../types/csv';
import { FORMAT_LABELS } from '../utils/csvParser';
import { type PdfBuildResult } from '../utils/pdfExporter';

interface ConverterDashboardProps {
  dataset: CsvDataset | null;
  delimiterSetting: SupportedDelimiter | 'auto';
  hasHeader: boolean;
  progress: ConversionProgress | null;
  error: string | null;
  notice: string | null;
  busyTask: 'parsing' | 'excel' | 'pdf' | null;
  excelOptions: ExcelExportOptions;
  pdfOptions: PdfExportOptions;
  excelFile: GeneratedFile | null;
  excelVerification: ExcelVerificationReport | null;
  pdfResult: PdfBuildResult | null;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  onDownloadSampleCsv: () => void;
  onDelimiterChange: (delimiter: SupportedDelimiter | 'auto') => void;
  onHasHeaderChange: (hasHeader: boolean) => void;
  onExcelOptionsChange: (next: ExcelExportOptions) => void;
  onPdfOptionsChange: (next: PdfExportOptions) => void;
  onConvertExcel: () => void;
  onConvertPdf: (maxRows?: number) => void;
  onDownloadExcel: () => void;
  onShareExcel: () => void;
  onDownloadPdf: () => void;
  onSharePdf: () => void;
  onOpenExcelPreview: () => void;
  onOpenPdfPreview: () => void;
  onColumnTypeChange: (columnIndex: number, nextType: ColumnDataType) => void;
  onClearDataset: () => void;
}

const DELIMITER_BUTTONS: Array<{ value: SupportedDelimiter | 'auto'; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: ',', label: 'Comma ,' },
  { value: ';', label: 'Semi ;' },
  { value: '\t', label: 'Tab' },
  { value: '^', label: 'Caret ^' },
  { value: '|', label: 'Pipe |' },
];

export const ConverterDashboard: React.FC<ConverterDashboardProps> = ({
  dataset,
  delimiterSetting,
  hasHeader,
  progress,
  error,
  notice,
  busyTask,
  excelOptions,
  pdfOptions,
  excelFile,
  excelVerification,
  pdfResult,
  onFileSelected,
  onLoadSample,
  onDownloadSampleCsv,
  onDelimiterChange,
  onHasHeaderChange,
  onExcelOptionsChange,
  onPdfOptionsChange,
  onConvertExcel,
  onConvertPdf,
  onDownloadExcel,
  onShareExcel,
  onDownloadPdf,
  onSharePdf,
  onOpenExcelPreview,
  onOpenPdfPreview,
  onColumnTypeChange,
  onClearDataset,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const isBusy = busyTask !== null;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (isBusy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.txt,.tsv,.dat,text/csv,text/plain"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFileSelected(file);
          e.target.value = '';
        }}
      />

      {/* Error feedback banner */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p className="leading-relaxed">{error}</p>
        </div>
      )}

      {/* Subtle confirmation feedback */}
      {notice && !error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-700" />
          <span>{notice}</span>
        </div>
      )}

      {/* Active progress indicator */}
      {progress && isBusy && (
        <div className="rounded-xl border border-blue-200 bg-white px-5 py-4">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-semibold text-slate-900">{progress.stage}</span>
            <span className="font-mono text-xs font-medium text-blue-700 tabular-nums">
              {progress.percent}%
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-700 transition-all duration-150"
              style={{ width: `${Math.max(4, progress.percent)}%` }}
            />
          </div>
          {progress.detail && (
            <p className="mt-2 text-xs text-slate-500">{progress.detail}</p>
          )}
        </div>
      )}

      {/* Empty state / Upload surface */}
      {!dataset ? (
        <section className="space-y-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed bg-white px-6 py-14 text-center transition-colors sm:px-10 ${
              dragging ? 'border-blue-600 bg-blue-50/50' : 'border-slate-300'
            }`}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <UploadCloud className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Convert large CSV files locally
            </h2>
            <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Drop a CSV file here or select from device storage. Automatically detects comma, semicolon, tab, caret (^), and pipe delimiters with zero server uploads.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-blue-700 px-6 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderOpen className="h-4 w-4" />
                Select CSV File
              </button>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>10,000+ rows supported</span>
              <span aria-hidden="true">·</span>
              <span>50+ columns</span>
              <span aria-hidden="true">·</span>
              <span>Works 100% offline</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onDownloadSampleCsv}
                className="font-medium text-blue-700 underline-offset-2 hover:underline cursor-pointer"
              >
                Download raw test .csv
              </button>
            </div>
          </div>

          {/* Concise capability specification row */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-sm font-semibold text-slate-900">Single-sheet Excel</div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Always creates exactly one worksheet with blue headers, auto-adjusted widths, filters, frozen top row, and typed number/date formats.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-sm font-semibold text-slate-900">A4 Landscape PDF</div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Generates multi-page landscape reports with repeated column headers on every page, crisp alternating rows, and Page X of Y footers.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-sm font-semibold text-slate-900">Flutter Android Ready</div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Includes full offline Dart source code, AndroidManifest permissions, MediaStore Downloads saving, share sheet, and APK build guide.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Dataset Summary Bar */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h2 className="truncate text-lg font-bold tracking-tight text-slate-900">
                    {dataset.fileName}
                  </h2>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="tabular-nums">{formatBytes(dataset.fileSizeBytes)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {dataset.delimiterAutoDetected
                      ? `Detected ${dataset.delimiterLabel} (${Math.round(dataset.delimiterConfidence * 100)}% confidence)`
                      : `Manual ${dataset.delimiterLabel}`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Parsed in {dataset.parseDurationMs} ms</span>
                  <span aria-hidden="true">·</span>
                  <span>Offline</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Replace CSV
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onClearDataset}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>

            {/* Key dataset metrics in clean hairline-divided row */}
            <div className="mt-5 grid grid-cols-2 divide-y divide-slate-100 border-t border-slate-100 pt-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="pb-3 sm:pb-0 sm:pr-5">
                <div className="text-xs font-medium text-slate-500">Data Records</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {dataset.rowCount.toLocaleString()}
                </div>
              </div>
              <div className="pb-3 pl-4 sm:pb-0 sm:px-5">
                <div className="text-xs font-medium text-slate-500">Columns</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {dataset.columnCount}
                </div>
              </div>
              <div className="pt-3 sm:pt-0 sm:px-5">
                <div className="text-xs font-medium text-slate-500">Total Cells</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {(dataset.rowCount * dataset.columnCount).toLocaleString()}
                </div>
              </div>
              <div className="pt-3 pl-4 sm:pt-0 sm:pl-5">
                <div className="text-xs font-medium text-slate-500">Excel Worksheets</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
                  1
                </div>
              </div>
            </div>

            {/* Delimiter override & Header toggle */}
            <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-medium text-slate-600">Delimiter</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {DELIMITER_BUTTONS.map((btn) => {
                    const active = delimiterSetting === btn.value;
                    return (
                      <button
                        key={btn.label}
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDelimiterChange(btn.value)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-blue-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={hasHeader}
                  disabled={isBusy}
                  onChange={(e) => onHasHeaderChange(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                />
                First row contains column headers
              </label>
            </div>

            {dataset.warnings.length > 0 && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                {dataset.warnings.join(' ')}
              </div>
            )}
          </section>

          {/* Dual Balanced Export Panels */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Excel Export Panel */}
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <FileSpreadsheet className="h-5 w-5 text-blue-700" />
                    Excel Workbook (.xlsx)
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Single worksheet · Styled blue headers · Never splits data
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3.5 text-sm">
                <div>
                  <label
                    htmlFor="sheet-name-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Worksheet name (max 31 characters)
                  </label>
                  <input
                    id="sheet-name-input"
                    type="text"
                    maxLength={31}
                    value={excelOptions.sheetName}
                    onChange={(e) =>
                      onExcelOptionsChange({ ...excelOptions, sheetName: e.target.value })
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                  {[
                    { key: 'freezeTopRow', label: 'Freeze top header row' },
                    { key: 'enableAutoFilter', label: 'Enable column AutoFilter' },
                    { key: 'autoFitColumns', label: 'Auto-adjust column widths' },
                    { key: 'styleHeaders', label: 'Corporate blue header style' },
                    { key: 'applyNumberDateFormats', label: 'Number & date formatting' },
                    { key: 'zebraStriping', label: 'Alternating row shading' },
                    { key: 'wrapText', label: 'Wrap text inside cells' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 select-none"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(excelOptions[item.key as keyof ExcelExportOptions])}
                        onChange={(e) =>
                          onExcelOptionsChange({
                            ...excelOptions,
                            [item.key]: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                      />
                      {item.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onConvertExcel}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  {busyTask === 'excel' ? 'Generating…' : 'Convert to Excel'}
                </button>
                <button
                  type="button"
                  onClick={onOpenExcelPreview}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Eye className="h-4 w-4" />
                  Preview
                </button>
              </div>

              {excelFile && excelVerification && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span>
                          {excelVerification.verified
                            ? 'Single-sheet OpenXML verified'
                            : 'Verification warning'}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-600">
                        {excelFile.fileName} · {formatBytes(excelFile.sizeBytes)} ·{' '}
                        {excelVerification.durationMs} ms
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 font-mono text-[11px] text-slate-600 tabular-nums">
                        <span>Sheets: {excelVerification.sheetCount}</span>
                        <span>·</span>
                        <span>Rows: {excelVerification.dataRowCount.toLocaleString()}</span>
                        <span>·</span>
                        <span>Cols: {excelVerification.columnCount}</span>
                        {excelVerification.autoFilterRef && (
                          <>
                            <span>·</span>
                            <span>Filter: {excelVerification.autoFilterRef}</span>
                          </>
                        )}
                        {excelVerification.freezeTopRow && (
                          <>
                            <span>·</span>
                            <span>Frozen Row 1</span>
                          </>
                        )}
                      </div>
                      {excelVerification.mismatches.length > 0 && (
                        <p className="mt-1.5 text-xs text-red-700">
                          {excelVerification.mismatches.join(' ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="mt-3.5 flex gap-2.5">
                    <button
                      type="button"
                      onClick={onDownloadExcel}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download .xlsx
                    </button>
                    <button
                      type="button"
                      onClick={onShareExcel}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* PDF Export Panel */}
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <FileText className="h-5 w-5 text-blue-700" />
                  PDF Report (.pdf)
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  A4 Landscape · Repeated headers every page · Page numbers
                </p>
              </div>

              <div className="mt-5 space-y-3.5 text-sm">
                <div>
                  <label
                    htmlFor="pdf-title-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Document header title
                  </label>
                  <input
                    id="pdf-title-input"
                    type="text"
                    value={pdfOptions.title}
                    onChange={(e) =>
                      onPdfOptionsChange({ ...pdfOptions, title: e.target.value })
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="pdf-density-select"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Table typography scale
                    </label>
                    <select
                      id="pdf-density-select"
                      value={pdfOptions.fontSize}
                      onChange={(e) =>
                        onPdfOptionsChange({
                          ...pdfOptions,
                          fontSize: e.target.value as 'compact' | 'standard',
                        })
                      }
                      className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="compact">Compact (best for 18+ columns)</option>
                      <option value="standard">Standard (best for 1–16 columns)</option>
                    </select>
                  </div>
                  <div className="flex flex-col justify-end gap-2 pb-1">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 select-none">
                      <input
                        type="checkbox"
                        checked={pdfOptions.repeatHeader}
                        onChange={(e) =>
                          onPdfOptionsChange({
                            ...pdfOptions,
                            repeatHeader: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                      />
                      Repeat headers on every page
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 select-none">
                      <input
                        type="checkbox"
                        checked={pdfOptions.showPageNumbers}
                        onChange={(e) =>
                          onPdfOptionsChange({
                            ...pdfOptions,
                            showPageNumbers: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                      />
                      Add Page X of Y numbers
                    </label>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onConvertPdf(undefined)}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  {busyTask === 'pdf' ? 'Rendering…' : 'Export Full PDF'}
                </button>
                <button
                  type="button"
                  onClick={onOpenPdfPreview}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Eye className="h-4 w-4" />
                  Preview
                </button>
              </div>

              {pdfResult && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>A4 Landscape PDF ready</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-600">
                    {pdfResult.fileName} · {formatBytes(pdfResult.blob.size)} ·{' '}
                    {pdfResult.pageCount.toLocaleString()} pages ·{' '}
                    {pdfResult.rowsExported.toLocaleString()} rows
                  </p>
                  <div className="mt-3.5 flex gap-2.5">
                    <button
                      type="button"
                      onClick={onDownloadPdf}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download .pdf
                    </button>
                    <button
                      type="button"
                      onClick={onSharePdf}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Column Schema & Detected Format Profile */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Detected Column Schema ({dataset.columnCount} columns)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Numeric IDs (like Registration ID) and amounts (like Claim Paid Amount) auto-convert to Excel numbers. Override any column below if needed.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenExcelPreview}
                className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
              >
                Open full spreadsheet →
              </button>
            </div>
            <div className="data-scroll max-h-80 overflow-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr className="border-b border-slate-200">
                    <th className="w-12 px-4 py-2.5 font-semibold">Col</th>
                    <th className="px-4 py-2.5 font-semibold">Header Name</th>
                    <th className="px-4 py-2.5 font-semibold">Excel Format</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Width</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Populated</th>
                    <th className="px-4 py-2.5 font-semibold">Sample Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataset.columns.map((col) => (
                    <tr key={col.index} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2 font-mono font-semibold text-blue-700">
                        {col.letter}
                      </td>
                      <td className="px-4 py-2 font-medium text-slate-900">{col.header}</td>
                      <td className="px-4 py-1.5">
                        <select
                          aria-label={`Excel format for ${col.header}`}
                          value={col.type}
                          disabled={isBusy}
                          onChange={(e) =>
                            onColumnTypeChange(col.index, e.target.value as ColumnDataType)
                          }
                          className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                        >
                          {(Object.keys(FORMAT_LABELS) as ColumnDataType[]).map((t) => (
                            <option key={t} value={t}>
                              {FORMAT_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-slate-600 tabular-nums">
                        {col.maxWidth}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-slate-600 tabular-nums">
                        {col.nonEmptyCount.toLocaleString()}
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-2 font-mono text-slate-700">
                        {col.sampleValue || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
