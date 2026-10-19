import React from 'react';
import { AuditLogEntry, VaultSnapshot } from '../types/mindmap';

interface VaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditLog: AuditLogEntry[];
  snapshot: VaultSnapshot;
  onImportFullSnapshot: (snap: VaultSnapshot) => void;
  onLoadSampleSeed: () => void;
}

export const VaultModal: React.FC<VaultModalProps> = ({
  isOpen,
  onClose,
  auditLog,
  snapshot,
  onImportFullSnapshot,
  onLoadSampleSeed,
}) => {
  if (!isOpen) return null;

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atrium-vault-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        if (Array.isArray(parsed.nodes)) {
          onImportFullSnapshot({
            nodes: parsed.nodes,
            edges: Array.isArray(parsed.edges) ? parsed.edges : [],
            auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : auditLog,
          });
          onClose();
        }
      } catch {
        // Ignore invalid backup file
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      id="modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] rounded-xl bg-[#111722] border border-white/10 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <div>
            <p id="modalKind" className="text-[11px] font-mono text-emerald-400">
              Local Vault Ledger · Zero Outbound Traffic
            </p>
            <h2 id="modalTitle" className="text-sm font-semibold text-white mt-0.5">
              Spatial Memory Audit Log &amp; Vault Snapshots
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-md text-xs text-slate-400 hover:text-white hover:bg-white/[0.06]"
          >
            Close
          </button>
        </div>

        <div id="modalBody" className="p-4 space-y-4 max-h-[65vh] overflow-y-auto">
          {/* Backup & Restore Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0b0f17] border border-white/[0.06] p-3">
            <div className="text-xs text-slate-300">
              <span className="font-semibold text-white">Local Storage Snapshot: </span>
              <span className="font-mono tabular-nums">
                {snapshot.nodes.length} nodes · {snapshot.edges.length} edges
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
              >
                Export Vault JSON
              </button>
              <label className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0">
                Restore JSON
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleRestoreBackup}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  onLoadSampleSeed();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Load Default Seed
              </button>
            </div>
          </div>

          {/* Chronological Audit Trail */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-300">
              Chronological Vault Decisions ({auditLog.length})
            </h3>
            {auditLog.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No vault actions recorded in this session yet.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.06] bg-[#0b0f17]">
                {auditLog.map((entry) => (
                  <div key={entry.id} className="p-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <span
                        className={`font-mono text-[10.5px] font-semibold ${
                          entry.action === 'approve'
                            ? 'text-emerald-400'
                            : entry.action === 'deny' || entry.action === 'reset'
                            ? 'text-rose-400'
                            : entry.action === 'blueprint'
                            ? 'text-violet-400'
                            : 'text-sky-400'
                        }`}
                      >
                        [{entry.action.toUpperCase()}]
                      </span>{' '}
                      <span className="text-slate-200">{entry.summary}</span>
                    </div>
                    <time className="text-[10.5px] font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </time>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-white/[0.08] p-3 bg-[#0e141f]">
          <button
            id="modalClose"
            type="button"
            onClick={onClose}
            className="w-full rounded-lg bg-slate-800 hover:bg-slate-700 py-2 text-xs font-semibold text-white transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
