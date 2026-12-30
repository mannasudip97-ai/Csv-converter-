import type { FlutterProjectFile } from './configFiles';

export const FLUTTER_UI_FILES: FlutterProjectFile[] = [
  {
    path: 'lib/screens/home_dashboard_screen.dart',
    language: 'dart',
    category: 'UI Screens',
    description: 'Modern blue-and-white adaptive dashboard for Android phones and tablets with upload, delimiter override, Excel/PDF conversion, preview, save, and share.',
    content: `import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import '../models/csv_dataset.dart';
import '../services/csv_parser_service.dart';
import '../services/delimiter_detector.dart';
import '../services/excel_export_service.dart';
import '../services/file_saver_service.dart';
import '../services/pdf_export_service.dart';
import 'excel_preview_screen.dart';
import 'pdf_preview_screen.dart';

class HomeDashboardScreen extends StatefulWidget {
  const HomeDashboardScreen({super.key});

  @override
  State<HomeDashboardScreen> createState() => _HomeDashboardScreenState();
}

class _HomeDashboardScreenState extends State<HomeDashboardScreen> {
  CsvDataset? _dataset;
  String? _rawCsvText;
  String _selectedDelimiter = 'auto';
  bool _busy = false;
  String _busyMessage = '';
  String? _error;

  Uint8List? _excelBytes;
  String? _excelFileName;
  Uint8List? _pdfBytes;
  String? _pdfFileName;

  Future<void> _pickCsvFile() async {
    setState(() => _error = null);
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: ['csv', 'txt', 'tsv', 'dat'],
        withData: false,
      );
      if (result == null || result.files.isEmpty) return;

      final picked = result.files.single;
      final path = picked.path;
      if (path == null) {
        setState(() => _error = 'Unable to access the selected file path.');
        return;
      }

      setState(() {
        _busy = true;
        _busyMessage = 'Reading CSV file from device storage…';
        _excelBytes = null;
        _pdfBytes = null;
      });

      final file = File(path);
      final bytes = await file.readAsBytes();
      final rawText = utf8.decode(bytes, allowMalformed: true);
      _rawCsvText = rawText;

      setState(() => _busyMessage = 'Detecting delimiter & parsing records offline…');

      final dataset = await CsvParserService.parseInBackground(
        rawText: rawText,
        fileName: picked.name,
        fileSizeBytes: bytes.length,
        overrideDelimiter: _selectedDelimiter == 'auto' ? null : _selectedDelimiter,
      );

      setState(() {
        _dataset = dataset;
        _busy = false;
      });
    } catch (e) {
      setState(() {
        _busy = false;
        _error = 'Could not read CSV file: \$e';
      });
    }
  }

  Future<void> _reparseWithDelimiter(String value) async {
    setState(() => _selectedDelimiter = value);
    final raw = _rawCsvText;
    final current = _dataset;
    if (raw == null || current == null) return;

    setState(() {
      _busy = true;
      _busyMessage = 'Re-parsing with updated delimiter…';
      _excelBytes = null;
      _pdfBytes = null;
    });

    try {
      final dataset = await CsvParserService.parseInBackground(
        rawText: raw,
        fileName: current.fileName,
        fileSizeBytes: current.fileSizeBytes,
        overrideDelimiter: value == 'auto' ? null : value,
      );
      setState(() {
        _dataset = dataset;
        _busy = false;
      });
    } catch (e) {
      setState(() {
        _busy = false;
        _error = 'Re-parse failed: \$e';
      });
    }
  }

  Future<void> _generateExcel() async {
    final ds = _dataset;
    if (ds == null) return;
    setState(() {
      _busy = true;
      _error = null;
      _busyMessage = 'Building single-sheet Excel workbook (\${ds.rowCount} rows)…';
    });

    try {
      final bytes = await ExcelExportService.buildSingleSheetXlsx(ds, sheetName: 'Data');
      final fileName = '\${CsvDataset.sanitizeBaseName(ds.fileName)}.xlsx';
      setState(() {
        _excelBytes = bytes;
        _excelFileName = fileName;
        _busy = false;
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Excel ready: \$fileName (1 worksheet, \${ds.rowCount} rows)')),
      );
    } catch (e) {
      setState(() {
        _busy = false;
        _error = 'Excel export failed: \$e';
      });
    }
  }

  Future<void> _generatePdf() async {
    final ds = _dataset;
    if (ds == null) return;
    setState(() {
      _busy = true;
      _error = null;
      _busyMessage = 'Generating A4 landscape PDF with repeated headers…';
    });

    try {
      final bytes = await PdfExportService.buildLandscapePdf(ds);
      final fileName = '\${CsvDataset.sanitizeBaseName(ds.fileName)}.pdf';
      setState(() {
        _pdfBytes = bytes;
        _pdfFileName = fileName;
        _busy = false;
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('PDF ready: \$fileName')),
      );
    } catch (e) {
      setState(() {
        _busy = false;
        _error = 'PDF export failed: \$e';
      });
    }
  }

  Future<void> _saveToDownloads(Uint8List bytes, String fileName, String mimeType) async {
    try {
      final location = await FileSaverService.saveToDownloads(
        bytes: bytes,
        fileName: fileName,
        mimeType: mimeType,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Saved to \$location')),
      );
    } catch (e) {
      setState(() => _error = 'Failed to save file: \$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final isTablet = MediaQuery.sizeOf(context).width >= 760;
    final ds = _dataset;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'CSV Converter Pro',
          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 19),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: FilledButton.icon(
              onPressed: _busy ? null : _pickCsvFile,
              icon: const Icon(Icons.folder_open_rounded, size: 18),
              label: const Text('Select CSV'),
            ),
          ),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: Color(0xFFE2E8F0)),
        ),
      ),
      body: Stack(
        children: [
          SingleChildScrollView(
            padding: EdgeInsets.all(isTablet ? 24 : 16),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 1080),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_error != null) ...[
                      Card(
                        color: const Color(0xFFFEF2F2),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                          side: const BorderSide(color: Color(0xFFFECACA)),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Text(_error!, style: const TextStyle(color: Color(0xFFB91C1C))),
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                    if (ds == null)
                      _buildEmptyUploadCard()
                    else ...[
                      _buildDatasetSummary(ds, isTablet),
                      const SizedBox(height: 16),
                      if (isTablet)
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(child: _buildExcelCard(ds)),
                            const SizedBox(width: 16),
                            Expanded(child: _buildPdfCard(ds)),
                          ],
                        )
                      else ...[
                        _buildExcelCard(ds),
                        const SizedBox(height: 16),
                        _buildPdfCard(ds),
                      ],
                    ],
                  ],
                ),
              ),
            ),
          ),
          if (_busy)
            Container(
              color: Colors.white.withOpacity(0.86),
              child: Center(
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const CircularProgressIndicator(color: Color(0xFF1E40AF)),
                        const SizedBox(height: 16),
                        Text(
                          _busyMessage,
                          style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 6),
                        const Text(
                          'Processing 100% offline on your device',
                          style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildEmptyUploadCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 24),
        child: Column(
          children: [
            const Icon(Icons.table_view_rounded, size: 52, color: Color(0xFF1E40AF)),
            const SizedBox(height: 16),
            const Text(
              'Select a CSV file from Android storage',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            const Text(
              'Auto-detects comma, semicolon, tab, caret (^), and pipe delimiters.\\nProcesses 10,000+ rows completely offline with zero server uploads.',
              style: TextStyle(color: Color(0xFF475569), height: 1.5),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            FilledButton.icon(
              onPressed: _pickCsvFile,
              icon: const Icon(Icons.upload_file_rounded),
              label: const Text('Choose CSV File'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDatasetSummary(CsvDataset ds, bool isTablet) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        ds.fileName,
                        style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '\${ds.rowCount} records · \${ds.columnCount} columns · \${ds.delimiterLabel} · \${ds.parseDurationMs} ms',
                        style: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
                      ),
                    ],
                  ),
                ),
                DropdownButton<String>(
                  value: _selectedDelimiter,
                  underline: const SizedBox(),
                  items: const [
                    DropdownMenuItem(value: 'auto', child: Text('Auto-detect')),
                    DropdownMenuItem(value: ',', child: Text('Comma (,)')),
                    DropdownMenuItem(value: ';', child: Text('Semicolon (;)')),
                    DropdownMenuItem(value: '\\t', child: Text('Tab (\\\\t)')),
                    DropdownMenuItem(value: '^', child: Text('Caret (^)')),
                    DropdownMenuItem(value: '|', child: Text('Pipe (|)')),
                  ],
                  onChanged: (v) {
                    if (v != null) _reparseWithDelimiter(v);
                  },
                ),
              ],
            ),
            if (ds.warnings.isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(
                ds.warnings.join(' '),
                style: const TextStyle(color: Color(0xFFB45309), fontSize: 13),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildExcelCard(CsvDataset ds) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Excel Workbook (.xlsx)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            const Text(
              'Single worksheet · Blue styled headers · Auto-fit widths · Filters · Freeze top row · Number & date formats',
              style: TextStyle(color: Color(0xFF64748B), fontSize: 13, height: 1.4),
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _busy ? null : _generateExcel,
              icon: const Icon(Icons.grid_on_rounded, size: 18),
              label: const Text('Convert to Excel'),
            ),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => ExcelPreviewScreen(dataset: ds)),
              ),
              icon: const Icon(Icons.visibility_outlined, size: 18),
              label: const Text('Preview Spreadsheet'),
            ),
            if (_excelBytes != null && _excelFileName != null) ...[
              const SizedBox(height: 12),
              const Divider(height: 1, color: Color(0xFFE2E8F0)),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _saveToDownloads(
                        _excelBytes!,
                        _excelFileName!,
                        FileSaverService.xlsxMime,
                      ),
                      icon: const Icon(Icons.download_rounded, size: 18),
                      label: const Text('Save'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => FileSaverService.shareFile(
                        bytes: _excelBytes!,
                        fileName: _excelFileName!,
                        mimeType: FileSaverService.xlsxMime,
                      ),
                      icon: const Icon(Icons.share_rounded, size: 18),
                      label: const Text('Share'),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildPdfCard(CsvDataset ds) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('PDF Report (.pdf)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            const Text(
              'A4 Landscape · Repeated headers on every page · Page numbers · Multi-page table formatting',
              style: TextStyle(color: Color(0xFF64748B), fontSize: 13, height: 1.4),
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _busy ? null : _generatePdf,
              icon: const Icon(Icons.picture_as_pdf_rounded, size: 18),
              label: const Text('Convert to PDF'),
            ),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => PdfPreviewScreen(dataset: ds, existingPdf: _pdfBytes),
                ),
              ),
              icon: const Icon(Icons.preview_rounded, size: 18),
              label: const Text('Preview PDF Pages'),
            ),
            if (_pdfBytes != null && _pdfFileName != null) ...[
              const SizedBox(height: 12),
              const Divider(height: 1, color: Color(0xFFE2E8F0)),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _saveToDownloads(
                        _pdfBytes!,
                        _pdfFileName!,
                        FileSaverService.pdfMime,
                      ),
                      icon: const Icon(Icons.download_rounded, size: 18),
                      label: const Text('Save'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => FileSaverService.shareFile(
                        bytes: _pdfBytes!,
                        fileName: _pdfFileName!,
                        mimeType: FileSaverService.pdfMime,
                      ),
                      icon: const Icon(Icons.share_rounded, size: 18),
                      label: const Text('Share'),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
`,
  },
  {
    path: 'lib/screens/excel_preview_screen.dart',
    language: 'dart',
    category: 'UI Screens',
    description: 'Paginated Excel-style spreadsheet preview with sticky blue column headers, live search filter, and single-sheet tab.',
    content: `import 'package:flutter/material.dart';
import '../models/csv_dataset.dart';

class ExcelPreviewScreen extends StatefulWidget {
  const ExcelPreviewScreen({super.key, required this.dataset});

  final CsvDataset dataset;

  @override
  State<ExcelPreviewScreen> createState() => _ExcelPreviewScreenState();
}

class _ExcelPreviewScreenState extends State<ExcelPreviewScreen> {
  static const int _pageSize = 100;
  int _page = 0;
  String _query = '';

  List<List<String>> get _filteredRows {
    if (_query.trim().isEmpty) return widget.dataset.rows;
    final q = _query.trim().toLowerCase();
    return widget.dataset.rows
        .where((r) => r.any((cell) => cell.toLowerCase().contains(q)))
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    final rows = _filteredRows;
    final totalPages = (rows.length / _pageSize).ceil().clamp(1, 99999);
    final safePage = _page.clamp(0, totalPages - 1);
    final start = safePage * _pageSize;
    final end = (start + _pageSize).clamp(0, rows.length);
    final pageRows = rows.sublist(start, end);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Excel Preview (1 Sheet)', style: TextStyle(fontWeight: FontWeight.w700)),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: Color(0xFFE2E8F0)),
        ),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              decoration: InputDecoration(
                hintText: 'Filter rows across \${widget.dataset.columnCount} columns…',
                prefixIcon: const Icon(Icons.search_rounded),
                filled: true,
                fillColor: Colors.white,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(10),
                  borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
                ),
                contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              ),
              onChanged: (v) => setState(() {
                _query = v;
                _page = 0;
              }),
            ),
          ),
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: SingleChildScrollView(
                child: DataTable(
                  headingRowColor: WidgetStateProperty.all(const Color(0xFF1E40AF)),
                  headingTextStyle: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                  ),
                  dataRowMinHeight: 34,
                  dataRowMaxHeight: double.infinity,
                  columnSpacing: 18,
                  columns: [
                    const DataColumn(label: Text('#')),
                    ...widget.dataset.headers.map(
                      (h) => DataColumn(label: Text(h, softWrap: true)),
                    ),
                  ],
                  rows: List<DataRow>.generate(pageRows.length, (i) {
                    final row = pageRows[i];
                    final isEven = i.isEven;
                    return DataRow(
                      color: WidgetStateProperty.all(
                        isEven ? Colors.white : const Color(0xFFF8FAFC),
                      ),
                      cells: [
                        DataCell(Text('\${start + i + 1}', style: const TextStyle(color: Color(0xFF64748B)))),
                        ...row.map(
                          (val) => DataCell(
                            ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 220),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(vertical: 6),
                                child: Text(val, softWrap: true),
                              ),
                            ),
                          ),
                        ),
                      ],
                    );
                  }),
                ),
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Sheet: Data · \${rows.length} rows',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF1E40AF)),
                ),
                Row(
                  children: [
                    IconButton(
                      onPressed: safePage > 0 ? () => setState(() => _page = safePage - 1) : null,
                      icon: const Icon(Icons.chevron_left_rounded),
                    ),
                    Text('Page \${safePage + 1} / \$totalPages', style: const TextStyle(fontSize: 12)),
                    IconButton(
                      onPressed: safePage + 1 < totalPages ? () => setState(() => _page = safePage + 1) : null,
                      icon: const Icon(Icons.chevron_right_rounded),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
`,
  },
  {
    path: 'lib/screens/pdf_preview_screen.dart',
    language: 'dart',
    category: 'UI Screens',
    description: 'Native A4 Landscape PDF preview screen powered by the printing package with built-in share & save controls.',
    content: `import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:pdf/pdf.dart';
import 'package:printing/printing.dart';
import '../models/csv_dataset.dart';
import '../services/pdf_export_service.dart';

class PdfPreviewScreen extends StatelessWidget {
  const PdfPreviewScreen({
    super.key,
    required this.dataset,
    this.existingPdf,
  });

  final CsvDataset dataset;
  final Uint8List? existingPdf;

  @override
  Widget build(BuildContext context) {
    final fileName = '\${CsvDataset.sanitizeBaseName(dataset.fileName)}.pdf';

    return Scaffold(
      appBar: AppBar(
        title: const Text('PDF Preview (A4 Landscape)', style: TextStyle(fontWeight: FontWeight.w700)),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: Color(0xFFE2E8F0)),
        ),
      ),
      body: PdfPreview(
        pdfFileName: fileName,
        initialPageFormat: PdfPageFormat.a4.landscape,
        canChangeOrientation: false,
        canChangePageFormat: false,
        canDebug: false,
        build: (format) async {
          if (existingPdf != null) return existingPdf!;
          return PdfExportService.buildLandscapePdf(dataset);
        },
      ),
    );
  }
}
`,
  },
];
