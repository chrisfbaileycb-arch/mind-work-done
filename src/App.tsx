/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BlueprintDrawer } from './components/BlueprintDrawer';
import { GuideAndKeyModal } from './components/GuideAndKeyModal';
import { IntakeRail } from './components/IntakeRail';
import { OrbitalCanvas } from './components/OrbitalCanvas';
import { VaultModal } from './components/VaultModal';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  AuditLogEntry,
  CompanionAvatarId,
  INITIAL_SEED_SNAPSHOT,
  MindEdge,
  MindNode,
  VaultSnapshot,
} from './types/mindmap';
import { buildCompanionMessage, speakPlainEnglishConfirmation } from './utils/companion';
import {
  generateId,
  parseBlueprintInput,
  parseIntakeText,
  SAMPLE_BLUEPRINTS,
} from './utils/parsers';
import {
  aiCompanionReview,
  aiExtractIntakeNodes,
  clearSessionKeyConfig,
  loadSessionKeyConfig,
  saveSessionKeyConfig,
  SessionKeyConfig,
} from './utils/sessionKey';

const STORAGE_KEY = 'atrium-mindmap-v1';

function loadInitialVault(): VaultSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_SEED_SNAPSHOT;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.nodes)) {
      return {
        nodes: parsed.nodes,
        edges: Array.isArray(parsed.edges) ? parsed.edges : [],
        auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
      };
    }
  } catch {
    // Fallback to initial seed snapshot
  }
  return INITIAL_SEED_SNAPSHOT;
}

export default function App() {
  const [vault, setVault] = useState<VaultSnapshot>(() => loadInitialVault());
  const [undoStack, setUndoStack] = useState<VaultSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<VaultSnapshot[]>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('n-seed-1');
  const [stageFilter, setStageFilter] = useState<'all' | 'pending' | 'brainstorm' | 'approved' | 'denied'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Left Rail state
  const [intakeText, setIntakeText] = useState<string>(
    '[URGENT] Vendor contract — verify data residency clause before Friday\n[BRAINSTORM] Zero-latency local graph index'
  );
  const [activeAvatar, setActiveAvatar] = useState<CompanionAvatarId>('robot');
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);

  // Right Rail state
  const [blueprintSnippet, setBlueprintSnippet] = useState<string>(SAMPLE_BLUEPRINTS.json);

  // Modal & Mobile View Tabs
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [guideModal, setGuideModal] = useState<{ open: boolean; tab: 'readme' | 'key' }>({
    open: false,
    tab: 'readme',
  });
  const [mobileTab, setMobileTab] = useState<'map' | 'intake' | 'blueprint'>('map');
  const [showIOSInstallGuide, setShowIOSInstallGuide] = useState<boolean>(false);

  // Ephemeral front-end session API key (sessionStorage only; deletes when browser session closes)
  const [sessionConfig, setSessionConfig] = useState<SessionKeyConfig>(() => loadSessionKeyConfig());
  const [isAIExtracting, setIsAIExtracting] = useState<boolean>(false);
  const [isAICompanionLoading, setIsAICompanionLoading] = useState<boolean>(false);
  const [aiCompanionOverride, setAiCompanionOverride] = useState<string | null>(null);

  // Toast announcement state
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const triggerToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2800);
  }, []);

  // Save to deterministic localStorage whenever vault changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(vault));
    } catch {
      // Ignore quota errors
    }
  }, [vault]);

  // Helper to commit a new vault state with undo history and audit log
  const commitVaultChange = useCallback(
    (
      updater: (prev: VaultSnapshot) => { nodes: MindNode[]; edges: MindEdge[] },
      logAction?: { action: AuditLogEntry['action']; summary: string; nodeIds: string[] }
    ) => {
      setVault((prev) => {
        setUndoStack((u) => [...u.slice(-29), prev]);
        setRedoStack([]);
        const nextGraph = updater(prev);
        const nextLog: AuditLogEntry[] = logAction
          ? [
              {
                id: generateId('log'),
                timestamp: new Date().toISOString(),
                action: logAction.action,
                summary: logAction.summary,
                nodeIds: logAction.nodeIds,
              },
              ...prev.auditLog,
            ].slice(0, 100)
          : prev.auditLog;
        return {
          nodes: nextGraph.nodes,
          edges: nextGraph.edges,
          auditLog: nextLog,
        };
      });
    },
    []
  );

  // Undo & Redo handlers
  const handleUndo = useCallback(() => {
    setUndoStack((prevUndo) => {
      if (prevUndo.length === 0) return prevUndo;
      const lastSnap = prevUndo[prevUndo.length - 1];
      setVault((current) => {
        setRedoStack((r) => [...r, current]);
        return lastSnap;
      });
      triggerToast('Undone — previous local vault state restored.');
      return prevUndo.slice(0, -1);
    });
  }, [triggerToast]);

  const handleRedo = useCallback(() => {
    setRedoStack((prevRedo) => {
      if (prevRedo.length === 0) return prevRedo;
      const nextSnap = prevRedo[prevRedo.length - 1];
      setVault((current) => {
        setUndoStack((u) => [...u, current]);
        return nextSnap;
      });
      triggerToast('Redone — local vault state re-applied.');
      return prevRedo.slice(0, -1);
    });
  }, [triggerToast]);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const selectedNode = useMemo(
    () => vault.nodes.find((n) => n.id === selectedNodeId) || null,
    [vault.nodes, selectedNodeId]
  );

  const stats = useMemo(() => {
    const approved = vault.nodes.filter((n) => n.stage === 'approved').length;
    const denied = vault.nodes.filter((n) => n.stage === 'denied').length;
    const pending = vault.nodes.filter((n) => n.stage !== 'approved' && n.stage !== 'denied').length;
    return {
      total: vault.nodes.length,
      approved,
      denied,
      pending,
    };
  }, [vault.nodes]);

  const hasSessionApiKey = sessionConfig.apiKey.trim().length > 0;

  useEffect(() => {
    setAiCompanionOverride(null);
  }, [selectedNodeId, activeAvatar]);

  const companionReply = useMemo(
    () =>
      aiCompanionOverride ||
      buildCompanionMessage(activeAvatar, selectedNode, intakeText, stats),
    [aiCompanionOverride, activeAvatar, selectedNode, intakeText, stats]
  );

  // Actions: Approve, Deny, Edit, Update, Delete
  const handleApproveNode = useCallback(
    (id: string) => {
      const target = vault.nodes.find((n) => n.id === id);
      if (!target) return;
      commitVaultChange(
        (prev) => ({
          nodes: prev.nodes.map((n) =>
            n.id === id
              ? { ...n, stage: 'approved', role: 'done', updatedAt: new Date().toISOString() }
              : n
          ),
          edges: prev.edges.some((e) => e.to === id && e.from === 'vault-core')
            ? prev.edges
            : [
                ...prev.edges,
                { id: generateId('e-vault'), from: 'vault-core', to: id, label: 'approved' },
              ],
        }),
        {
          action: 'approve',
          summary: `Approved "${target.label}" into local vault.`,
          nodeIds: [id],
        }
      );
      const msg = `${target.label}: approved — vault write logged locally.`;
      triggerToast(msg);
      speakPlainEnglishConfirmation(msg, activeAvatar, voiceEnabled);
    },
    [vault.nodes, commitVaultChange, triggerToast, activeAvatar, voiceEnabled]
  );

  const handleDenyNode = useCallback(
    (id: string) => {
      const target = vault.nodes.find((n) => n.id === id);
      if (!target) return;
      commitVaultChange(
        (prev) => ({
          nodes: prev.nodes.map((n) =>
            n.id === id ? { ...n, stage: 'denied', updatedAt: new Date().toISOString() } : n
          ),
          edges: prev.edges,
        }),
        {
          action: 'deny',
          summary: `Denied "${target.label}" — nothing written to core vault.`,
          nodeIds: [id],
        }
      );
      const msg = `${target.label}: denied — nothing was written.`;
      triggerToast(msg);
      speakPlainEnglishConfirmation(msg, activeAvatar, voiceEnabled);
    },
    [vault.nodes, commitVaultChange, triggerToast, activeAvatar, voiceEnabled]
  );

  const handleEditNode = useCallback(
    (node: MindNode) => {
      setSelectedNodeId(node.id);
      setVault((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === node.id && n.stage !== 'approved' ? { ...n, stage: 'active' } : n
        ),
      }));
      setMobileTab('blueprint');
      triggerToast(`${node.label}: open in Node Inspector for editing.`);
    },
    [triggerToast]
  );

  const handleUpdateNode = useCallback((id: string, patch: Partial<MindNode>) => {
    setVault((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    }));
  }, []);

  const handleDeleteNode = useCallback(
    (id: string) => {
      const target = vault.nodes.find((n) => n.id === id);
      if (!target) return;
      commitVaultChange(
        (prev) => ({
          nodes: prev.nodes.filter((n) => n.id !== id),
          edges: prev.edges.filter((e) => e.from !== id && e.to !== id),
        }),
        {
          action: 'delete',
          summary: `Removed node "${target.label}" from map.`,
          nodeIds: [id],
        }
      );
      setSelectedNodeId(null);
      triggerToast(`Removed "${target.label}" from map.`);
    },
    [vault.nodes, commitVaultChange, triggerToast]
  );

  const handleAddEdge = useCallback(
    (fromId: string, toId: string, label = 'linked') => {
      commitVaultChange(
        (prev) => ({
          nodes: prev.nodes,
          edges: [...prev.edges, { id: generateId('e'), from: fromId, to: toId, label }],
        }),
        {
          action: 'link',
          summary: `Linked node ${fromId} to ${toId}.`,
          nodeIds: [fromId, toId],
        }
      );
      triggerToast('Nodes linked on orbital graph.');
    },
    [commitVaultChange, triggerToast]
  );

  const handleUpdateNodePosition = useCallback((id: string, x: number, y: number) => {
    setVault((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === id ? { ...n, customX: x, customY: y } : n)),
    }));
  }, []);

  const handleResetPositions = useCallback(() => {
    setVault((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => {
        const copy = { ...n };
        delete copy.customX;
        delete copy.customY;
        return copy;
      }),
    }));
    triggerToast('Snapped all nodes back to deterministic orbital rings.');
  }, [triggerToast]);

  // Create nodes from Intake Rail
  const handleCreateFromIntake = useCallback(
    (overrideRaw?: string) => {
      const sourceText = typeof overrideRaw === 'string' ? overrideRaw : intakeText;
      const items = parseIntakeText(sourceText);
      if (items.length === 0) {
        triggerToast('Paste at least one note or task line in the intake box first.');
        return;
      }

      const now = new Date().toISOString();
      const createdNodes: MindNode[] = items.map((item, idx) => ({
        id: generateId(`n-${idx}`),
        label: item.label,
        type: item.type,
        role: item.role,
        stage: item.stage,
        notes: item.notes,
        createdAt: now,
        updatedAt: now,
        source: 'intake',
      }));

      commitVaultChange(
        (prev) => ({
          nodes: [...prev.nodes, ...createdNodes],
          edges: prev.edges,
        }),
        {
          action: 'intake',
          summary: `Created ${createdNodes.length} node${createdNodes.length > 1 ? 's' : ''} from raw intake (${createdNodes
            .map((n) => n.label)
            .slice(0, 2)
            .join(', ')}).`,
          nodeIds: createdNodes.map((n) => n.id),
        }
      );

      setSelectedNodeId(createdNodes[0].id);
      if (typeof overrideRaw !== 'string') {
        setIntakeText('');
      }
      setMobileTab('map');

      const msg = `${createdNodes.length} node${createdNodes.length > 1 ? 's' : ''} created locally from your text.`;
      triggerToast(msg);
      speakPlainEnglishConfirmation(
        `${msg} First item is ${createdNodes[0].label}, awaiting your approval.`,
        activeAvatar,
        voiceEnabled
      );
    },
    [intakeText, commitVaultChange, triggerToast, activeAvatar, voiceEnabled]
  );

  // AI-Assisted Intake Extraction using ephemeral session API key
  const handleAIExtractIntake = useCallback(async () => {
    if (!hasSessionApiKey) {
      setGuideModal({ open: true, tab: 'key' });
      return;
    }
    if (!intakeText.trim()) {
      triggerToast('Paste an email, transcript, or raw notes in the intake box first.');
      return;
    }
    setIsAIExtracting(true);
    try {
      const extracted = await aiExtractIntakeNodes(sessionConfig, intakeText);
      commitVaultChange(
        (prev) => ({
          nodes: [...prev.nodes, ...extracted.nodes],
          edges: [...prev.edges, ...extracted.edges],
        }),
        {
          action: 'intake',
          summary: `AI extracted ${extracted.nodes.length} staged node${extracted.nodes.length > 1 ? 's' : ''} (${extracted.summary}).`,
          nodeIds: extracted.nodes.map((n) => n.id),
        }
      );
      setSelectedNodeId(extracted.nodes[0]?.id || null);
      setIntakeText('');
      setMobileTab('map');
      setAiCompanionOverride(extracted.summary);
      triggerToast(extracted.summary);
      speakPlainEnglishConfirmation(extracted.summary, activeAvatar, voiceEnabled);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'AI extraction failed.');
    } finally {
      setIsAIExtracting(false);
    }
  }, [hasSessionApiKey, intakeText, sessionConfig, commitVaultChange, triggerToast, activeAvatar, voiceEnabled]);

  // AI-Assisted Companion Check using ephemeral session API key
  const handleAICompanionCheck = useCallback(async () => {
    if (!hasSessionApiKey) {
      setGuideModal({ open: true, tab: 'key' });
      return;
    }
    setIsAICompanionLoading(true);
    try {
      const reply = await aiCompanionReview(
        sessionConfig,
        activeAvatar,
        selectedNode,
        vault.nodes,
        intakeText
      );
      setAiCompanionOverride(reply);
      speakPlainEnglishConfirmation(reply, activeAvatar, voiceEnabled);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'AI companion check failed.');
    } finally {
      setIsAICompanionLoading(false);
    }
  }, [hasSessionApiKey, sessionConfig, activeAvatar, selectedNode, vault.nodes, intakeText, voiceEnabled, triggerToast]);

  // Render Blueprint from Right Drawer
  const handleRenderBlueprint = useCallback(
    (kind: 'auto' | 'json' | 'md' | 'jsx') => {
      if (!blueprintSnippet.trim()) {
        triggerToast('Paste a JSON manifest, Markdown outline, or JSX snippet first.');
        return;
      }
      try {
        const result = parseBlueprintInput(blueprintSnippet, kind);
        if (result.nodes.length === 0) {
          triggerToast('No nodes detected in snippet. Try loading the MD or JSON sample.');
          return;
        }
        commitVaultChange(
          (prev) => ({
            nodes: [...prev.nodes, ...result.nodes],
            edges: [...prev.edges, ...result.edges],
          }),
          {
            action: 'blueprint',
            summary: `Rendered "${result.blueprintName}" (${result.nodes.length} nodes, ${result.edges.length} links) onto map.`,
            nodeIds: result.nodes.map((n) => n.id),
          }
        );
        setSelectedNodeId(result.nodes[0].id);
        setMobileTab('map');
        const msg = `Blueprint "${result.blueprintName}" rendered onto the map — approval pending your click.`;
        triggerToast(msg);
        speakPlainEnglishConfirmation(msg, activeAvatar, voiceEnabled);
      } catch (err) {
        triggerToast(err instanceof Error ? err.message : 'Blueprint parse error');
      }
    },
    [blueprintSnippet, commitVaultChange, triggerToast, activeAvatar, voiceEnabled]
  );

  // Handle dropped or selected file (.json, .md, .txt)
  const handleFileImport = useCallback(
    (content: string, filename: string) => {
      const lower = filename.toLowerCase();
      if (lower.endsWith('.json') || lower.endsWith('.md') || lower.endsWith('.markdown')) {
        try {
          const kind = lower.endsWith('.json') ? 'json' : 'md';
          const parsed = parseBlueprintInput(content, kind);
          if (parsed.nodes.length > 0) {
            setBlueprintSnippet(content);
            commitVaultChange(
              (prev) => ({
                nodes: [...prev.nodes, ...parsed.nodes],
                edges: [...prev.edges, ...parsed.edges],
              }),
              {
                action: 'blueprint',
                summary: `Imported file "${filename}" (${parsed.nodes.length} nodes).`,
                nodeIds: parsed.nodes.map((n) => n.id),
              }
            );
            setSelectedNodeId(parsed.nodes[0].id);
            triggerToast(`Imported ${parsed.nodes.length} nodes from ${filename}.`);
            return;
          }
        } catch {
          // Fall back to raw intake lines
        }
      }
      setIntakeText(content);
      handleCreateFromIntake(content);
    },
    [commitVaultChange, handleCreateFromIntake, triggerToast]
  );

  // Reset Vault
  const handleResetVault = useCallback(() => {
    commitVaultChange(
      () => ({
        nodes: [],
        edges: [],
      }),
      {
        action: 'reset',
        summary: 'Vault reset to a clean slate.',
        nodeIds: [],
      }
    );
    setSelectedNodeId(null);
    triggerToast('Vault reset — clean slate, undo available (Ctrl+Z).');
  }, [commitVaultChange, triggerToast]);

  return (
    <div id="app" className="flex h-screen w-full flex-col bg-[#0b0f17] text-[#e6edf3] p-2 sm:p-3.5 gap-2.5 overflow-hidden">
      {/* Top Bar Contract: 3 Zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 rounded-xl bg-[#111722]/90 border border-white/[0.08] px-4 py-2.5 shrink-0">
        {/* Zone 1: Single text element Brand Wordmark */}
        <a
          href="#map"
          onClick={(e) => {
            e.preventDefault();
            setStageFilter('all');
          }}
          className="text-[15px] font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Atrium Visual Mind-Map
        </a>

        {/* Zone 2: 5 concise single-line navigation / filter links */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              stageFilter === 'all'
                ? 'text-white border-b border-emerald-400'
                : 'hover:text-slate-200'
            }`}
          >
            All Orbits ({ stats.total })
          </button>
          <button
            type="button"
            onClick={() => setStageFilter('pending')}
            className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              stageFilter === 'pending'
                ? 'text-amber-300 border-b border-amber-400'
                : 'hover:text-slate-200'
            }`}
          >
            Pending Gate ({ stats.pending })
          </button>
          <button
            type="button"
            onClick={() => setStageFilter('approved')}
            className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              stageFilter === 'approved'
                ? 'text-emerald-300 border-b border-emerald-400'
                : 'hover:text-slate-200'
            }`}
          >
            Approved Vault ({ stats.approved })
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 pb-0.5"
          >
            Vault Ledger
          </button>
          <button
            type="button"
            onClick={() => setGuideModal({ open: true, tab: 'readme' })}
            className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              hasSessionApiKey ? 'text-emerald-300 hover:text-emerald-200' : 'hover:text-slate-200'
            }`}
          >
            Guide &amp; Key
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action (PWA Install or Vault Snapshot) */}
        <div className="flex items-center gap-2 shrink-0">
          {!isInstalled && isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              Install App
            </button>
          ) : !isInstalled && isIOS ? (
            <button
              type="button"
              onClick={() => setShowIOSInstallGuide(true)}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              Install on iOS
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-3.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              Audit &amp; Export Vault
            </button>
          )}
        </div>
      </header>

      {/* Mobile Workspace Switcher (Visible below lg breakpoint) */}
      <div className="flex lg:hidden items-center justify-between gap-2 rounded-lg bg-[#111722] border border-white/[0.08] p-1 shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('intake')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            mobileTab === 'intake' ? 'bg-emerald-500 text-slate-950 font-semibold' : 'text-slate-300'
          }`}
        >
          Intake &amp; Avatar
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('map')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            mobileTab === 'map' ? 'bg-emerald-500 text-slate-950 font-semibold' : 'text-slate-300'
          }`}
        >
          Orbital Map ({stats.total})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('blueprint')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            mobileTab === 'blueprint' ? 'bg-violet-500 text-slate-950 font-semibold' : 'text-slate-300'
          }`}
        >
          Inspector &amp; Blueprint
        </button>
      </div>

      {/* Main 3-Column Spatial Cockpit */}
      <main className="relative flex min-h-0 flex-1 gap-3 overflow-hidden">
        {/* Left Rail: Intake & Companion Avatar */}
        <div
          className={`${
            mobileTab === 'intake' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-auto h-full`}
        >
          <IntakeRail
            intakeText={intakeText}
            onChangeIntakeText={setIntakeText}
            onCreateFromIntake={handleCreateFromIntake}
            onAIExtractIntake={handleAIExtractIntake}
            isAIExtracting={isAIExtracting}
            onFileImport={handleFileImport}
            activeAvatar={activeAvatar}
            onSelectAvatar={(av) => {
              setActiveAvatar(av);
              const nextMsg = buildCompanionMessage(av, selectedNode, intakeText, stats);
              speakPlainEnglishConfirmation(nextMsg, av, voiceEnabled);
            }}
            companionReply={companionReply}
            onAICompanionCheck={handleAICompanionCheck}
            isAICompanionLoading={isAICompanionLoading}
            hasSessionApiKey={hasSessionApiKey}
            onOpenSessionKeyModal={() => setGuideModal({ open: true, tab: 'key' })}
            voiceEnabled={voiceEnabled}
            onToggleVoice={setVoiceEnabled}
            onSpeakNow={() => speakPlainEnglishConfirmation(companionReply, activeAvatar, true)}
          />
        </div>

        {/* Center Viewport: Interactive Orbital SVG Mind-Map */}
        <div
          className={`${
            mobileTab === 'map' ? 'flex' : 'hidden lg:flex'
          } flex-1 flex-col min-w-0 h-full gap-2`}
        >
          {/* Search & Quick Filter Sub-bar */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#111722]/90 border border-white/[0.08] px-3 py-1.5 shrink-0">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-slate-400 shrink-0"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter orbital nodes by label, tag, or note…"
                className="w-full bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400 shrink-0">
              <span id="statusLine">
                {isOnline ? 'Local vault · zero network writes' : 'Offline mode · local vault active'}
              </span>
            </div>
          </div>

          <OrbitalCanvas
            nodes={vault.nodes}
            edges={vault.edges}
            selectedId={selectedNodeId}
            searchQuery={searchQuery}
            stageFilter={stageFilter}
            onSelectNode={setSelectedNodeId}
            onEditNode={handleEditNode}
            onApproveNode={handleApproveNode}
            onDenyNode={handleDenyNode}
            onUpdateNodePosition={handleUpdateNodePosition}
            onResetPositions={handleResetPositions}
          />
        </div>

        {/* Right Drawer: Selected Node Inspector + Blueprint & Snippet Importer */}
        <div
          className={`${
            mobileTab === 'blueprint' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-auto h-full`}
        >
          <BlueprintDrawer
            selectedNode={selectedNode}
            allNodes={vault.nodes}
            onUpdateNode={handleUpdateNode}
            onApproveNode={handleApproveNode}
            onDenyNode={handleDenyNode}
            onDeleteNode={handleDeleteNode}
            onAddEdge={handleAddEdge}
            onClearSelection={() => setSelectedNodeId(null)}
            blueprintSnippet={blueprintSnippet}
            onChangeBlueprintSnippet={setBlueprintSnippet}
            onRenderBlueprint={handleRenderBlueprint}
          />
        </div>
      </main>

      {/* Bottom Dock: Undo, Redo, Tabular Node Counts, Vault Safety & Reset */}
      <footer
        id="dock"
        className="flex items-center justify-between gap-3 rounded-xl bg-[#111722]/90 border border-white/[0.08] px-3.5 py-2 text-xs shrink-0"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-action="undo"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo last action (Ctrl+Z)"
            className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-35 text-slate-200 font-mono text-xs transition-colors whitespace-nowrap shrink-0"
          >
            ↺ Undo
          </button>
          <button
            type="button"
            data-action="redo"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-35 text-slate-200 font-mono text-xs transition-colors whitespace-nowrap shrink-0"
          >
            ↻ Redo
          </button>
          <span
            id="nodeCount"
            className="ml-1 text-[11.5px] font-mono tabular-nums text-slate-400 whitespace-nowrap"
          >
            {vault.nodes.length} nodes · {vault.edges.length} links · {stats.approved} approved
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11.5px]">
          <button
            type="button"
            onClick={() => setGuideModal({ open: true, tab: 'readme' })}
            className="text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            README &amp; Workflows
          </button>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <button
            type="button"
            onClick={() => setGuideModal({ open: true, tab: 'key' })}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              hasSessionApiKey
                ? 'text-emerald-400 hover:text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {hasSessionApiKey ? 'Session Key Active' : 'Session API Key'}
          </button>
          <span aria-hidden="true" className="hidden md:inline text-slate-600">
            ·
          </span>
          <span
            id="vaultState"
            title="All writes are local and auditable."
            className="hidden lg:inline text-slate-400"
          >
            Safe Local Vault · Key wipes on close
          </span>
          <span aria-hidden="true" className="hidden lg:inline text-slate-600">
            ·
          </span>
          <button
            type="button"
            onClick={() => {
              commitVaultChange(
                () => ({
                  nodes: INITIAL_SEED_SNAPSHOT.nodes,
                  edges: INITIAL_SEED_SNAPSHOT.edges,
                }),
                {
                  action: 'intake',
                  summary: 'Restored default 8-node spatial vault seed.',
                  nodeIds: INITIAL_SEED_SNAPSHOT.nodes.map((n) => n.id),
                }
              );
              triggerToast('Default sample nodes restored.');
            }}
            className="text-slate-400 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
          >
            Restore Sample
          </button>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <button
            type="button"
            data-action="reset"
            onClick={handleResetVault}
            title="Reset the map to a clean vault"
            className="text-slate-400 hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
          >
            Reset Vault
          </button>
        </div>
      </footer>

      {/* Vault Audit Ledger & Snapshot Modal */}
      <VaultModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        auditLog={vault.auditLog}
        snapshot={vault}
        onImportFullSnapshot={(snap) => {
          setUndoStack((u) => [...u, vault]);
          setVault(snap);
          triggerToast(`Restored snapshot with ${snap.nodes.length} nodes.`);
        }}
        onLoadSampleSeed={() => {
          setUndoStack((u) => [...u, vault]);
          setVault(INITIAL_SEED_SNAPSHOT);
          triggerToast('Loaded default spatial vault seed.');
        }}
      />

      {/* README, Recommended Workflows & Session-Only API Key Modal */}
      <GuideAndKeyModal
        isOpen={guideModal.open}
        initialTab={guideModal.tab}
        onClose={() => setGuideModal((prev) => ({ ...prev, open: false }))}
        sessionConfig={sessionConfig}
        onSaveSessionConfig={(cfg) => {
          saveSessionKeyConfig(cfg);
          setSessionConfig(cfg);
          triggerToast('Session API key saved — deletes automatically when this tab closes.');
        }}
        onClearSessionConfig={() => {
          clearSessionKeyConfig();
          setSessionConfig((prev) => ({ ...prev, apiKey: '' }));
          setAiCompanionOverride(null);
          triggerToast('Session API key cleared from browser memory.');
        }}
        onLoadExampleIntake={(text) => {
          setIntakeText(text);
          setMobileTab('intake');
          triggerToast('Example loaded into Intake Queue.');
        }}
        onLoadExampleBlueprint={(snippet) => {
          setBlueprintSnippet(snippet);
          setMobileTab('blueprint');
          triggerToast('Example loaded into Blueprint Importer.');
        }}
      />

      {/* iOS PWA Installation Guide Modal */}
      {showIOSInstallGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowIOSInstallGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#111722] border border-white/10 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-white">
              Install Atrium on iPhone / iPad
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              1. Tap the <strong>Share</strong> button in your Safari toolbar.<br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSInstallGuide(false)}
              className="mt-4 w-full rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Accessible Live Toast Notification */}
      <div
        id="toast"
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed bottom-14 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[#162032] border border-emerald-500/40 px-4 py-2 text-xs font-medium text-white shadow-2xl transition-opacity duration-200 ${
          toastMsg ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {toastMsg}
      </div>
    </div>
  );
}
