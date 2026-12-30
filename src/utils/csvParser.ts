import {
  columnIndexToLetter,
  type ColumnDataType,
  type ColumnSchema,
  type ConversionProgress,
  type CsvDataset,
  type SupportedDelimiter,
} from '../types/csv';
import { DELIMITER_META, detectDelimiter } from './delimiterDetector';

const ISO_DATE_REGEX = /^\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?$/;
const DMY_DATE_REGEX = /^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/;
const INT_REGEX = /^-?\d+$/;
const PERCENT_REGEX = /^-?\d+(?:\.\d+)?%$/;
const PLACEHOLDER_REGEX = /^(?:-|–|—|--|n\/a|na|null|nil|none|\.?)$/i;
const CURRENCY_PREFIX_REGEX = /^(?:[$€£₹]|(?:rs\.?|inr|usd|eur|gbp)\s*)/i;
const CURRENCY_SUFFIX_REGEX = /\s*(?:rs\.?|inr|usd|eur|gbp|[$€£₹])$/i;
const NUMERIC_GROUPED_REGEX = /^-?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d+)?$/;

export const FORMAT_LABELS: Record<ColumnDataType, string> = {
  text: 'Text (@)',
  number: 'Number (0)',
  integer: 'Integer (#,##0)',
  decimal: 'Number (#,##0.00)',
  currency: 'Currency ($#,##0.00)',
  percent: 'Percent (0.00%)',
  date: 'Date (yyyy-mm-dd)',
};

export interface ParsedFlexibleNumber {
  value: number;
  isInteger: boolean;
  hasCurrency: boolean;
  currencySymbol: string | null;
  digitCount: number;
}

const INVISIBLE_CHARS_REGEX = /[\u00a0\u200b\u200c\u200d\u200e\u200f\ufeff]/g;
const EXCEL_FORMULA_TEXT_REGEX = /^=\s*"(.*)"$/;
const SCIENTIFIC_REGEX = /^-?\d+(?:\.\d+)?[eE][+-]?\d+$/;

function cleanNumericText(raw: string): string {
  let s = raw.replace(INVISIBLE_CHARS_REGEX, ' ').trim();
  // Unwrap Excel text formula format: ="00123456"
  const formulaMatch = s.match(EXCEL_FORMULA_TEXT_REGEX);
  if (formulaMatch) {
    s = formulaMatch[1].trim();
  }
  // Strip leading apostrophe used to force text in Excel: '00123456
  if (s.startsWith("'") && s.length > 1) {
    s = s.slice(1).trim();
  }
  // Strip accidental surrounding double quotes
  if (s.startsWith('"') && s.endsWith('"') && s.length > 2) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/**
 * Parses real-world numeric strings into IEEE-754 numbers, handling:
 * - Standard commas (12,345.67) and Indian lakh/crore grouping (1,25,000.50)
 * - Currency prefixes/suffixes ($, €, £, ₹, Rs., Rs, INR, USD, EUR, GBP)
 * - Excel text wrappers ('12345, ="12345"), invisible spaces, zero-width chars
 * - Scientific notation (1.2345E+10) and trailing decimal zeros (12345.0)
 * - Accounting negatives in parentheses ((1,250.00)) or trailing minus (1250-)
 * - Preserves safety by rejecting integers longer than 15 significant digits.
 */
export function parseFlexibleNumber(raw: string): ParsedFlexibleNumber | null {
  let s = cleanNumericText(raw);
  if (s.length === 0 || PLACEHOLDER_REGEX.test(s)) return null;

  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1).trim();
  }

  let hasCurrency = false;
  let currencySymbol: string | null = null;

  const prefixMatch = s.match(CURRENCY_PREFIX_REGEX);
  if (prefixMatch) {
    hasCurrency = true;
    const tok = prefixMatch[0].trim();
    if (/^[$€£₹]$/.test(tok)) currencySymbol = tok;
    else if (/^rs\.?|^inr$/i.test(tok)) currencySymbol = '₹';
    else if (/^usd$/i.test(tok)) currencySymbol = '$';
    else if (/^eur$/i.test(tok)) currencySymbol = '€';
    else if (/^gbp$/i.test(tok)) currencySymbol = '£';
    s = s.slice(prefixMatch[0].length).trim();
  }

  const suffixMatch = s.match(CURRENCY_SUFFIX_REGEX);
  if (suffixMatch) {
    hasCurrency = true;
    const tok = suffixMatch[0].trim();
    if (!currencySymbol) {
      if (/^[$€£₹]$/.test(tok)) currencySymbol = tok;
      else if (/^rs\.?|^inr$/i.test(tok)) currencySymbol = '₹';
      else if (/^usd$/i.test(tok)) currencySymbol = '$';
      else if (/^eur$/i.test(tok)) currencySymbol = '€';
      else if (/^gbp$/i.test(tok)) currencySymbol = '£';
    }
    s = s.slice(0, s.length - suffixMatch[0].length).trim();
  }

  if (s.endsWith('-') && !s.startsWith('-')) {
    negative = true;
    s = s.slice(0, -1).trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  } else if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1).trim();
  }

  // Handle currency symbol right after leading sign, e.g. "-₹1,200.00" or "-$50"
  const innerPrefix = s.match(CURRENCY_PREFIX_REGEX);
  if (innerPrefix) {
    hasCurrency = true;
    const tok = innerPrefix[0].trim();
    if (!currencySymbol) {
      if (/^[$€£₹]$/.test(tok)) currencySymbol = tok;
      else if (/^rs\.?|^inr$/i.test(tok)) currencySymbol = '₹';
    }
    s = s.slice(innerPrefix[0].length).trim();
  }

  // Handle scientific notation exported by Excel (e.g. 1.23456E+10)
  if (SCIENTIFIC_REGEX.test(s)) {
    const sciVal = Number(s);
    if (!Number.isFinite(sciVal) || Math.abs(sciVal) >= 1e15) return null;
    const finalSci = negative && sciVal !== 0 ? -sciVal : sciVal;
    const intCheck = Math.floor(Math.abs(finalSci)) === Math.abs(finalSci);
    return {
      value: finalSci,
      isInteger: intCheck,
      hasCurrency,
      currencySymbol,
      digitCount: Math.max(1, String(Math.floor(Math.abs(finalSci))).length),
    };
  }

  if (!NUMERIC_GROUPED_REGEX.test(s)) return null;

  const ungrouped = s.replace(/,/g, '');
  const [intPart, decPart] = ungrouped.split('.');
  const digitCount = intPart.replace(/^0+/, '').length || 1;
  // Excel numeric precision limit is 15 significant digits
  if (digitCount > 15) return null;

  const num = Number(ungrouped);
  if (!Number.isFinite(num)) return null;

  const finalVal = negative && num !== 0 ? -num : num;
  const effectivelyInteger =
    decPart === undefined || /^0+$/.test(decPart);

  return {
    value: finalVal,
    isInteger: effectivelyInteger,
    hasCurrency,
    currencySymbol,
    digitCount,
  };
}

export function isPlaceholderNumericValue(raw: string): boolean {
  return PLACEHOLDER_REGEX.test(cleanNumericText(raw));
}

export function hasSignificantLeadingZero(value: string): boolean {
  const unsigned = value.startsWith('-') ? value.slice(1) : value;
  return unsigned.length > 1 && unsigned.startsWith('0') && !unsigned.startsWith('0.');
}

function normalizeHeaderForMatch(header: string): string {
  return header
    .replace(INVISIBLE_CHARS_REGEX, ' ')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function isLikelyPhoneOrCode(header: string): boolean {
  const h = normalizeHeaderForMatch(header);
  return /\b(phone|tel|telephone|mobile|mob|zip|postal|pin code|pincode|isbn|ean|upc|iban|ifsc|pan|aadhaar|aadhar|gstin|sku|serial)\b/.test(
    h
  );
}

export function isExplicitNumberIdHeader(header: string): boolean {
  const h = normalizeHeaderForMatch(header);
  return /\b(registration id|registrationid|registration no|registration number|registrationno|reg id|regid|reg no|reg number|regno|regn id|regn no|regn number|claim id|claimid|claim no|case id|member id|beneficiary id|policy id|transaction id|invoice id|record id)\b/.test(
    h
  );
}

export function isExplicitAmountHeader(header: string): boolean {
  const h = normalizeHeaderForMatch(header);
  return /\b(amount|amt|paid|claim paid|net paid|approved amount|billed|total|price|cost|fee|charge|balance|salary|payment)\b/.test(
    h
  );
}

export function parseDateValue(raw: string): Date | null {
  const trimmed = raw.trim();
  if (ISO_DATE_REGEX.test(trimmed)) {
    const normalized = trimmed.replace(/\//g, '-').replace(' ', 'T');
    const [datePart] = normalized.split('T');
    const parts = datePart.split('-').map(Number);
    if (parts.length === 3) {
      const [y, m, d] = parts;
      if (y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        const dt = new Date(Date.UTC(y, m - 1, d));
        if (
          dt.getUTCFullYear() === y &&
          dt.getUTCMonth() === m - 1 &&
          dt.getUTCDate() === d
        ) {
          return dt;
        }
      }
    }
  }
  if (DMY_DATE_REGEX.test(trimmed)) {
    const sep = trimmed.includes('/') ? '/' : '-';
    const [p1, p2, y] = trimmed.split(sep).map(Number);
    if (y >= 1900 && y <= 2200) {
      const day = p1 > 12 ? p1 : p2 > 12 ? p2 : p1;
      const month = p1 > 12 ? p2 : p2 > 12 ? p1 : p2;
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const dt = new Date(Date.UTC(y, month - 1, day));
        if (
          dt.getUTCFullYear() === y &&
          dt.getUTCMonth() === month - 1 &&
          dt.getUTCDate() === day
        ) {
          return dt;
        }
      }
    }
  }
  return null;
}

export function inferColumnSchemas(
  headers: string[],
  rows: string[][],
  columnCount: number
): ColumnSchema[] {
  const sampleStride = rows.length > 1200 ? Math.floor(rows.length / 800) : 1;
  const schemas: ColumnSchema[] = [];

  for (let col = 0; col < columnCount; col++) {
    const header = headers[col] ?? `Column ${col + 1}`;
    let nonEmptyCount = 0;
    let emptyCount = 0;
    let maxLen = header.length;
    let sampleValue = '';

    let sampled = 0;
    let intHits = 0;
    let decHits = 0;
    let currHits = 0;
    let pctHits = 0;
    let dateHits = 0;
    let leadingZeroHits = 0;
    let detectedCurrencySymbol: string | null = null;

    for (let r = 0; r < rows.length; r++) {
      const val = rows[r]?.[col] ?? '';
      if (val.length === 0) {
        emptyCount++;
        continue;
      }
      nonEmptyCount++;
      if (!sampleValue) sampleValue = val;
      if (val.length > maxLen) maxLen = val.length;

      if (r % sampleStride === 0 && sampled < 800) {
        const trimmed = cleanNumericText(val);
        if (trimmed.length === 0 || isPlaceholderNumericValue(trimmed)) {
          continue;
        }
        sampled++;

        if (PERCENT_REGEX.test(trimmed)) {
          pctHits++;
        } else if (parseDateValue(trimmed) !== null) {
          dateHits++;
        } else {
          const parsedNum = parseFlexibleNumber(trimmed);
          if (parsedNum !== null) {
            if (hasSignificantLeadingZero(trimmed) && INT_REGEX.test(trimmed)) {
              leadingZeroHits++;
            }
            if (parsedNum.hasCurrency) {
              currHits++;
              if (!detectedCurrencySymbol && parsedNum.currencySymbol) {
                detectedCurrencySymbol = parsedNum.currencySymbol;
              }
            } else if (parsedNum.isInteger) {
              intHits++;
            } else {
              decHits++;
            }
          }
        }
      }
    }

    const explicitId = isExplicitNumberIdHeader(header);
    const explicitAmount = isExplicitAmountHeader(header);
    const totalNumericHits = intHits + decHits + currHits;

    let type: ColumnDataType = 'text';
    let numFmt: string | undefined;

    // Phone/ZIP/ISBN/IFSC/PAN stay text. Leading-zero numeric columns stay text
    // UNLESS the column is explicitly an ID like Registration ID (user requested Number).
    const forceText =
      isLikelyPhoneOrCode(header) ||
      (!explicitId && leadingZeroHits > 0 && totalNumericHits === leadingZeroHits && !explicitAmount);

    if (!forceText && sampled > 0) {
      const ratio = (hits: number) => hits / sampled;
      const numericThreshold = explicitId || explicitAmount ? 0.6 : 0.85;

      if (ratio(dateHits) >= 0.85) {
        type = 'date';
      } else if (ratio(pctHits) >= 0.85) {
        type = 'percent';
      } else if (currHits > 0 && ratio(totalNumericHits) >= numericThreshold && currHits >= (intHits + decHits) * 0.5) {
        type = 'currency';
        if (detectedCurrencySymbol === '₹') numFmt = '"₹"#,##0.00';
        else if (detectedCurrencySymbol === '€') numFmt = '"€"#,##0.00';
        else if (detectedCurrencySymbol === '£') numFmt = '"£"#,##0.00';
        else numFmt = '$#,##0.00';
      } else if (explicitId && ratio(totalNumericHits) >= numericThreshold) {
        // Plain number without thousands commas (0) so Registration ID displays cleanly
        type = decHits > 0 ? 'decimal' : 'number';
        numFmt = decHits > 0 ? '0.00' : '0';
      } else if (explicitAmount && ratio(totalNumericHits) >= numericThreshold) {
        // Claim Paid Amount / monetary columns -> clean numeric 2-decimal format (or currency if symbol seen)
        if (currHits > 0 && detectedCurrencySymbol) {
          type = 'currency';
          numFmt = detectedCurrencySymbol === '$' ? '$#,##0.00' : `"${detectedCurrencySymbol}"#,##0.00`;
        } else {
          type = decHits > 0 ? 'decimal' : 'decimal';
          numFmt = '#,##0.00';
        }
      } else if (ratio(intHits) >= numericThreshold && decHits === 0) {
        // Columns named "*id" or "*no" default to plain number without commas
        if (/\b(id|no|number)\b/i.test(header)) {
          type = 'number';
          numFmt = '0';
        } else {
          type = 'integer';
        }
      } else if (ratio(totalNumericHits) >= numericThreshold) {
        type = 'decimal';
      }
    }

    const paddedWidth = Math.min(Math.max(maxLen + 3, 10), 46);

    schemas.push({
      index: col,
      letter: columnIndexToLetter(col),
      header,
      type,
      maxWidth: paddedWidth,
      nonEmptyCount,
      emptyCount,
      sampleValue,
      formatLabel: FORMAT_LABELS[type],
      numFmt,
    });
  }

  return schemas;
}

function yieldToUI(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export interface ParseCsvOptions {
  fileName: string;
  fileSizeBytes: number;
  delimiter?: SupportedDelimiter | 'auto';
  hasHeader?: boolean;
  onProgress?: (progress: ConversionProgress) => void;
}

/**
 * Synchronous fast RFC-4180 CSV parser usable in Node scripts, tests, or Web workers.
 */
export function parseCsvSync(
  rawText: string,
  options: {
    fileName: string;
    fileSizeBytes?: number;
    delimiter?: SupportedDelimiter | 'auto';
    hasHeader?: boolean;
  }
): CsvDataset {
  const start = performance.now();
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;

  if (text.trim().length === 0) {
    throw new Error('The selected CSV file is empty.');
  }

  const autoResult = detectDelimiter(text);
  const useAuto = !options.delimiter || options.delimiter === 'auto';
  const delimiter: SupportedDelimiter =
    options.delimiter && options.delimiter !== 'auto'
      ? options.delimiter
      : autoResult.detected;
  const hasHeader = options.hasHeader ?? true;

  const allRows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < len && text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') {
        allRows.push(row);
      }
      row = [];
      if (i + 1 < len && text[i + 1] === '\n') {
        i++;
      }
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') {
        allRows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  // Trailing record without newline
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== '') {
      allRows.push(row);
    }
  }

  if (allRows.length === 0) {
    throw new Error('No readable rows were found in the CSV file.');
  }

  const warnings: string[] = [];
  if (inQuotes) {
    warnings.push('An unclosed quoted field was detected at the end of the file.');
  }

  let columnCount = 0;
  for (let r = 0; r < allRows.length; r++) {
    if (allRows[r].length > columnCount) {
      columnCount = allRows[r].length;
    }
  }

  let unevenRows = 0;
  for (let r = 0; r < allRows.length; r++) {
    if (allRows[r].length < columnCount) {
      unevenRows++;
      while (allRows[r].length < columnCount) {
        allRows[r].push('');
      }
    }
  }
  if (unevenRows > 0) {
    warnings.push(
      `${unevenRows.toLocaleString()} row${unevenRows === 1 ? '' : 's'} had fewer than ${columnCount} columns and were padded with blank cells.`
    );
  }

  const headers = hasHeader
    ? allRows[0].map((h, i) => (h.trim().length > 0 ? h.trim() : `Column ${i + 1}`))
    : Array.from({ length: columnCount }, (_, i) => `Column ${i + 1}`);
  const dataRows = hasHeader ? allRows.slice(1) : allRows;

  const columns = inferColumnSchemas(headers, dataRows, columnCount);

  return {
    fileName: options.fileName,
    fileSizeBytes: options.fileSizeBytes ?? rawText.length,
    delimiter,
    delimiterLabel: DELIMITER_META[delimiter].label,
    delimiterAutoDetected: useAuto,
    delimiterConfidence: useAuto ? autoResult.confidence : 1,
    hasHeader,
    headers,
    rows: dataRows,
    rowCount: dataRows.length,
    columnCount,
    columns,
    parseDurationMs: Math.round(performance.now() - start),
    warnings,
    sourceTextLength: rawText.length,
    loadedAt: new Date().toISOString(),
  };
}

/**
 * Chunked async RFC-4180 CSV parser designed for 10,000+ rows and 50+ columns
 * while keeping the browser UI responsive with live progress callbacks.
 */
export async function parseCsvAsync(
  rawText: string,
  options: ParseCsvOptions
): Promise<CsvDataset> {
  const { onProgress } = options;
  const start = performance.now();

  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  if (text.trim().length === 0) {
    throw new Error('The selected CSV file is empty. Please choose a valid CSV file.');
  }

  onProgress?.({ stage: 'Detecting delimiter', percent: 8, detail: 'Analyzing file structure' });
  await yieldToUI();

  const autoResult = detectDelimiter(text);
  const useAuto = !options.delimiter || options.delimiter === 'auto';
  const delimiter: SupportedDelimiter =
    options.delimiter && options.delimiter !== 'auto'
      ? options.delimiter
      : autoResult.detected;
  const hasHeader = options.hasHeader ?? true;

  onProgress?.({
    stage: 'Parsing records',
    percent: 16,
    detail: `Using ${DELIMITER_META[delimiter].label}`,
  });
  await yieldToUI();

  const allRows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const len = text.length;
  const chunkStep = Math.max(250_000, Math.floor(len / 12));
  let nextYieldAt = chunkStep;

  for (let i = 0; i < len; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < len && text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') {
        allRows.push(row);
      }
      row = [];
      if (i + 1 < len && text[i + 1] === '\n') {
        i++;
      }
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') {
        allRows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }

    if (i >= nextYieldAt) {
      nextYieldAt += chunkStep;
      const pct = Math.min(78, 16 + Math.round((i / len) * 62));
      onProgress?.({
        stage: 'Parsing records',
        percent: pct,
        detail: `${allRows.length.toLocaleString()} rows read`,
      });
      await yieldToUI();
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== '') {
      allRows.push(row);
    }
  }

  if (allRows.length === 0) {
    throw new Error('No readable rows were found in this file.');
  }

  const warnings: string[] = [];
  if (inQuotes) {
    warnings.push('An unclosed quoted field was detected at the end of the file.');
  }

  onProgress?.({
    stage: 'Validating columns',
    percent: 84,
    detail: `Normalizing ${allRows.length.toLocaleString()} rows`,
  });
  await yieldToUI();

  let columnCount = 0;
  for (let r = 0; r < allRows.length; r++) {
    if (allRows[r].length > columnCount) {
      columnCount = allRows[r].length;
    }
  }

  let unevenRows = 0;
  for (let r = 0; r < allRows.length; r++) {
    if (allRows[r].length < columnCount) {
      unevenRows++;
      while (allRows[r].length < columnCount) {
        allRows[r].push('');
      }
    }
  }
  if (unevenRows > 0) {
    warnings.push(
      `${unevenRows.toLocaleString()} row${unevenRows === 1 ? '' : 's'} had fewer than ${columnCount} columns and were padded with blank cells.`
    );
  }

  const headers = hasHeader
    ? allRows[0].map((h, i) => (h.trim().length > 0 ? h.trim() : `Column ${i + 1}`))
    : Array.from({ length: columnCount }, (_, i) => `Column ${i + 1}`);
  const dataRows = hasHeader ? allRows.slice(1) : allRows;

  onProgress?.({
    stage: 'Inferring data types',
    percent: 93,
    detail: `Profiling ${columnCount} columns`,
  });
  await yieldToUI();

  const columns = inferColumnSchemas(headers, dataRows, columnCount);

  onProgress?.({ stage: 'Ready', percent: 100 });

  return {
    fileName: options.fileName,
    fileSizeBytes: options.fileSizeBytes,
    delimiter,
    delimiterLabel: DELIMITER_META[delimiter].label,
    delimiterAutoDetected: useAuto,
    delimiterConfidence: useAuto ? autoResult.confidence : 1,
    hasHeader,
    headers,
    rows: dataRows,
    rowCount: dataRows.length,
    columnCount,
    columns,
    parseDurationMs: Math.round(performance.now() - start),
    warnings,
    sourceTextLength: rawText.length,
    loadedAt: new Date().toISOString(),
  };
}
