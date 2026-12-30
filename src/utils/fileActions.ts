export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function triggerTextDownload(text: string, fileName: string, mimeType = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([text], { type: mimeType });
  triggerBlobDownload(blob, fileName);
}

export interface ShareResult {
  status: 'shared' | 'downloaded-fallback' | 'cancelled' | 'error';
  message: string;
}

/**
 * Shares a generated file using the native Web Share API when supported (e.g. Android Chrome).
 * Falls back cleanly to a direct file download on desktop browsers that do not support file sharing.
 */
export async function shareOrDownloadFile(
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<ShareResult> {
  try {
    const file = new File([blob], fileName, { type: mimeType });
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
      share?: (data?: ShareData) => Promise<void>;
    };

    if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
      await nav.share({
        title: fileName,
        text: 'Converted offline with CSV Converter Pro',
        files: [file],
      });
      return { status: 'shared', message: `Shared ${fileName}` };
    }

    triggerBlobDownload(blob, fileName);
    return {
      status: 'downloaded-fallback',
      message: `Share sheet unavailable on this browser — downloaded ${fileName} instead.`,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { status: 'cancelled', message: 'Share cancelled.' };
    }
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Unable to share file.',
    };
  }
}
