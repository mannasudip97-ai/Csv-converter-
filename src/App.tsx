import React, { useEffect, useRef, useState } from 'react';
import {
  Code2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Menu,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ConverterDashboard } from './components/ConverterDashboard';
import { ExcelPreviewView } from './components/ExcelPreviewView';
import { FlutterSourceView } from './components/FlutterSourceView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PdfPreviewView } from './components/PdfPreviewView';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  type AppView,
  type ColumnDataType,
  type ConversionProgress,
  type CsvDataset,
  type ExcelExportOptions,
  type ExcelVerificationReport,
  type GeneratedFile,
  type PdfExportOptions,
  type SupportedDelimiter,
  sanitizeBaseName,
} from './types/csv';
import { FORMAT_LABELS, parseCsvAsync } from './utils/csvParser';
import { buildExcelWorkbook } from './utils/excelExporter';
import { shareOrDownloadFile, triggerBlobDownload, triggerTextDownload } from './utils/fileActions';
import { type PdfBuildResult, buildPdfDocument } from './utils/pdfExporter';
import { TEST_FILE_NAME, generateTestCaretCsv } from './utils/sampleDataset';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const PDF_MIME = 'application/pdf';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'converter', label: 'Converter', icon: SlidersHorizontal },
  { id: 'excel-preview', label: 'Excel Preview', icon: FileSpreadsheet },
  { id: 'pdf-preview', label: 'PDF Preview', icon: FileText },
  { id: 'flutter-source', label: 'Flutter Source', icon: Code2 },
];

export function App() {
  const [view, setView] = useState<AppView>('converter');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rawCsvText, setRawCsvText] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [sourceFileSize, setSourceFileSize] = useState<number>(0);

  const [dataset, setDataset] = useState<CsvDataset | null>(null);
  const [delimiterSetting, setDelimiterSetting] = useState<SupportedDelimiter | 'auto'>('auto');
  const [hasHeader, setHasHeader] = useState<boolean>(true);

  const [excelOptions, setExcelOptions] = useState<ExcelExportOptions>({
    sheetName: 'Data',
    freezeTopRow: true,
    enableAutoFilter: true,
    autoFitColumns: true,
    styleHeaders: true,
    applyNumberDateFormats: true,
    zebraStriping: true,
    wrapText: true,
  });

  const [pdfOptions, setPdfOptions] = useState<PdfExportOptions>({
    title: 'CSV Converter Pro Report',
    fontSize: 'compact',
    repeatHeader: true,
    showPageNumbers: true,
  });

  const [busyTask, setBusyTask] = useState<'parsing' | 'excel' | 'pdf' | null>(null);
  const [progress, setProgress] = useState<ConversionProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [excelFile, setExcelFile] = useState<GeneratedFile | null>(null);
  const [excelVerification, setExcelVerification] = useState<ExcelVerificationReport | null>(null);
  const [pdfResult, setPdfResult] = useState<PdfBuildResult | null>(null);

  const topFileInputRef = useRef<HTMLInputElement>(null);

  // Clean up object URLs when replaced or unmounted
  useEffect(() => {
    return () => {
      if (excelFile?.url) URL.revokeObjectURL(excelFile.url);
    };
  }, [excelFile]);

  useEffect(() => {
    return () => {
      if (pdfResult?.url) URL.revokeObjectURL(pdfResult.url);
    };
  }, [pdfResult]);

  const invalidateOutputs = () => {
    setExcelFile((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setExcelVerification(null);
    setPdfResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const runParse = async (
    text: string,
    fileName: string,
    fileSizeBytes: number,
    delimiter: SupportedDelimiter | 'auto',
    headerFlag: boolean
  ) => {
    setError(null);
    setNotice(null);
    invalidateOutputs();
    setBusyTask('parsing');
    setProgress({ stage: 'Reading CSV file', percent: 4 });

    try {
      const parsed = await parseCsvAsync(text, {
        fileName,
        fileSizeBytes,
        delimiter,
        hasHeader: headerFlag,
        onProgress: setProgress,
      });

      setRawCsvText(text);
      setSourceFileName(fileName);
      setSourceFileSize(fileSizeBytes);
      setDataset(parsed);
      setPdfOptions((prev) => ({
        ...prev,
        title: sanitizeBaseName(fileName).replace(/_/g, ' '),
        fontSize: parsed.columnCount > 16 ? 'compact' : 'standard',
      }));
      setNotice(
        `Loaded ${parsed.rowCount.toLocaleString()} records × ${parsed.columnCount} columns using ${parsed.delimiterLabel}.`
      );
      setView('converter');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    } finally {
      setBusyTask(null);
      setProgress(null);
    }
  };

  const handleFileSelected = async (file: File) => {
    setError(null);
    setNotice(null);
    if (!/\.(csv|txt|tsv|dat)$/i.test(file.name) && file.type && !file.type.startsWith('text/')) {
      setError('Please select a valid CSV, TSV, or plain-text delimited file.');
      return;
    }

    try {
      const text = await file.text();
      await runParse(text, file.name, file.size, delimiterSetting, hasHeader);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the selected file.');
    }
  };

  const handleLoadSample = async () => {
    setError(null);
    setDelimiterSetting('auto');
    setHasHeader(true);
    const sampleText = generateTestCaretCsv();
    await runParse(sampleText, TEST_FILE_NAME, new Blob([sampleText]).size, 'auto', true);
  };

  const handleDownloadSampleCsv = () => {
    const sampleText = generateTestCaretCsv();
    triggerTextDownload(sampleText, TEST_FILE_NAME);
    setNotice(`Downloaded ${TEST_FILE_NAME} (7,442 records × 22 columns, caret delimited).`);
  };

  const handleDelimiterChange = async (next: SupportedDelimiter | 'auto') => {
    setDelimiterSetting(next);
    if (rawCsvText) {
      await runParse(rawCsvText, sourceFileName, sourceFileSize, next, hasHeader);
    }
  };

  const handleHasHeaderChange = async (next: boolean) => {
    setHasHeader(next);
    if (rawCsvText) {
      await runParse(rawCsvText, sourceFileName, sourceFileSize, delimiterSetting, next);
    }
  };

  const handleConvertExcel = async () => {
    if (!dataset) return;
    setError(null);
    setNotice(null);
    setBusyTask('excel');
    setProgress({ stage: 'Preparing Excel workbook', percent: 5 });

    try {
      const result = await buildExcelWorkbook(dataset, excelOptions, setProgress);
      const blob = new Blob([result.buffer], { type: XLSX_MIME });
      const url = URL.createObjectURL(blob);

      setExcelFile((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          blob,
          url,
          fileName: result.fileName,
          sizeBytes: result.buffer.byteLength,
          createdAt: new Date().toISOString(),
          mimeType: XLSX_MIME,
        };
      });
      setExcelVerification(result.verification);
      setNotice(
        `Verified ${result.fileName}: ${result.verification.sheetCount} worksheet, ${result.verification.dataRowCount.toLocaleString()} records, ${result.verification.columnCount} columns.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Excel generation failed.');
    } finally {
      setBusyTask(null);
      setProgress(null);
    }
  };

  const handleConvertPdf = async (maxRows?: number) => {
    if (!dataset) return;
    setError(null);
    setNotice(null);
    setBusyTask('pdf');
    setProgress({ stage: 'Preparing PDF document', percent: 5 });

    try {
      const result = await buildPdfDocument(
        dataset,
        {
          ...pdfOptions,
          maxRowsPreview: maxRows,
        },
        setProgress
      );

      setPdfResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return result;
      });
      setNotice(
        `Generated ${result.fileName}: ${result.pageCount.toLocaleString()} A4 landscape page${result.pageCount === 1 ? '' : 's'} (${result.rowsExported.toLocaleString()} rows).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF generation failed.');
    } finally {
      setBusyTask(null);
      setProgress(null);
    }
  };

  const handleShareExcel = async () => {
    if (!excelFile) return;
    const res = await shareOrDownloadFile(excelFile.blob, excelFile.fileName, XLSX_MIME);
    if (res.status !== 'cancelled') setNotice(res.message);
  };

  const handleSharePdf = async () => {
    if (!pdfResult) return;
    const res = await shareOrDownloadFile(pdfResult.blob, pdfResult.fileName, PDF_MIME);
    if (res.status !== 'cancelled') setNotice(res.message);
  };

  const currentViewLabel = NAV_ITEMS.find((n) => n.id === view)?.label ?? 'Converter';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <input
        ref={topFileInputRef}
        type="file"
        accept=".csv,.txt,.tsv,.dat,text/csv,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileSelected(f);
          e.target.value = '';
        }}
      />

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white">
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <span className="font-display text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap">
            CSV Converter Pro
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-slate-200 p-4 text-xs text-slate-500">
          <PWAInstallButton variant="sidebar" />
          <div>
            <div className="font-semibold text-slate-700">Local Offline Engine</div>
            <p className="mt-1 leading-relaxed">
              CSV files stay on your device. No server uploads required.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Slide-over Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-[15px] font-bold text-slate-900">
                CSV Converter Pro
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`}
                    />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="space-y-3 border-t border-slate-200 p-4 text-xs text-slate-500">
              <PWAInstallButton variant="sidebar" />
              <div>
                <div className="font-semibold text-slate-700">Local Offline Engine</div>
                <p className="mt-1 leading-relaxed">
                  CSV files stay on your device. No server uploads required.
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Single-Row Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold text-slate-900 sm:text-lg">
                {currentViewLabel}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              disabled={busyTask !== null}
              onClick={() => topFileInputRef.current?.click()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Upload CSV
            </button>
          </div>
        </header>

        {/* Active Workspace View */}
        <main className="mx-auto w-full max-w-[1260px] flex-1 p-4 sm:p-6">
          {view === 'converter' && (
            <ConverterDashboard
              dataset={dataset}
              delimiterSetting={delimiterSetting}
              hasHeader={hasHeader}
              progress={progress}
              error={error}
              notice={notice}
              busyTask={busyTask}
              excelOptions={excelOptions}
              pdfOptions={pdfOptions}
              excelFile={excelFile}
              excelVerification={excelVerification}
              pdfResult={pdfResult}
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              onDownloadSampleCsv={handleDownloadSampleCsv}
              onDelimiterChange={handleDelimiterChange}
              onHasHeaderChange={handleHasHeaderChange}
              onExcelOptionsChange={setExcelOptions}
              onPdfOptionsChange={setPdfOptions}
              onConvertExcel={handleConvertExcel}
              onConvertPdf={handleConvertPdf}
              onDownloadExcel={() =>
                excelFile && triggerBlobDownload(excelFile.blob, excelFile.fileName)
              }
              onShareExcel={handleShareExcel}
              onDownloadPdf={() =>
                pdfResult && triggerBlobDownload(pdfResult.blob, pdfResult.fileName)
              }
              onSharePdf={handleSharePdf}
              onOpenExcelPreview={() => setView('excel-preview')}
              onOpenPdfPreview={() => setView('pdf-preview')}
              onColumnTypeChange={(columnIndex: number, nextType: ColumnDataType) => {
                if (!dataset) return;
                const defaultFmtMap: Record<ColumnDataType, string | undefined> = {
                  text: '@',
                  number: '0',
                  integer: '#,##0',
                  decimal: '#,##0.00',
                  currency: '$#,##0.00',
                  percent: '0.00%',
                  date: 'yyyy-mm-dd',
                };
                const updatedCols = dataset.columns.map((c) =>
                  c.index === columnIndex
                    ? {
                        ...c,
                        type: nextType,
                        formatLabel: FORMAT_LABELS[nextType],
                        numFmt: defaultFmtMap[nextType],
                      }
                    : c
                );
                setDataset({ ...dataset, columns: updatedCols });
                invalidateOutputs();
                const target = dataset.columns[columnIndex];
                setNotice(
                  `Updated "${target?.header ?? 'Column'}" format to ${FORMAT_LABELS[nextType]}. Re-export Excel to apply.`
                );
              }}
              onClearDataset={() => {
                setDataset(null);
                setRawCsvText(null);
                setSourceFileName('');
                setSourceFileSize(0);
                setError(null);
                setNotice(null);
                invalidateOutputs();
              }}
            />
          )}

          {view === 'excel-preview' && (
            <ExcelPreviewView
              dataset={dataset}
              sheetName={excelOptions.sheetName}
              excelFile={excelFile}
              busy={busyTask === 'excel'}
              onConvertExcel={handleConvertExcel}
              onDownloadExcel={() =>
                excelFile && triggerBlobDownload(excelFile.blob, excelFile.fileName)
              }
              onShareExcel={handleShareExcel}
              onBackToConverter={() => setView('converter')}
            />
          )}

          {view === 'pdf-preview' && (
            <PdfPreviewView
              dataset={dataset}
              pdfOptions={pdfOptions}
              pdfResult={pdfResult}
              busy={busyTask === 'pdf'}
              onConvertPdf={handleConvertPdf}
              onDownloadPdf={() =>
                pdfResult && triggerBlobDownload(pdfResult.blob, pdfResult.fileName)
              }
              onSharePdf={handleSharePdf}
              onBackToConverter={() => setView('converter')}
            />
          )}

          {view === 'flutter-source' && <FlutterSourceView />}
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
}

export default App;
