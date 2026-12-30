import type { FlutterProjectFile } from './configFiles';

export const FLUTTER_CORE_FILES: FlutterProjectFile[] = [
  {
    path: 'lib/main.dart',
    language: 'dart',
    category: 'Services & Engine',
    description: 'Material 3 blue-and-white app theme and entry point for Android phones and tablets.',
    content: `import 'package:flutter/material.dart';
import 'screens/home_dashboard_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const CsvConverterProApp());
}

class CsvConverterProApp extends StatelessWidget {
  const CsvConverterProApp({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = ColorScheme.fromSeed(
      seedColor: const Color(0xFF1E40AF),
      primary: const Color(0xFF1E40AF),
      secondary: const Color(0xFF2563EB),
      surface: Colors.white,
      brightness: Brightness.light,
    );

    return MaterialApp(
      title: 'CSV Converter Pro',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: colorScheme,
        scaffoldBackgroundColor: const Color(0xFFF8FAFC),
        appBarTheme: const AppBarTheme(
          backgroundColor: Colors.white,
          foregroundColor: Color(0xFF0F172A),
          elevation: 0,
          scrolledUnderElevation: 0.5,
          centerTitle: false,
        ),
        cardTheme: CardThemeData(
          color: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: const BorderSide(color: Color(0xFFE2E8F0)),
          ),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: const Color(0xFF1E40AF),
            foregroundColor: Colors.white,
            minimumSize: const Size(48, 48),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
          ),
        ),
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
            foregroundColor: const Color(0xFF1E40AF),
            minimumSize: const Size(48, 48),
            side: const BorderSide(color: Color(0xFFCBD5E1)),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
          ),
        ),
      ),
      home: const HomeDashboardScreen(),
    );
  }
}
`,
  },
  {
    path: 'lib/models/csv_dataset.dart',
    language: 'dart',
    category: 'Services & Engine',
    description: 'Typed data models for parsed CSV records, inferred column schemas, data types, and Excel verification reports.',
    content: `enum ColumnDataType { text, number, integer, decimal, currency, percent, date }

class ColumnSchema {
  const ColumnSchema({
    required this.index,
    required this.letter,
    required this.header,
    required this.type,
    required this.width,
  });

  final int index;
  final String letter;
  final String header;
  final ColumnDataType type;
  final double width;
}

class CsvDataset {
  const CsvDataset({
    required this.fileName,
    required this.fileSizeBytes,
    required this.delimiter,
    required this.delimiterLabel,
    required this.autoDetected,
    required this.headers,
    required this.rows,
    required this.columns,
    required this.parseDurationMs,
    this.warnings = const [],
  });

  final String fileName;
  final int fileSizeBytes;
  final String delimiter;
  final String delimiterLabel;
  final bool autoDetected;
  final List<String> headers;
  final List<List<String>> rows;
  final List<ColumnSchema> columns;
  final int parseDurationMs;
  final List<String> warnings;

  int get rowCount => rows.length;
  int get columnCount => headers.length;

  static String columnIndexToLetter(int index) {
    var result = '';
    var n = index;
    while (n >= 0) {
      result = String.fromCharCode((n % 26) + 65) + result;
      n = (n ~/ 26) - 1;
    }
    return result;
  }

  static String sanitizeBaseName(String fileName) {
    return fileName
        .replaceAll(RegExp(r'\\.(csv|txt|tsv|dat)\$', caseSensitive: false), '')
        .replaceAll(RegExp(r'[^\\w\\s-]'), '')
        .trim()
        .replaceAll(RegExp(r'\\s+'), '_');
  }
}

class DelimiterDetectionResult {
  const DelimiterDetectionResult({
    required this.delimiter,
    required this.label,
    required this.confidence,
  });

  final String delimiter;
  final String label;
  final double confidence;
}

class ExcelVerificationSummary {
  const ExcelVerificationSummary({
    required this.sheetCount,
    required this.totalRows,
    required this.dataRows,
    required this.columnCount,
    required this.hasAutoFilter,
    required this.hasFrozenHeader,
    required this.fileSizeBytes,
  });

  final int sheetCount;
  final int totalRows;
  final int dataRows;
  final int columnCount;
  final bool hasAutoFilter;
  final bool hasFrozenHeader;
  final int fileSizeBytes;
}
`,
  },
  {
    path: 'lib/services/delimiter_detector.dart',
    language: 'dart',
    category: 'Services & Engine',
    description: 'Automatic delimiter detector supporting comma (,), semicolon (;), tab (\\t), caret (^), and pipe (|).',
    content: `import '../models/csv_dataset.dart';

class DelimiterDetector {
  static const Map<String, String> labels = {
    ',': 'Comma (,)',
    ';': 'Semicolon (;)',
    '\\t': 'Tab (\\\\t)',
    '^': 'Caret (^)',
    '|': 'Pipe (|)',
  };

  static const List<String> candidates = [',', ';', '\\t', '^', '|'];

  static DelimiterDetectionResult detect(String rawText) {
    final cleaned = rawText.startsWith('\\uFEFF') ? rawText.substring(1) : rawText;
    final lines = _sampleLines(cleaned, maxLines: 120);

    if (lines.isEmpty) {
      return const DelimiterDetectionResult(
        delimiter: ',',
        label: 'Comma (,)',
        confidence: 0,
      );
    }

    String bestDelimiter = ',';
    double bestScore = 0;
    double bestConsistency = 0;
    double secondScore = 0;

    for (final delim in candidates) {
      final counts = lines.map((l) => _countColumns(l, delim)).toList();
      final freq = <int, int>{};
      for (final c in counts) {
        freq[c] = (freq[c] ?? 0) + 1;
      }

      int modalCount = 1;
      int modalFreq = 0;
      freq.forEach((colCount, f) {
        if (f > modalFreq || (f == modalFreq && colCount > modalCount)) {
          modalCount = colCount;
          modalFreq = f;
        }
      });

      final consistency = modalFreq / counts.length;
      double score = 0;
      if (modalCount > 1) {
        final headerBonus = counts.first == modalCount ? 1.25 : 0.7;
        final density = modalCount > 60 ? 60.0 : modalCount.toDouble();
        score = consistency * consistency * density * headerBonus;
        if (consistency == 1.0 && modalCount >= 2) {
          score *= 1.35;
        }
      }

      if (score > bestScore) {
        secondScore = bestScore;
        bestScore = score;
        bestDelimiter = delim;
        bestConsistency = consistency;
      } else if (score > secondScore) {
        secondScore = score;
      }
    }

    final gap = (bestScore + secondScore) > 0 ? bestScore / (bestScore + secondScore) : 1.0;
    final confidence = bestScore > 0
        ? (bestConsistency * 0.65 + gap * 0.35).clamp(0.5, 0.99)
        : 0.0;

    return DelimiterDetectionResult(
      delimiter: bestDelimiter,
      label: labels[bestDelimiter] ?? bestDelimiter,
      confidence: confidence,
    );
  }

  static List<String> _sampleLines(String text, {int maxLines = 120}) {
    final result = <String>[];
    var start = 0;
    var inQuotes = false;

    for (var i = 0; i < text.length && result.length < maxLines; i++) {
      final ch = text[i];
      if (ch == '"') {
        if (inQuotes && i + 1 < text.length && text[i + 1] == '"') {
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (!inQuotes && (ch == '\\n' || ch == '\\r')) {
        final line = text.substring(start, i).trim();
        if (line.isNotEmpty) result.add(line);
        if (ch == '\\r' && i + 1 < text.length && text[i + 1] == '\\n') i++;
        start = i + 1;
      }
    }
    if (result.length < maxLines && start < text.length) {
      final tail = text.substring(start).trim();
      if (tail.isNotEmpty) result.add(tail);
    }
    return result;
  }

  static int _countColumns(String line, String delimiter) {
    var count = 1;
    var inQuotes = false;
    for (var i = 0; i < line.length; i++) {
      final ch = line[i];
      if (ch == '"') {
        if (inQuotes && i + 1 < line.length && line[i + 1] == '"') {
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (!inQuotes && ch == delimiter) {
        count++;
      }
    }
    return count;
  }
}
`,
  },
  {
    path: 'lib/services/csv_parser_service.dart',
    language: 'dart',
    category: 'Services & Engine',
    description: 'Background Isolate RFC-4180 CSV parser preserving leading zeros, text, numbers, dates, and handling 10,000+ rows & 50+ columns.',
    content: `import 'dart:isolate';
import 'package:csv/csv.dart';
import '../models/csv_dataset.dart';
import 'delimiter_detector.dart';

class CsvParserService {
  static final RegExp _isoDate = RegExp(r'^\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}(?:[ T]\\d{1,2}:\\d{2}(?::\\d{2})?)?\$');
  static final RegExp _intPattern = RegExp(r'^-?\\d+\$');
  static final RegExp _percentPattern = RegExp(r'^-?\\d+(?:\\.\\d+)?%\$');
  static final RegExp _placeholder = RegExp(r'^(?:-|–|—|--|n/a|na|null|nil|none|\\.?)\$', caseSensitive: false);
  static final RegExp _currencyPrefix = RegExp(r'^(?:[\$€£₹]|(?:rs\\.?|inr|usd|eur|gbp)\\s*)', caseSensitive: false);
  static final RegExp _currencySuffix = RegExp(r'\\s*(?:rs\\.?|inr|usd|eur|gbp|[\$€£₹])\$', caseSensitive: false);
  static final RegExp _groupedNumber = RegExp(r'^-?(?:\\d+|\\d{1,3}(?:,\\d{3})+|\\d{1,2}(?:,\\d{2})*,\\d{3})(?:\\.\\d+)?\$');
  static final RegExp _scientific = RegExp(r'^-?\\d+(?:\\.\\d+)?[eE][+-]?\\d+\$');
  static final RegExp _invisibleChars = RegExp(r'[\\u00A0\\u200B\\u200C\\u200D\\u200E\\u200F\\uFEFF]');
  static final RegExp _formulaText = RegExp(r'^=\\s*"(.*)"\$');
  static final RegExp _strictCodeHeader = RegExp(r'\\b(phone|tel|telephone|mobile|mob|zip|postal|pin code|pincode|isbn|ean|upc|iban|ifsc|pan|aadhaar|aadhar|gstin|sku|serial)\\b');
  static final RegExp _explicitIdHeader = RegExp(r'\\b(registration id|registrationid|registration no|registration number|registrationno|reg id|regid|reg no|reg number|regno|regn id|regn no|regn number|claim id|claimid|claim no|case id|member id|beneficiary id|policy id|transaction id|invoice id|record id)\\b');
  static final RegExp _explicitAmountHeader = RegExp(r'\\b(amount|amt|paid|claim paid|net paid|approved amount|billed|total|price|cost|fee|charge|balance|salary|payment)\\b');

  static String _normalizeHeader(String header) => header
      .replaceAll(_invisibleChars, ' ')
      .replaceAll(RegExp(r'[._-]+'), ' ')
      .replaceAll(RegExp(r'\\s+'), ' ')
      .trim()
      .toLowerCase();

  static String _cleanNumericText(String raw) {
    var s = raw.replaceAll(_invisibleChars, ' ').trim();
    final fMatch = _formulaText.firstMatch(s);
    if (fMatch != null) s = (fMatch.group(1) ?? '').trim();
    if (s.startsWith("'") && s.length > 1) s = s.substring(1).trim();
    if (s.startsWith('"') && s.endsWith('"') && s.length > 2) s = s.substring(1, s.length - 1).trim();
    return s;
  }

  /// Parses standard (12,345.67), Indian (1,25,000.50), currency-prefixed (Rs. / INR / ₹ / \$),
  /// Excel text wrappers ('12345, ="12345"), scientific notation (1.23E+10),
  /// trailing .0 decimals, and parenthesized negatives ((500.00)).
  static ({double value, bool isInteger, bool hasCurrency})? parseFlexibleNumber(String raw) {
    var s = _cleanNumericText(raw);
    if (s.isEmpty || _placeholder.hasMatch(s)) return null;

    var negative = false;
    if (s.startsWith('(') && s.endsWith(')')) {
      negative = true;
      s = s.substring(1, s.length - 1).trim();
    }

    var hasCurrency = false;
    final prefix = _currencyPrefix.firstMatch(s);
    if (prefix != null) {
      hasCurrency = true;
      s = s.substring(prefix.end).trim();
    }
    final suffix = _currencySuffix.firstMatch(s);
    if (suffix != null) {
      hasCurrency = true;
      s = s.substring(0, suffix.start).trim();
    }

    if (s.endsWith('-') && !s.startsWith('-')) {
      negative = true;
      s = s.substring(0, s.length - 1).trim();
    } else if (s.startsWith('+')) {
      s = s.substring(1).trim();
    } else if (s.startsWith('-')) {
      negative = true;
      s = s.substring(1).trim();
    }

    final innerPrefix = _currencyPrefix.firstMatch(s);
    if (innerPrefix != null) {
      hasCurrency = true;
      s = s.substring(innerPrefix.end).trim();
    }

    if (_scientific.hasMatch(s)) {
      final sci = double.tryParse(s);
      if (sci == null || !sci.isFinite || sci.abs() >= 1e15) return null;
      final out = (negative && sci != 0) ? -sci : sci;
      return (value: out, isInteger: out == out.truncateToDouble(), hasCurrency: hasCurrency);
    }

    if (!_groupedNumber.hasMatch(s)) return null;

    final ungrouped = s.replaceAll(',', '');
    final parts = ungrouped.split('.');
    final intDigits = parts.first.replaceAll(RegExp(r'^0+'), '');
    if (intDigits.length > 15) return null; // Protect Excel IEEE-754 precision

    final numVal = double.tryParse(ungrouped);
    if (numVal == null || !numVal.isFinite) return null;

    final isInt = parts.length == 1 || RegExp(r'^0+\$').hasMatch(parts[1]);
    return (
      value: (negative && numVal != 0) ? -numVal : numVal,
      isInteger: isInt,
      hasCurrency: hasCurrency,
    );
  }

  /// Runs parsing inside a background Isolate so large 10,000+ row CSVs never freeze the UI.
  static Future<CsvDataset> parseInBackground({
    required String rawText,
    required String fileName,
    required int fileSizeBytes,
    String? overrideDelimiter,
    bool hasHeader = true,
  }) {
    return Isolate.run(
      () => parseSync(
        rawText: rawText,
        fileName: fileName,
        fileSizeBytes: fileSizeBytes,
        overrideDelimiter: overrideDelimiter,
        hasHeader: hasHeader,
      ),
    );
  }

  static CsvDataset parseSync({
    required String rawText,
    required String fileName,
    required int fileSizeBytes,
    String? overrideDelimiter,
    bool hasHeader = true,
  }) {
    final watch = Stopwatch()..start();
    final cleaned = rawText.startsWith('\\uFEFF') ? rawText.substring(1) : rawText;

    if (cleaned.trim().isEmpty) {
      throw const FormatException('The selected CSV file is empty.');
    }

    final detected = DelimiterDetector.detect(cleaned);
    final useAuto = overrideDelimiter == null || overrideDelimiter.isEmpty;
    final delimiter = useAuto ? detected.delimiter : overrideDelimiter;

    final normalized = cleaned.replaceAll('\\r\\n', '\\n').replaceAll('\\r', '\\n');
    final converter = CsvToListConverter(
      fieldDelimiter: delimiter,
      eol: '\\n',
      shouldParseNumbers: false, // Preserve leading zeros & original text exactly
      allowInvalid: false,
    );

    final rawRows = converter.convert(normalized);
    final nonEmptyRows = rawRows
        .where((r) => !(r.length == 1 && r.first.toString().isEmpty))
        .map((r) => r.map((cell) => cell?.toString() ?? '').toList())
        .toList();

    if (nonEmptyRows.isEmpty) {
      throw const FormatException('No readable rows were found in the CSV file.');
    }

    var columnCount = 0;
    for (final r in nonEmptyRows) {
      if (r.length > columnCount) columnCount = r.length;
    }

    final warnings = <String>[];
    var paddedCount = 0;
    for (final r in nonEmptyRows) {
      if (r.length < columnCount) {
        paddedCount++;
        while (r.length < columnCount) {
          r.add('');
        }
      }
    }
    if (paddedCount > 0) {
      warnings.add('\$paddedCount row(s) had fewer than \$columnCount columns and were padded with blanks.');
    }

    final headers = hasHeader
        ? List<String>.generate(
            columnCount,
            (i) => nonEmptyRows.first[i].trim().isEmpty ? 'Column \${i + 1}' : nonEmptyRows.first[i].trim(),
          )
        : List<String>.generate(columnCount, (i) => 'Column \${i + 1}');

    final dataRows = hasHeader ? nonEmptyRows.sublist(1) : nonEmptyRows;
    final columns = _inferColumns(headers, dataRows, columnCount);

    watch.stop();

    return CsvDataset(
      fileName: fileName,
      fileSizeBytes: fileSizeBytes,
      delimiter: delimiter,
      delimiterLabel: DelimiterDetector.labels[delimiter] ?? delimiter,
      autoDetected: useAuto,
      headers: headers,
      rows: dataRows,
      columns: columns,
      parseDurationMs: watch.elapsedMilliseconds,
      warnings: warnings,
    );
  }

  static List<ColumnSchema> _inferColumns(
    List<String> headers,
    List<List<String>> rows,
    int columnCount,
  ) {
    final stride = rows.length > 1200 ? rows.length ~/ 800 : 1;
    final result = <ColumnSchema>[];

    for (var col = 0; col < columnCount; col++) {
      final header = headers[col];
      var maxLen = header.length;
      var sampled = 0;
      var intHits = 0;
      var decHits = 0;
      var currHits = 0;
      var pctHits = 0;
      var dateHits = 0;
      var leadingZeroHits = 0;

      for (var r = 0; r < rows.length; r++) {
        final val = rows[r][col];
        if (val.length > maxLen) maxLen = val.length;
        if (val.isEmpty || r % stride != 0 || sampled >= 800) continue;

        final t = _cleanNumericText(val);
        if (t.isEmpty || _placeholder.hasMatch(t)) continue;
        sampled++;

        if (_percentPattern.hasMatch(t)) {
          pctHits++;
        } else if (_isoDate.hasMatch(t)) {
          dateHits++;
        } else {
          final parsed = parseFlexibleNumber(t);
          if (parsed != null) {
            final unsigned = t.startsWith('-') ? t.substring(1) : t;
            if (unsigned.length > 1 && unsigned.startsWith('0') && !unsigned.startsWith('0.') && _intPattern.hasMatch(t)) {
              leadingZeroHits++;
            }
            if (parsed.hasCurrency) {
              currHits++;
            } else if (parsed.isInteger) {
              intHits++;
            } else {
              decHits++;
            }
          }
        }
      }

      final normalizedHeader = _normalizeHeader(header);
      final explicitId = _explicitIdHeader.hasMatch(normalizedHeader);
      final explicitAmount = _explicitAmountHeader.hasMatch(normalizedHeader);
      final numericHits = intHits + decHits + currHits;

      ColumnDataType type = ColumnDataType.text;
      final forceText = _strictCodeHeader.hasMatch(normalizedHeader) ||
          (!explicitId && leadingZeroHits > 0 && numericHits == leadingZeroHits && !explicitAmount);

      if (!forceText && sampled > 0) {
        final threshold = (explicitId || explicitAmount) ? 0.6 : 0.85;
        if (dateHits / sampled >= 0.85) {
          type = ColumnDataType.date;
        } else if (pctHits / sampled >= 0.85) {
          type = ColumnDataType.percent;
        } else if (currHits > 0 && numericHits / sampled >= threshold && currHits >= (intHits + decHits) * 0.5) {
          type = ColumnDataType.currency;
        } else if (explicitId && numericHits / sampled >= threshold) {
          type = decHits > 0 ? ColumnDataType.decimal : ColumnDataType.number;
        } else if (explicitAmount && numericHits / sampled >= threshold) {
          type = currHits > 0 ? ColumnDataType.currency : ColumnDataType.decimal;
        } else if (intHits / sampled >= threshold && decHits == 0) {
          type = RegExp(r'\\b(id|no|number)\\b', caseSensitive: false).hasMatch(header)
              ? ColumnDataType.number
              : ColumnDataType.integer;
        } else if (numericHits / sampled >= threshold) {
          type = ColumnDataType.decimal;
        }
      }

      final width = (maxLen + 3).clamp(10, 44).toDouble();
      result.add(ColumnSchema(
        index: col,
        letter: CsvDataset.columnIndexToLetter(col),
        header: header,
        type: type,
        width: width,
      ));
    }
    return result;
  }
}
`,
  },
  {
    path: 'lib/services/excel_export_service.dart',
    language: 'dart',
    category: 'Services & Engine',
    description: 'High-speed pure-Dart single-worksheet OpenXML (.xlsx) writer with styled blue headers, auto-fit widths, AutoFilter, freeze panes, and number/date formatting.',
    content: `import 'dart:convert';
import 'dart:isolate';
import 'dart:typed_data';
import 'package:archive/archive.dart';
import '../models/csv_dataset.dart';
import 'csv_parser_service.dart';

/// Generates a genuine OpenXML (.xlsx) workbook with:
/// - EXACTLY ONE worksheet (xl/worksheets/sheet1.xml) — never split!
/// - Styled corporate blue header row (#1E40AF, bold white font)
/// - Auto-adjusted column widths
/// - AutoFilter across A1:<lastCol><lastRow>
/// - Frozen top row (ySplit="1", state="frozen")
/// - Real Excel numeric, currency, percent, and serial date formatting
/// - Full preservation of leading-zero text IDs via inline strings
class ExcelExportService {
  static Future<Uint8List> buildSingleSheetXlsx(
    CsvDataset dataset, {
    String sheetName = 'Data',
    bool freezeTopRow = true,
    bool enableAutoFilter = true,
    bool applyFormats = true,
  }) {
    return Isolate.run(
      () => buildSingleSheetXlsxSync(
        dataset,
        sheetName: sheetName,
        freezeTopRow: freezeTopRow,
        enableAutoFilter: enableAutoFilter,
        applyFormats: applyFormats,
      ),
    );
  }

  static Uint8List buildSingleSheetXlsxSync(
    CsvDataset dataset, {
    String sheetName = 'Data',
    bool freezeTopRow = true,
    bool enableAutoFilter = true,
    bool applyFormats = true,
  }) {
    final safeSheet = _sanitizeSheetName(sheetName);
    final archive = Archive();

    void addXml(String path, String xml) {
      final bytes = utf8.encode(xml);
      archive.addFile(ArchiveFile(path, bytes.length, bytes));
    }

    addXml('[Content_Types].xml', _contentTypesXml);
    addXml('_rels/.rels', _rootRelsXml);
    addXml('xl/workbook.xml', _workbookXml(safeSheet));
    addXml('xl/_rels/workbook.xml.rels', _workbookRelsXml);
    addXml('xl/styles.xml', _stylesXml);
    addXml(
      'xl/worksheets/sheet1.xml',
      _buildSheetXml(
        dataset,
        freezeTopRow: freezeTopRow,
        enableAutoFilter: enableAutoFilter,
        applyFormats: applyFormats,
      ),
    );

    final encoded = ZipEncoder().encode(archive);
    if (encoded == null) {
      throw StateError('Failed to encode .xlsx ZIP archive.');
    }
    return Uint8List.fromList(encoded);
  }

  static String _buildSheetXml(
    CsvDataset dataset, {
    required bool freezeTopRow,
    required bool enableAutoFilter,
    required bool applyFormats,
  }) {
    final lastCol = CsvDataset.columnIndexToLetter(dataset.columnCount - 1);
    final lastRow = dataset.rowCount + 1;
    final sb = StringBuffer();

    sb.write('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
    sb.write('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">');
    sb.write('<dimension ref="A1:\$lastCol\$lastRow"/>');

    sb.write('<sheetViews><sheetView workbookViewId="0">');
    if (freezeTopRow) {
      sb.write('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>');
      sb.write('<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>');
    }
    sb.write('</sheetView></sheetViews>');

    // Auto-adjusted column widths
    sb.write('<cols>');
    for (final col in dataset.columns) {
      final idx = col.index + 1;
      sb.write('<col min="\$idx" max="\$idx" width="\${col.width.toStringAsFixed(1)}" customWidth="1"/>');
    }
    sb.write('</cols>');

    sb.write('<sheetData>');

    // Row 1: Styled Header Row (style s="1")
    sb.write('<row r="1" ht="26" customHeight="1">');
    for (var c = 0; c < dataset.columnCount; c++) {
      final ref = '\${dataset.columns[c].letter}1';
      sb.write('<c r="\$ref" s="1" t="inlineStr"><is><t>\${_escapeXml(dataset.headers[c])}</t></is></c>');
    }
    sb.write('</row>');

    // Data Rows (2..N+1)
    for (var r = 0; r < dataset.rowCount; r++) {
      final rowNum = r + 2;
      final row = dataset.rows[r];
      final isStripe = r.isOdd;
      sb.write('<row r="\$rowNum">');
      for (var c = 0; c < dataset.columnCount; c++) {
        final col = dataset.columns[c];
        final ref = '\${col.letter}\$rowNum';
        final raw = row[c];
        _writeTypedCell(sb, ref, raw, col.type, applyFormats, isStripe);
      }
      sb.write('</row>');
    }

    sb.write('</sheetData>');

    if (enableAutoFilter && dataset.columnCount > 0) {
      sb.write('<autoFilter ref="A1:\$lastCol\$lastRow"/>');
    }

    sb.write('<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>');
    sb.write('</worksheet>');
    return sb.toString();
  }

  /// Style indices mapped to xl/styles.xml:
  /// 1 = Header (bold white on #1E40AF)
  /// 2/3 = Text (plain / striped)
  /// 4/5 = Integer #,##0 (plain / striped)
  /// 6/7 = Decimal #,##0.00 (plain / striped)
  /// 8/9 = Currency \$#,##0.00 (plain / striped)
  /// 10/11 = Percent 0.00% (plain / striped)
  /// 12/13 = Date yyyy-mm-dd (plain / striped)
  /// 14/15 = Plain Number 0 (no commas, ideal for numeric IDs like Registration ID)
  static void _writeTypedCell(
    StringBuffer sb,
    String ref,
    String raw,
    ColumnDataType type,
    bool applyFormats,
    bool isStripe,
  ) {
    final sOffset = isStripe ? 1 : 0;
    if (raw.isEmpty) {
      sb.write('<c r="\$ref" s="\${2 + sOffset}"/>');
      return;
    }

    if (applyFormats) {
      final trimmed = raw.replaceAll('\\u00A0', ' ').trim();
      switch (type) {
        case ColumnDataType.number:
          final parsed = CsvParserService.parseFlexibleNumber(trimmed);
          if (parsed != null) {
            final numOut = parsed.isInteger ? parsed.value.toInt().toString() : parsed.value.toString();
            sb.write('<c r="\$ref" s="\${14 + sOffset}"><v>\$numOut</v></c>');
            return;
          }
          break;
        case ColumnDataType.integer:
          final parsed = CsvParserService.parseFlexibleNumber(trimmed);
          if (parsed != null) {
            sb.write('<c r="\$ref" s="\${4 + sOffset}"><v>\${parsed.value.toInt()}</v></c>');
            return;
          }
          break;
        case ColumnDataType.decimal:
          final parsed = CsvParserService.parseFlexibleNumber(trimmed);
          if (parsed != null) {
            sb.write('<c r="\$ref" s="\${6 + sOffset}"><v>\${parsed.value}</v></c>');
            return;
          }
          break;
        case ColumnDataType.currency:
          final parsed = CsvParserService.parseFlexibleNumber(trimmed);
          if (parsed != null) {
            sb.write('<c r="\$ref" s="\${8 + sOffset}"><v>\${parsed.value}</v></c>');
            return;
          }
          break;
        case ColumnDataType.percent:
          if (trimmed.endsWith('%')) {
            final v = double.tryParse(trimmed.substring(0, trimmed.length - 1));
            if (v != null && v.isFinite) {
              sb.write('<c r="\$ref" s="\${10 + sOffset}"><v>\${v / 100.0}</v></c>');
              return;
            }
          }
          break;
        case ColumnDataType.date:
          final serial = _toExcelDateSerial(trimmed);
          if (serial != null) {
            sb.write('<c r="\$ref" s="\${12 + sOffset}"><v>\$serial</v></c>');
            return;
          }
          break;
        case ColumnDataType.text:
          break;
      }
    }

    sb.write('<c r="\$ref" s="\${2 + sOffset}" t="inlineStr"><is><t>\${_escapeXml(raw)}</t></is></c>');
  }

  static int? _toExcelDateSerial(String raw) {
    final normalized = raw.replaceAll('/', '-').split(' ').first.split('T').first;
    final parts = normalized.split('-');
    if (parts.length != 3) return null;
    final y = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1]);
    final d = int.tryParse(parts[2]);
    if (y == null || m == null || d == null) return null;
    final dt = DateTime.utc(y, m, d);
    final excelEpoch = DateTime.utc(1899, 12, 30);
    return dt.difference(excelEpoch).inDays;
  }

  static String _escapeXml(String input) {
    return input
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&apos;')
        .replaceAll(RegExp(r'[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]'), '');
  }

  static String _sanitizeSheetName(String name) {
    final cleaned = name.replaceAll(RegExp(r'[\\\\/?*\\[\\]:]'), ' ').trim();
    if (cleaned.isEmpty) return 'Data';
    return cleaned.length > 31 ? cleaned.substring(0, 31) : cleaned;
  }

  static const String _contentTypesXml = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>''';

  static const String _rootRelsXml = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>''';

  static String _workbookXml(String sheetName) => '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="\${_escapeXml(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
  <definedNames>
    <definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'\${_escapeXml(sheetName)}'!\$A\$1</definedName>
  </definedNames>
</workbook>''';

  static const String _workbookRelsXml = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>''';

  static const String _stylesXml = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="5">
    <numFmt numFmtId="164" formatCode="#,##0"/>
    <numFmt numFmtId="165" formatCode="#,##0.00"/>
    <numFmt numFmtId="166" formatCode="\$#,##0.00"/>
    <numFmt numFmtId="167" formatCode="0.00%"/>
    <numFmt numFmtId="168" formatCode="yyyy-mm-dd"/>
  </numFmts>
  <fonts count="3">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E40AF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FF2563EB"/></left>
      <right style="thin"><color rgb="FF2563EB"/></right>
      <top style="thin"><color rgb="FF1E3A8A"/></top>
      <bottom style="medium"><color rgb="FF1E3A8A"/></bottom>
    </border>
    <border>
      <right style="hair"><color rgb="FFE2E8F0"/></right>
      <bottom style="hair"><color rgb="FFE2E8F0"/></bottom>
    </border>
  </borders>
  <cellXfs count="16">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="49" fontId="0" fillId="0" borderId="2" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="49" fontId="0" fillId="3" borderId="2" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="2" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="2" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="2" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="165" fontId="0" fillId="3" borderId="2" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="2" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="166" fontId="0" fillId="3" borderId="2" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="167" fontId="0" fillId="0" borderId="2" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="167" fontId="0" fillId="3" borderId="2" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="168" fontId="0" fillId="0" borderId="2" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="168" fontId="0" fillId="3" borderId="2" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="1" fontId="0" fillId="0" borderId="2" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="1" fontId="0" fillId="3" borderId="2" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
  </cellXfs>
</styleSheet>''';
}
`,
  },
  {
    path: 'lib/services/pdf_export_service.dart',
    language: 'dart',
    category: 'Services & Engine',
    description: 'A4 Landscape multi-page PDF generator repeating column headers on every page and numbering every page.',
    content: `import 'dart:typed_data';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import '../models/csv_dataset.dart';

class PdfExportService {
  static Future<Uint8List> buildLandscapePdf(
    CsvDataset dataset, {
    String? title,
    int? maxRows,
  }) async {
    final doc = pw.Document();
    final rowsToExport = maxRows != null && maxRows < dataset.rowCount
        ? dataset.rows.take(maxRows).toList()
        : dataset.rows;

    final colCount = dataset.columnCount;
    final fontSize = colCount >= 35
        ? 4.0
        : colCount >= 22
            ? 4.8
            : colCount >= 14
                ? 6.0
                : 7.2;

    doc.addPage(
      pw.MultiPage(
        pageFormat: PdfPageFormat.a4.landscape,
        margin: const pw.EdgeInsets.fromLTRB(20, 32, 20, 26),
        maxPages: 1500,
        header: (context) => pw.Container(
          margin: const pw.EdgeInsets.only(bottom: 8),
          padding: const pw.EdgeInsets.only(bottom: 6),
          decoration: const pw.BoxDecoration(
            border: pw.Border(
              bottom: pw.BorderSide(color: PdfColor.fromInt(0xFFE2E8F0), width: 0.7),
            ),
          ),
          child: pw.Row(
            mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
            children: [
              pw.Text(
                title ?? dataset.fileName,
                style: pw.TextStyle(
                  fontSize: 9,
                  fontWeight: pw.FontWeight.bold,
                  color: const PdfColor.fromInt(0xFF0F172A),
                ),
              ),
              pw.Text(
                '\${rowsToExport.length} records · \$colCount columns · \${dataset.delimiterLabel}',
                style: const pw.TextStyle(
                  fontSize: 7.5,
                  color: PdfColor.fromInt(0xFF64748B),
                ),
              ),
            ],
          ),
        ),
        footer: (context) => pw.Container(
          margin: const pw.EdgeInsets.only(top: 8),
          padding: const pw.EdgeInsets.only(top: 5),
          decoration: const pw.BoxDecoration(
            border: pw.Border(
              top: pw.BorderSide(color: PdfColor.fromInt(0xFFE2E8F0), width: 0.6),
            ),
          ),
          child: pw.Row(
            mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
            children: [
              pw.Text(
                'CSV Converter Pro · A4 Landscape',
                style: const pw.TextStyle(
                  fontSize: 7.5,
                  color: PdfColor.fromInt(0xFF64748B),
                ),
              ),
              pw.Text(
                'Page \${context.pageNumber} of \${context.pagesCount}',
                style: pw.TextStyle(
                  fontSize: 7.5,
                  fontWeight: pw.FontWeight.bold,
                  color: const PdfColor.fromInt(0xFF1E40AF),
                ),
              ),
            ],
          ),
        ),
        build: (context) => [
          pw.TableHelper.fromTextArray(
            headers: dataset.headers,
            data: rowsToExport,
            headerStyle: pw.TextStyle(
              fontSize: fontSize + 0.3,
              fontWeight: pw.FontWeight.bold,
              color: PdfColors.white,
            ),
            headerDecoration: const pw.BoxDecoration(
              color: PdfColor.fromInt(0xFF1E40AF),
            ),
            cellStyle: pw.TextStyle(
              fontSize: fontSize,
              color: const PdfColor.fromInt(0xFF0F172A),
            ),
            oddRowDecoration: const pw.BoxDecoration(
              color: PdfColor.fromInt(0xFFF8FAFC),
            ),
            border: pw.TableBorder.all(
              color: const PdfColor.fromInt(0xFFE2E8F0),
              width: 0.4,
            ),
            cellPadding: pw.EdgeInsets.symmetric(
              horizontal: colCount >= 22 ? 2 : 3.5,
              vertical: colCount >= 22 ? 2 : 3,
            ),
            headerCount: 1, // Repeats column headers on EVERY page automatically
          ),
        ],
      ),
    );

    return doc.save();
  }
}
`,
  },
  {
    path: 'lib/services/file_saver_service.dart',
    language: 'dart',
    category: 'Services & Engine',
    description: 'Saves exported files to Android Downloads via MediaStore MethodChannel and shares via Android Share Sheet.',
    content: `import 'dart:io';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:share_plus/share_plus.dart';

class FileSaverService {
  static const MethodChannel _channel = MethodChannel('com.csvconverterpro.app/downloads');

  static const String xlsxMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  static const String pdfMime = 'application/pdf';

  /// Saves converted bytes into Android Downloads/CSVConverterPro/.
  static Future<String> saveToDownloads({
    required Uint8List bytes,
    required String fileName,
    required String mimeType,
  }) async {
    if (Platform.isAndroid) {
      // Android 9 and below need legacy WRITE_EXTERNAL_STORAGE runtime grant
      final storageStatus = await Permission.storage.status;
      if (storageStatus.isDenied) {
        await Permission.storage.request();
      }
      final result = await _channel.invokeMethod<String>('saveToDownloads', {
        'fileName': fileName,
        'mimeType': mimeType,
        'bytes': bytes,
      });
      return result ?? 'Downloads/CSVConverterPro/\$fileName';
    }

    final dir = await getApplicationDocumentsDirectory();
    final outFile = File('\${dir.path}/\$fileName');
    await outFile.writeAsBytes(bytes, flush: true);
    return outFile.path;
  }

  /// Shares exported .xlsx or .pdf file using the native Android share sheet.
  static Future<void> shareFile({
    required Uint8List bytes,
    required String fileName,
    required String mimeType,
  }) async {
    final tempDir = await getTemporaryDirectory();
    final file = File('\${tempDir.path}/\$fileName');
    await file.writeAsBytes(bytes, flush: true);

    await Share.shareXFiles(
      [XFile(file.path, mimeType: mimeType, name: fileName)],
      subject: fileName,
      text: 'Converted offline with CSV Converter Pro',
    );
  }
}
`,
  },
];
