import React, { useMemo, useState } from 'react';
import { MindNode, NodeRole } from '../types/mindmap';
import { parseBlueprintInput, SAMPLE_BLUEPRINTS } from '../utils/parsers';

interface BlueprintDrawerProps {
  selectedNode: MindNode | null;
  allNodes: MindNode[];
  onUpdateNode: (id: string, patch: Partial<MindNode>) => void;
  onApproveNode: (id: string) => void;
  onDenyNode: (id: string) => void;
  onDeleteNode: (id: string) => void;
  onAddEdge: (fromId: string, toId: string, label?: string) => void;
  onClearSelection: () => void;
  blueprintSnippet: string;
  onChangeBlueprintSnippet: (val: string) => void;
  onRenderBlueprint: (kind: 'auto' | 'json' | 'md' | 'jsx') => void;
}

export const BlueprintDrawer: React.FC<BlueprintDrawerProps> = ({
  selectedNode,
  allNodes,
  onUpdateNode,
  onApproveNode,
  onDenyNode,
  onDeleteNode,
  onAddEdge,
  onClearSelection,
  blueprintSnippet,
  onChangeBlueprintSnippet,
  onRenderBlueprint,
}) => {
  const [blueprintMode, setBlueprintMode] = useState<'auto' | 'json' | 'md' | 'jsx'>('auto');
  const [linkTargetId, setLinkTargetId] = useState<string>('');

  // Live preview of the blueprint snippet before committing to map
  const livePreview = useMemo(() => {
    if (!blueprintSnippet.trim()) return null;
    try {
      return {
        ok: true as const,
        parsed: parseBlueprintInput(blueprintSnippet, blueprintMode),
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Unable to parse snippet',
      };
    }
  }, [blueprintSnippet, blueprintMode]);

  const handleLoadSample = (kind: 'json' | 'md' | 'jsx') => {
    setBlueprintMode(kind);
    onChangeBlueprintSnippet(SAMPLE_BLUEPRINTS[kind]);
  };

  return (
    <aside
      id="blueprint"
      className="w-full lg:w-[320px] xl:w-[340px] shrink-0 flex flex-col rounded-xl bg-[#111722]/90 border border-white/[0.08] overflow-y-auto"
    >
      {/* Selected Node Inspector (Shown when a node on the map is clicked) */}
      {selectedNode && (
        <div className="border-b border-white/[0.08] bg-[#141d2b]/80 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">
              Selected Node Inspector
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[11px] text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Close
            </button>
          </div>

          <div className="space-y-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Node Label
              </label>
              <input
                type="text"
                value={selectedNode.label}
                onChange={(e) => onUpdateNode(selectedNode.id, { label: e.target.value })}
                className="w-full rounded-lg bg-[#0b0f17] border border-white/10 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Tag / Type
                </label>
                <input
                  type="text"
                  value={selectedNode.type}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, { type: e.target.value.toUpperCase() })
                  }
                  className="w-full rounded-lg bg-[#0b0f17] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Orbital Family
                </label>
                <select
                  value={selectedNode.role}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, { role: e.target.value as NodeRole })
                  }
                  className="w-full rounded-lg bg-[#0b0f17] border border-white/10 px-2 py-1.5 text-xs text-slate-200 focus:border-emerald-500/60 focus:outline-none"
                >
                  <option value="approval">Pending Approval</option>
                  <option value="brainstorm">Brainstorm</option>
                  <option value="done">Done / Vault</option>
                  <option value="intake">General Intake</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Context Notes & Audit Details
              </label>
              <textarea
                rows={2}
                value={selectedNode.notes || ''}
                onChange={(e) => onUpdateNode(selectedNode.id, { notes: e.target.value })}
                placeholder="Add local verification notes or provenance…"
                className="w-full rounded-lg bg-[#0b0f17] border border-white/10 p-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none resize-none"
              />
            </div>

            {/* Link to another node */}
            <div className="flex items-center gap-1.5 pt-0.5">
              <select
                value={linkTargetId}
                onChange={(e) => setLinkTargetId(e.target.value)}
                aria-label="Select node to link"
                className="flex-1 min-w-0 rounded-lg bg-[#0b0f17] border border-white/10 px-2 py-1.5 text-[11px] text-slate-300"
              >
                <option value="">Link to another node…</option>
                <option value="vault-core">YOU · VAULT (Center)</option>
                {allNodes
                  .filter((n) => n.id !== selectedNode.id)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label.slice(0, 28)}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={!linkTargetId}
                onClick={() => {
                  if (linkTargetId) {
                    onAddEdge(selectedNode.id, linkTargetId, 'linked');
                    setLinkTargetId('');
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 text-[11px] font-medium text-slate-200 whitespace-nowrap shrink-0"
              >
                + Link
              </button>
            </div>
          </div>

          {/* Vault Gate Action Buttons */}
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onApproveNode(selectedNode.id)}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedNode.stage === 'approved'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              }`}
            >
              {selectedNode.stage === 'approved' ? 'Approved' : 'Approve'}
            </button>
            <button
              type="button"
              onClick={() => onDenyNode(selectedNode.id)}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedNode.stage === 'denied'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-white/[0.05] text-rose-300 hover:bg-rose-500/15 border border-white/10'
              }`}
            >
              {selectedNode.stage === 'denied' ? 'Denied' : 'Deny'}
            </button>
            <button
              type="button"
              onClick={() => onDeleteNode(selectedNode.id)}
              className="py-1.5 px-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-xs font-medium text-slate-300 border border-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Blueprint & Snippet Importer Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2.5">
        <span className="text-xs font-semibold tracking-tight text-slate-200">
          Blueprint &amp; Snippet Importer
        </span>
        <span className="text-[11px] font-mono text-violet-300">
          AST / JSON
        </span>
      </div>

      {/* Format Preset Loaders */}
      <div className="flex items-center gap-1.5 px-3 pt-2.5">
        <button
          type="button"
          data-import="md"
          title="Load Markdown blueprint (AST)"
          onClick={() => handleLoadSample('md')}
          className={`flex-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            blueprintMode === 'md'
              ? 'border-violet-400/60 bg-violet-500/15 text-white'
              : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
          }`}
        >
          MD AST Sample
        </button>
        <button
          type="button"
          data-import="json"
          title="Load JSON workflow manifest"
          onClick={() => handleLoadSample('json')}
          className={`flex-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            blueprintMode === 'json'
              ? 'border-violet-400/60 bg-violet-500/15 text-white'
              : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
          }`}
        >
          JSON Manifest
        </button>
        <button
          type="button"
          data-import="jsx"
          title="Load JSX workflow tree"
          onClick={() => handleLoadSample('jsx')}
          className={`flex-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            blueprintMode === 'jsx'
              ? 'border-violet-400/60 bg-violet-500/15 text-white'
              : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
          }`}
        >
          JSX Tree
        </button>
      </div>

      {/* Blueprint Snippet Textarea */}
      <div className="p-3 pb-2">
        <label htmlFor="snippet" className="sr-only">
          Paste JSX, JSON workflow or markdown blueprint
        </label>
        <textarea
          id="snippet"
          rows={6}
          value={blueprintSnippet}
          onChange={(e) => onChangeBlueprintSnippet(e.target.value)}
          aria-label="Paste JSX, JSON workflow or markdown blueprint"
          placeholder={`{"name":"quarterly-revenue","type":"JSON","nodes":[{"role":"R:revenue_engine","label":"Revenue engine"}]}`}
          spellCheck={false}
          className="w-full rounded-lg bg-[#0b0f17] border border-white/[0.08] p-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none resize-none font-mono"
        />
      </div>

      {/* Live AST / Manifest Preview (#blueprintOut) */}
      <div id="blueprintOut" className="px-3 pb-2.5 flex-1 min-h-[76px]">
        <div className="h-full rounded-lg bg-[#0b0f17]/90 border border-white/[0.06] p-2.5 text-[11px]">
          {!livePreview ? (
            <p className="text-slate-500">
              Paste a JSON workflow manifest, Markdown outline (`### Heading` + `- item`), or JSX tree above to preview extracted nodes before rendering.
            </p>
          ) : !livePreview.ok ? (
            <p className="text-rose-400 font-mono">{livePreview.error}</p>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-slate-300">
                <span className="font-semibold truncate max-w-[180px]">
                  {livePreview.parsed.blueprintName}
                </span>
                <span className="font-mono tabular-nums text-violet-300">
                  {livePreview.parsed.nodes.length} nodes · {livePreview.parsed.edges.length} links
                </span>
              </div>
              <div className="space-y-1 max-h-[88px] overflow-y-auto pr-1">
                {livePreview.parsed.nodes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-slate-400 border-t border-white/[0.04] pt-1"
                  >
                    <span className="truncate text-slate-200">{n.label}</span>
                    <span className="shrink-0 text-amber-300">{n.type}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Render onto Map Action */}
      <div className="px-3 pb-2.5">
        <button
          type="button"
          data-import="parse"
          onClick={() => onRenderBlueprint(blueprintMode)}
          className="w-full rounded-lg bg-violet-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-violet-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Render Blueprint onto Map
        </button>
      </div>

      {/* Vault Governance Note */}
      <p className="mt-auto border-t border-white/[0.08] px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-400">
        Rules: every imported node receives a deterministic ID, role, and label in intake stage. Nothing enters the approved vault without your explicit click.
      </p>
    </aside>
  );
};
