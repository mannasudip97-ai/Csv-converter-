import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { type CsvDataset, type GeneratedFile } from '../types/csv';
import { parseFlexibleNumber } from '../utils/csvParser';

function formatPreviewCell(raw: string, type: CsvDataset['columns'][number]['type']): string {
  if (!raw || type === 'text' || type === 'date' || type === 'percent') return raw;
  const parsed = parseFlexibleNumber(raw);
  if (!parsed) return raw;
  if (type === 'number') {
    return parsed.isInteger ? String(Math.trunc(parsed.value)) : String(parsed.value);
  }
  if (type === 'integer') {
    return Math.round(parsed.value).toLocaleString('en-US');
  }
  if (type === 'decimal') {
    return parsed.value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (type === 'currency') {
    const sym = parsed.currencySymbol ?? '$';
    return `${parsed.value < 0 ? '-' : ''}${sym}${Math.abs(parsed.value).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return raw;
}

interface ExcelPreviewViewProps {
  dataset: CsvDataset | null;
  sheetName: string;
  excelFile: GeneratedFile | null;
  busy: boolean;
  onConvertExcel: () => void;
  onDownloadExcel: () => void;
  onShareExcel: () => void;
  onBackToConverter: () => void;
}

const PAGE_SIZE = 100;

export const ExcelPreviewView: React.FC<ExcelPreviewViewProps> = ({
  dataset,
  sheetName,
  excelFile,
  busy,
  onConvertExcel,
  onDownloadExcel,
  onShareExcel,
  onBackToConverter,
}) => {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const processedRows = useMemo(() => {
    if (!dataset) return [];
    const trimmed = query.trim().toLowerCase();
    let list = trimmed
      ? dataset.rows.filter((row) =>
          row.some((cell) => cell.toLowerCase().includes(trimmed))
        )
      : dataset.rows;

    if (sortCol !== null) {
      const colType = dataset.columns[sortCol]?.type ?? 'text';
      const factor = sortDir === 'asc' ? 1 : -1;
      list = [...list].sort((a, b) => {
        const av = a[sortCol] ?? '';
        const bv = b[sortCol] ?? '';
        if (colType === 'number' || colType === 'integer' || colType === 'decimal' || colType === 'currency' || colType === 'percent') {
          const an = Number(av.replace(/[$€£₹,%\s]/g, ''));
          const bn = Number(bv.replace(/[$€£₹,%\s]/g, ''));
          if (Number.isFinite(an) && Number.isFinite(bn)) return (an - bn) * factor;
        }
        return av.localeCompare(bv) * factor;
      });
    }
    return list;
  }, [dataset, query, sortCol, sortDir]);

  if (!dataset) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <FileSpreadsheet className="mx-auto h-10 w-10 text-blue-700" />
        <h2 className="mt-4 text-lg font-bold text-slate-900">No CSV loaded yet</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Upload a CSV file or load the 7,442-record test dataset to inspect the single-sheet Excel preview.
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

  const totalPages = Math.max(1, Math.ceil(processedRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const startIdx = safePage * PAGE_SIZE;
  const pageRows = processedRows.slice(startIdx, startIdx + PAGE_SIZE);

  const toggleSort = (colIndex: number) => {
    if (sortCol === colIndex) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(colIndex);
      setSortDir('asc');
    }
    setPage(0);
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Spreadsheet Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder={`Search ${dataset.rowCount.toLocaleString()} rows × ${dataset.columnCount} columns…`}
            className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setPage(0);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {excelFile ? (
            <>
              <button
                type="button"
                onClick={onDownloadExcel}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download .xlsx
              </button>
              <button
                type="button"
                onClick={onShareExcel}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={onConvertExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {busy ? 'Generating…' : 'Generate .xlsx'}
            </button>
          )}
        </div>
      </div>

      {/* Spreadsheet Grid with Frozen Top Row & Column Letters */}
      <div className="data-scroll relative h-[560px] overflow-auto">
        <table className="w-max min-w-full border-collapse text-xs">
          <thead className="sticky top-0 z-20">
            {/* Excel column letter bar */}
            <tr className="bg-slate-100 text-[11px] font-mono text-slate-500">
              <th className="sticky left-0 z-30 w-12 border-b border-r border-slate-300 bg-slate-200 px-2 py-1 text-center font-medium">
                &nbsp;
              </th>
              {dataset.columns.map((col) => (
                <th
                  key={`letter-${col.index}`}
                  className="border-b border-r border-slate-200 px-3 py-1 text-center font-medium"
                >
                  {col.letter}
                </th>
              ))}
            </tr>
            {/* Corporate blue frozen header row */}
            <tr className="bg-blue-800 text-white">
              <th className="sticky left-0 z-30 w-12 border-b border-r border-blue-900 bg-blue-900 px-2 py-2 text-center font-mono text-[11px] font-semibold">
                1
              </th>
              {dataset.columns.map((col) => {
                const isSorted = sortCol === col.index;
                const numeric =
                  col.type === 'number' ||
                  col.type === 'integer' ||
                  col.type === 'decimal' ||
                  col.type === 'currency' ||
                  col.type === 'percent';
                return (
                  <th
                    key={`head-${col.index}`}
                    onClick={() => toggleSort(col.index)}
                    className={`cursor-pointer border-b border-r border-blue-700 px-3 py-2 font-semibold select-none hover:bg-blue-700 whitespace-nowrap ${
                      numeric ? 'text-right' : col.type === 'date' ? 'text-center' : 'text-left'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.header}
                      {isSorted &&
                        (sortDir === 'asc' ? (
                          <ArrowUp className="h-3 w-3 text-blue-200" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-blue-200" />
                        ))}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, idx) => {
              const excelRowNum = startIdx + idx + 2;
              const isStripe = idx % 2 === 1;
              return (
                <tr
                  key={`r-${excelRowNum}`}
                  className={`${isStripe ? 'bg-slate-50/70' : 'bg-white'} hover:bg-blue-50/60`}
                >
                  <td className="sticky left-0 z-10 border-b border-r border-slate-200 bg-slate-50 px-2 py-1.5 text-center font-mono text-[11px] text-slate-500 tabular-nums">
                    {excelRowNum}
                  </td>
                  {dataset.columns.map((col) => {
                    const numeric =
                      col.type === 'number' ||
                      col.type === 'integer' ||
                      col.type === 'decimal' ||
                      col.type === 'currency' ||
                      col.type === 'percent';
                    return (
                      <td
                        key={`c-${excelRowNum}-${col.index}`}
                        className={`min-w-[100px] max-w-[260px] border-b border-r border-slate-200/80 px-3 py-1.5 align-middle text-slate-900 ${
                          numeric
                            ? 'text-right font-mono tabular-nums whitespace-nowrap'
                            : col.type === 'date'
                              ? 'text-center font-mono tabular-nums whitespace-nowrap'
                              : 'text-left whitespace-normal break-words leading-snug'
                        }`}
                      >
                        {formatPreviewCell(row[col.index] ?? '', col.type)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {pageRows.length === 0 && (
              <tr>
                <td
                  colSpan={dataset.columnCount + 1}
                  className="px-6 py-16 text-center text-sm text-slate-500"
                >
                  No rows match “{query}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Single-Sheet Workbook Tab Bar + Pagination */}
      <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 text-xs">
          <div className="inline-flex items-center gap-1.5 rounded-t-md border border-slate-300 bg-white px-3 py-1 font-semibold text-blue-800">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{sheetName || 'Data'}</span>
          </div>
          <span className="text-slate-500 tabular-nums">
            1 worksheet · {processedRows.length.toLocaleString()} rows · {dataset.columnCount} cols
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-700">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[100px] text-center font-mono tabular-nums">
            Page {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage + 1 >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
