import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Folder } from 'lucide-react';
import {
  ALL_FLUTTER_FILES,
  type FlutterProjectFile,
  buildFlutterProjectZip,
} from '../flutter';
import { triggerBlobDownload } from '../utils/fileActions';

const CATEGORIES: Array<FlutterProjectFile['category']> = [
  'Configuration',
  'Android Native',
  'Play Store Release',
  'Services & Engine',
  'UI Screens',
  'Testing & Guide',
];

export const FlutterSourceView: React.FC = () => {
  const [selectedPath, setSelectedPath] = useState(ALL_FLUTTER_FILES[0].path);
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);

  const activeFile = useMemo(
    () => ALL_FLUTTER_FILES.find((f) => f.path === selectedPath) ?? ALL_FLUTTER_FILES[0],
    [selectedPath]
  );

  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard denials gracefully
    }
  };

  const handleDownloadZip = async () => {
    setZipping(true);
    try {
      const { blob, fileName } = await buildFlutterProjectZip();
      triggerBlobDownload(blob, fileName);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Play Store–Ready Flutter Project ({ALL_FLUTTER_FILES.length} files)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Includes Target API 35, release signing (<span className="font-mono">key.properties</span>), R8 ProGuard rules, scoped-storage <span className="font-mono">AndroidManifest.xml</span>, vector app icon, Privacy Policy, Play Store listing answers, automated tests, and step-by-step <span className="font-mono">.aab</span> publishing guide.
          </p>
        </div>
        <button
          type="button"
          disabled={zipping}
          onClick={handleDownloadZip}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          {zipping ? 'Bundling ZIP…' : 'Download Play-Ready ZIP'}
        </button>
      </div>

      {/* File Explorer + Code Viewer Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[290px_1fr]">
        {/* File Tree */}
        <aside className="rounded-xl border border-slate-200 bg-white p-3 h-fit">
          <div className="space-y-4">
            {CATEGORIES.map((category) => {
              const items = ALL_FLUTTER_FILES.filter((f) => f.category === category);
              if (items.length === 0) return null;
              return (
                <div key={category}>
                  <div className="flex items-center gap-1.5 px-2.5 pb-1.5 text-[11px] font-semibold text-slate-500">
                    <Folder className="h-3.5 w-3.5 text-slate-400" />
                    <span>{category}</span>
                  </div>
                  <div className="space-y-0.5">
                    {items.map((file) => {
                      const active = file.path === activeFile.path;
                      const shortName = file.path.split('/').pop() ?? file.path;
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs cursor-pointer ${
                            active
                              ? 'bg-blue-50 font-semibold text-blue-800'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                          title={file.path}
                        >
                          <FileCode2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              active ? 'text-blue-700' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate font-mono">{shortName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Source Viewer */}
        <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-slate-100">
          <div className="flex flex-col gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="truncate font-mono text-xs font-semibold text-blue-300">
                {activeFile.path}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{activeFile.description}</p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy File
                </>
              )}
            </button>
          </div>
          <div className="data-scroll max-h-[620px] overflow-auto p-4">
            <pre className="font-mono text-[12px] leading-relaxed">
              <code>
                {lines.map((line, i) => (
                  <div key={i} className="flex">
                    <span className="mr-4 inline-block w-9 shrink-0 select-none text-right text-slate-600 tabular-nums">
                      {i + 1}
                    </span>
                    <span className="whitespace-pre text-slate-100">{line || ' '}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
