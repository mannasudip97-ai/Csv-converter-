import JSZip from 'jszip';
import { FLUTTER_CONFIG_FILES, type FlutterProjectFile } from './configFiles';
import { FLUTTER_CORE_FILES } from './dartCoreFiles';
import { FLUTTER_UI_FILES } from './dartUiFiles';

export type { FlutterProjectFile };

export const ALL_FLUTTER_FILES: FlutterProjectFile[] = [
  ...FLUTTER_CONFIG_FILES,
  ...FLUTTER_CORE_FILES,
  ...FLUTTER_UI_FILES,
];

export async function buildFlutterProjectZip(): Promise<{
  blob: Blob;
  fileName: string;
  fileCount: number;
}> {
  const zip = new JSZip();
  const root = zip.folder('csv_converter_pro')!;

  for (const file of ALL_FLUTTER_FILES) {
    root.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    blob,
    fileName: 'csv_converter_pro_flutter_android.zip',
    fileCount: ALL_FLUTTER_FILES.length,
  };
}
