import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Share2,
} from 'lucide-react';
import {
  type CsvDataset,
  type PdfExportOptions,
  formatBytes,
} from '../types/csv';
import { type PdfBuildResult } from '../utils/pdfExporter';

interface PdfPreviewViewProps {
  dataset: CsvDataset | null;
  pdfOptions: PdfExportOptions;
  pdfResult: PdfBuildResult | null;
  busy: boolean;
  onConvertPdf: (maxRows?: number) => void;
  onDownloadPdf: () => void;
  onSharePdf: () => void;
  onBackToConverter: () => void;
}

const ROWS_PER_A4_PAGE = 32;

export const PdfPreviewView: React.FC<PdfPreviewViewProps> = ({
  dataset,
  pdfOptions,
  pdfResult,
  busy,
  onConvertPdf,
  onDownloadPdf,
  onSharePdf,
  onBackToConverter,
}) => {
  const [mode, setMode] = useState<'sheet' | 'binary'>('sheet');
  const [page, setPage] = useState(0);

  if (!dataset) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <FileText className="mx-auto h-10 w-10 text-blue-700" />
        <h2 className="mt-4 text-lg font-bold text-slate-900">No CSV loaded yet</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Upload a CSV file or load the 7,442-record test dataset to preview A4 landscape PDF pages.
        </p>
        <button
          type="button"
          onClick={onBackToConverter}
          className="mt-5 inline-flex h-10 items-center rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
        >
          Go to Converter
        </button>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(dataset.rowCount / ROWS_PER_A4_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const start = safePage * ROWS_PER_A4_PAGE;
  const pageRows = dataset.rows.slice(start, start + ROWS_PER_A4_PAGE);
  const showHeaderOnThisPage = pdfOptions.repeatHeader || safePage === 0;
  const todayStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setMode('sheet')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              mode === 'sheet'
                ? 'bg-white text-blue-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            A4 Page Layout ({totalPages} pages)
          </button>
          <button
            type="button"
            onClick={() => setMode('binary')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              mode === 'binary'
                ? 'bg-white text-blue-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Generated PDF File
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              onConvertPdf(250);
              setMode('binary');
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            Quick PDF (250 rows)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              onConvertPdf(undefined);
              setMode('binary');
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            {busy ? 'Rendering…' : 'Export Full PDF'}
          </button>
          {pdfResult && (
            <>
              <button
                type="button"
                onClick={onDownloadPdf}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Save
              </button>
              <button
                type="button"
                onClick={onSharePdf}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            </>
          )}
        </div>
      </div>

      {mode === 'sheet' ? (
        <div className="space-y-3">
          {/* Simulated A4 Landscape Sheet (aspect 297 x 210) */}
          <div className="data-scroll overflow-x-auto rounded-xl border border-slate-200 bg-slate-200/70 p-4 sm:p-6">
            <div className="mx-auto flex min-w-[920px] max-w-[1120px] flex-col rounded-sm border border-slate-300 bg-white px-6 py-5 shadow-md">
              {/* Running Document Header */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="text-xs font-bold text-slate-900">
                  {pdfOptions.title || dataset.fileName}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {dataset.rowCount.toLocaleString()} records · {dataset.columnCount} columns ·{' '}
                  {dataset.delimiterLabel}
                </div>
              </div>

              {/* Repeating Table */}
              <div className="mt-3 overflow-hidden border border-slate-200">
                <table className="w-full table-fixed border-collapse text-[9px] leading-tight">
                  {showHeaderOnThisPage && (
                    <thead>
                      <tr className="bg-blue-800 text-white">
                        {dataset.columns.map((col) => (
                          <th
                            key={`pdf-h-${col.index}`}
                            className="truncate border-r border-blue-700 px-1 py-1.5 text-left font-semibold last:border-r-0"
                            title={col.header}
                          >
                            {col.header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                  )}
                  <tbody>
                    {pageRows.map((row, idx) => (
                      <tr
                        key={`pdf-r-${start + idx}`}
                        className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                      >
                        {dataset.columns.map((col) => {
                          const numeric =
                            col.type === 'number' ||
                            col.type === 'integer' ||
                            col.type === 'decimal' ||
                            col.type === 'currency' ||
                            col.type === 'percent';
                          return (
                            <td
                              key={`pdf-c-${start + idx}-${col.index}`}
                              className={`truncate border-t border-r border-slate-200 px-1 py-1 text-slate-900 last:border-r-0 ${
                                numeric
                                  ? 'text-right font-mono tabular-nums'
                                  : col.type === 'date'
                                    ? 'text-center font-mono tabular-nums'
                                    : 'text-left'
                              }`}
                              title={row[col.index] ?? ''}
                            >
                              {row[col.index] ?? ''}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Running Document Footer with Page Number */}
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-2 text-[10px]">
                <span className="text-slate-500">
                  CSV Converter Pro · A4 Landscape · {todayStr}
                </span>
                {pdfOptions.showPageNumbers && (
                  <span className="font-semibold text-blue-800 tabular-nums">
                    Page {safePage + 1} of {totalPages}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Page Navigation Bar */}
          <div className="flex flex-col items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs sm:flex-row">
            <span className="text-slate-600 tabular-nums">
              Showing rows {(start + 1).toLocaleString()}–
              {Math.min(start + ROWS_PER_A4_PAGE, dataset.rowCount).toLocaleString()} of{' '}
              {dataset.rowCount.toLocaleString()} · Headers repeat every page:{' '}
              <strong className="text-slate-900">{pdfOptions.repeatHeader ? 'Yes' : 'No'}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                aria-label="Previous PDF page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[96px] text-center font-mono tabular-nums text-slate-800">
                Page {safePage + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage + 1 >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                aria-label="Next PDF page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : pdfResult ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">{pdfResult.fileName}</span>
            <span className="tabular-nums">
              {formatBytes(pdfResult.blob.size)} · {pdfResult.pageCount.toLocaleString()} pages ·{' '}
              {pdfResult.rowsExported.toLocaleString()} rows · {pdfResult.durationMs} ms
            </span>
          </div>
          <iframe
            src={pdfResult.url}
            title="Generated PDF Preview"
            className="h-[640px] w-full border-0 bg-slate-100"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-400" />
          <h3 className="mt-3 text-base font-bold text-slate-900">No PDF binary generated yet</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
            Generate a quick 250-row preview PDF or export the complete {dataset.rowCount.toLocaleString()}-row A4 landscape PDF to inspect the embedded binary stream.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => onConvertPdf(250)}
              className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              Quick PDF (250 rows)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onConvertPdf(undefined)}
              className="inline-flex h-9 items-center rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              Export Full PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
