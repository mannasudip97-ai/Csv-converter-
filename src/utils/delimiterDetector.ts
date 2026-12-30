import {
  type DelimiterCandidate,
  type DelimiterDetectionResult,
  type SupportedDelimiter,
} from '../types/csv';

export const DELIMITER_META: Record<
  SupportedDelimiter,
  { label: string; symbol: string; name: string }
> = {
  ',': { label: 'Comma (,)', symbol: ',', name: 'Comma' },
  ';': { label: 'Semicolon (;)', symbol: ';', name: 'Semicolon' },
  '\t': { label: 'Tab (\\t)', symbol: 'TAB', name: 'Tab' },
  '^': { label: 'Caret (^)', symbol: '^', name: 'Caret' },
  '|': { label: 'Pipe (|)', symbol: '|', name: 'Pipe' },
};

const CANDIDATE_LIST: SupportedDelimiter[] = [',', ';', '\t', '^', '|'];

function countColumnsInLine(line: string, delimiter: string): number {
  let count = 1;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch === delimiter) {
      count++;
    }
  }
  return count;
}

function splitSampleLines(text: string, maxLines = 120): string[] {
  const cleaned = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const lines: string[] = [];
  let start = 0;
  let inQuotes = false;

  for (let i = 0; i < cleaned.length && lines.length < maxLines; i++) {
    const ch = cleaned[i];
    if (ch === '"') {
      if (inQuotes && cleaned[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && (ch === '\n' || ch === '\r')) {
      const line = cleaned.slice(start, i).trim();
      if (line.length > 0) {
        lines.push(line);
      }
      if (ch === '\r' && cleaned[i + 1] === '\n') {
        i++;
      }
      start = i + 1;
    }
  }

  if (lines.length < maxLines && start < cleaned.length) {
    const tail = cleaned.slice(start).trim();
    if (tail.length > 0) {
      lines.push(tail);
    }
  }

  return lines;
}

/**
 * Automatically detects the most likely CSV delimiter (comma, semicolon, tab, caret, pipe)
 * by evaluating column count consistency and frequency across up to 120 sampled lines.
 */
export function detectDelimiter(text: string): DelimiterDetectionResult {
  const lines = splitSampleLines(text, 120);
  if (lines.length === 0) {
    return {
      detected: ',',
      label: DELIMITER_META[','].label,
      symbol: DELIMITER_META[','].symbol,
      confidence: 0,
      candidates: [],
      linesSampled: 0,
    };
  }

  const candidates: DelimiterCandidate[] = CANDIDATE_LIST.map((delimiter) => {
    const counts = lines.map((line) => countColumnsInLine(line, delimiter));
    const freqMap = new Map<number, number>();
    let sum = 0;
    for (const c of counts) {
      sum += c;
      freqMap.set(c, (freqMap.get(c) ?? 0) + 1);
    }
    const avgColumns = sum / counts.length;

    let modalCount = 1;
    let modalFreq = 0;
    for (const [colCount, freq] of freqMap.entries()) {
      if (freq > modalFreq || (freq === modalFreq && colCount > modalCount)) {
        modalCount = colCount;
        modalFreq = freq;
      }
    }

    const consistency = modalFreq / counts.length;
    const headerColumns = counts[0] ?? 1;

    // Penalize single-column results heavily; reward strong multi-column consistency
    // and matching header column count.
    let score = 0;
    if (modalCount > 1) {
      const headerMatchBonus = headerColumns === modalCount ? 1.25 : 0.7;
      // Favor caret/tab/semicolon equally alongside comma when structurally consistent
      // while avoiding false positives from incidental commas in prose notes.
      const densityFactor = Math.min(modalCount, 60);
      score = consistency * consistency * densityFactor * headerMatchBonus;
      if (consistency === 1 && modalCount >= 2) {
        score *= 1.35;
      }
    }

    return {
      delimiter,
      label: DELIMITER_META[delimiter].label,
      symbol: DELIMITER_META[delimiter].symbol,
      avgColumns: Number(avgColumns.toFixed(1)),
      consistency: Number(consistency.toFixed(3)),
      score: Number(score.toFixed(2)),
      sampleLineColumns: headerColumns,
    };
  });

  candidates.sort((a, b) => b.score - a.score);

  const best = candidates[0];
  const second = candidates[1];
  const detected: SupportedDelimiter = best && best.score > 0 ? best.delimiter : ',';
  let confidence = 0;
  if (best && best.score > 0) {
    const gap = second && second.score > 0 ? best.score / (best.score + second.score) : 1;
    confidence = Math.min(0.99, Math.max(0.5, best.consistency * 0.65 + gap * 0.35));
  }

  return {
    detected,
    label: DELIMITER_META[detected].label,
    symbol: DELIMITER_META[detected].symbol,
    confidence: Number(confidence.toFixed(2)),
    candidates,
    linesSampled: lines.length,
  };
}
