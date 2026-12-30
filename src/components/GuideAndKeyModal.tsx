import React, { useEffect, useState } from 'react';
import {
  ApiProvider,
  maskApiKey,
  SessionKeyConfig,
  testSessionApiKey,
} from '../utils/sessionKey';

interface GuideAndKeyModalProps {
  isOpen: boolean;
  initialTab: 'readme' | 'key';
  onClose: () => void;
  sessionConfig: SessionKeyConfig;
  onSaveSessionConfig: (config: SessionKeyConfig) => void;
  onClearSessionConfig: () => void;
  onLoadExampleIntake: (text: string) => void;
  onLoadExampleBlueprint: (snippet: string, kind: 'json' | 'md') => void;
}

const EXAMPLE_INTAKE_NOTES = `[URGENT] Vendor MSA Section 4.2 — verify 30-day renewal notice before Friday
[FINANCE] Compare Q4 reserved compute spend vs on-demand burst
[MILESTONE] Freeze v2.4 schema and publish migration notes
[BRAINSTORM] Keyboard-first orbital navigation shortcuts`;

const EXAMPLE_MEETING_PROSE = `Notes from Tuesday launch sync with Maya and Devon:
We need to finish the SOC2 pen-test fix before Thursday 5pm or enterprise onboarding slips.
Finance still needs sign-off on the $14k annual observability tier before Friday close.
Devon suggested exploring local encrypted vault backups for offline field teams next quarter.`;

const EXAMPLE_MD_BLUEPRINT = `### Q4 Launch Readiness
- [URGENT] Complete penetration test remediation
- [MILESTONE] Cut production release candidate

### Spatial Vault Roadmap
- [BRAINSTORM] Offline encrypted archive export
- [FINANCE] Benchmark storage overhead`;

const WORKFLOWS = [
  {
    index: '01.',
    title: 'Morning Inbox-to-Orbit Triage',
    audience: 'Founders, executives, and operators',
    steps: [
      'Copy raw email tasks or action lines into the Intake Queue (or run AI Extract Nodes with a session key).',
      'Click Pending Gate in the top bar to focus strictly on amber decisions awaiting your sign-off.',
      'Select Grandma Advisor or Robot Verifier with Web Speech enabled for a plain-English check.',
      'Approve commitments into Orbit 01 and Deny out-of-scope asks into Orbit 04 so nothing is lost.',
    ],
  },
  {
    index: '02.',
    title: 'Architecture & Sprint Blueprinting',
    audience: 'Engineering leads, PMs, and systems architects',
    steps: [
      'Paste a Markdown outline (### Headings + bullet items) or JSON workflow manifest into the Blueprint Importer.',
      'Verify the extracted node and link counts in the live preview pane before rendering.',
      'Drag nodes into spatial clusters on the canvas and connect dependencies with + Link in the inspector.',
      'Open Audit & Export Vault to download a clean JSON snapshot for sprint records.',
    ],
  },
  {
    index: '03.',
    title: 'Contract, Finance & Compliance Gatekeeping',
    audience: 'Legal reviewers, finance leads, and auditors',
    steps: [
      'Tag clauses, renewals, or spend items with [URGENT] and [FINANCE] during intake.',
      'Click each node to attach clause numbers, dollar limits, or counterparty owners in Context Notes.',
      'Approve verified clauses into the core vault and quarantine rejected terms in Orbit 04 (Denied).',
      'Open Vault Ledger to review every timestamped approval decision and archive the audit trail.',
    ],
  },
  {
    index: '04.',
    title: 'Private AI-Assisted Meeting Synthesis',
    audience: 'Consultants and team leads using a session-only key',
    steps: [
      'Enter a scoped Gemini or OpenAI-compatible API key in the Session API Key tab.',
      'Paste messy meeting transcripts into Intake and click AI Extract Nodes to generate staged nodes and links.',
      'Run AI Companion Check on ambiguous nodes for a concise plain-English readiness summary.',
      'Approve final commitments into your local vault, then close the browser tab—your API key deletes automatically.',
    ],
  },
];

export const GuideAndKeyModal: React.FC<GuideAndKeyModalProps> = ({
  isOpen,
  initialTab,
  onClose,
  sessionConfig,
  onSaveSessionConfig,
  onClearSessionConfig,
  onLoadExampleIntake,
  onLoadExampleBlueprint,
}) => {
  const [activeTab, setActiveTab] = useState<'readme' | 'key'>(initialTab);
  const [provider, setProvider] = useState<ApiProvider>(sessionConfig.provider);
  const [apiKeyInput, setApiKeyInput] = useState<string>(sessionConfig.apiKey);
  const [modelInput, setModelInput] = useState<string>(sessionConfig.model);
  const [baseUrlInput, setBaseUrlInput] = useState<string>(sessionConfig.baseUrl);
  const [showKey, setShowKey] = useState<boolean>(false);
  const [testState, setTestState] = useState<{
    status: 'idle' | 'testing' | 'ok' | 'error';
    message: string;
  }>({ status: 'idle', message: '' });

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setProvider(sessionConfig.provider);
      setApiKeyInput(sessionConfig.apiKey);
      setModelInput(sessionConfig.model);
      setBaseUrlInput(sessionConfig.baseUrl);
      setShowKey(false);
      setTestState({ status: 'idle', message: '' });
    }
  }, [isOpen, initialTab, sessionConfig]);

  if (!isOpen) return null;

  const hasActiveKey = sessionConfig.apiKey.trim().length > 0;

  const handleProviderChange = (next: ApiProvider) => {
    setProvider(next);
    setTestState({ status: 'idle', message: '' });
    if (next === 'gemini' && (!modelInput || modelInput === 'gpt-4o-mini')) {
      setModelInput('gemini-helium');
    } else if (next === 'openai-compatible' && (!modelInput || modelInput === 'gemini-helium')) {
      setModelInput('gpt-4o-mini');
    }
  };

  const buildDraftConfig = (): SessionKeyConfig => ({
    provider,
    apiKey: apiKeyInput.trim(),
    model: modelInput.trim() || (provider === 'gemini' ? 'gemini-helium' : 'gpt-4o-mini'),
    baseUrl: baseUrlInput.trim() || 'https://api.openai.com/v1',
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const draft = buildDraftConfig();
    if (!draft.apiKey) {
      onClearSessionConfig();
      setTestState({ status: 'idle', message: 'Session key cleared.' });
      return;
    }
    onSaveSessionConfig(draft);
    setTestState({
      status: 'ok',
      message: 'Saved to browser sessionStorage only. It will delete automatically when you close this tab.',
    });
  };

  const handleClear = () => {
    setApiKeyInput('');
    setShowKey(false);
    onClearSessionConfig();
    setTestState({ status: 'idle', message: 'Session API key wiped from browser memory.' });
  };

  const handleTest = async () => {
    const draft = buildDraftConfig();
    if (!draft.apiKey) {
      setTestState({ status: 'error', message: 'Paste an API key above before testing.' });
      return;
    }
    setTestState({ status: 'testing', message: 'Checking provider connection…' });
    try {
      const reply = await testSessionApiKey(draft);
      onSaveSessionConfig(draft);
      setTestState({ status: 'ok', message: reply });
    } catch (err) {
      setTestState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Connection test failed.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Atrium README, Workflows and Session API Key"
        className="w-full max-w-[740px] max-h-[86vh] flex flex-col rounded-xl bg-[#111722] border border-white/10 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-3.5 shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Atrium Guide, Workflows &amp; Session API Key
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {hasActiveKey
                ? `Session key active (${sessionConfig.provider} · ${maskApiKey(sessionConfig.apiKey)}) · Auto-wipes on tab close`
                : 'Local offline mode · Add an optional session-only API key to unlock AI extraction'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="flex items-center gap-1 border-b border-white/[0.08] bg-[#0d121c] px-5 py-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('readme')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'readme'
                ? 'bg-white/[0.1] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            README, Examples &amp; Workflows
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('key')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'key'
                ? 'bg-white/[0.1] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Session API Key (Auto-Clears on Close)
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {activeTab === 'key' ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="rounded-lg border border-white/[0.08] bg-[#0b0f17] p-3.5 space-y-1.5 text-xs leading-relaxed text-slate-300">
                <p className="font-semibold text-white">
                  Ephemeral Browser-Session Storage Only
                </p>
                <p>
                  Your key is stored strictly in <code className="text-emerald-300">sessionStorage</code> and never saved to <code className="text-slate-200">localStorage</code>, cookies, or exported vault files. As soon as you close this browser tab or window, the key is deleted automatically.
                </p>
                <p className="text-slate-400">
                  Security note: Front-end requests go directly from your browser to the chosen API provider over HTTPS. Use a scoped personal key and avoid entering keys on shared or public computers.
                </p>
              </div>

              {/* Provider Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  API Provider
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleProviderChange('gemini')}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                      provider === 'gemini'
                        ? 'border-emerald-500/60 bg-emerald-500/10 text-white'
                        : 'border-white/[0.08] bg-[#0b0f17] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="font-semibold">Gemini API</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Google AI Studio / generativelanguage.googleapis.com
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleProviderChange('openai-compatible')}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                      provider === 'openai-compatible'
                        ? 'border-emerald-500/60 bg-emerald-500/10 text-white'
                        : 'border-white/[0.08] bg-[#0b0f17] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="font-semibold">OpenAI-Compatible</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      OpenAI, OpenRouter, or local Ollama endpoint
                    </div>
                  </button>
                </div>
              </div>

              {/* API Key Input */}
              <div className="space-y-1.5">
                <label htmlFor="session-api-key" className="block text-xs font-medium text-slate-300">
                  Front-End API Key (session-only)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="session-api-key"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={
                      provider === 'gemini'
                        ? 'AIza... (deleted when browser session closes)'
                        : 'sk-... (deleted when browser session closes)'
                    }
                    className="flex-1 rounded-lg bg-[#0b0f17] border border-white/10 px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-slate-200 whitespace-nowrap shrink-0"
                  >
                    {showKey ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {/* Model & Optional Base URL */}
              <div className={`grid gap-3 ${provider === 'openai-compatible' ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                <div className="space-y-1.5">
                  <label htmlFor="session-model" className="block text-xs font-medium text-slate-300">
                    Model ID
                  </label>
                  <input
                    id="session-model"
                    type="text"
                    value={modelInput}
                    onChange={(e) => setModelInput(e.target.value)}
                    placeholder={provider === 'gemini' ? 'gemini-helium' : 'gpt-4o-mini'}
                    className="w-full rounded-lg bg-[#0b0f17] border border-white/10 px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>

                {provider === 'openai-compatible' && (
                  <div className="space-y-1.5">
                    <label htmlFor="session-base-url" className="block text-xs font-medium text-slate-300">
                      Base URL
                    </label>
                    <input
                      id="session-base-url"
                      type="url"
                      value={baseUrlInput}
                      onChange={(e) => setBaseUrlInput(e.target.value)}
                      placeholder="https://api.openai.com/v1"
                      className="w-full rounded-lg bg-[#0b0f17] border border-white/10 px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* What the key unlocks */}
              <div className="rounded-lg border border-white/[0.06] bg-[#0b0f17]/70 p-3 text-xs text-slate-300 space-y-1">
                <p className="font-semibold text-slate-200">
                  What unlocks while a session key is active:
                </p>
                <p className="text-slate-400">
                  1. <strong className="text-slate-200">AI Extract Nodes</strong> in the Intake rail — turns raw emails or meeting transcripts into structured orbital nodes and links (still staged for your approval).
                </p>
                <p className="text-slate-400">
                  2. <strong className="text-slate-200">AI Check</strong> in the Companion Avatar — generates dynamic plain-English reviews of your selected node or map in the active persona's voice.
                </p>
              </div>

              {/* Status Feedback */}
              {testState.message && (
                <p
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    testState.status === 'error'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      : testState.status === 'ok'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-white/10 bg-white/[0.04] text-slate-300'
                  }`}
                >
                  {testState.message}
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition-colors whitespace-nowrap shrink-0"
                >
                  Save for This Session
                </button>
                <button
                  type="button"
                  disabled={testState.status === 'testing'}
                  onClick={handleTest}
                  className="px-4 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {testState.status === 'testing' ? 'Testing…' : 'Test Connection'}
                </button>
                {(hasActiveKey || apiKeyInput.trim().length > 0) && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="ml-auto px-3.5 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    Clear Key Now
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-6 text-xs leading-relaxed text-slate-300">
              {/* Overview & Orbit Ring Guide */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-semibold text-white">
                  How Atrium Visual Mind-Map Works
                </h3>
                <p>
                  Atrium is a local-first spatial memory cockpit. Raw notes, emails, and JSON/Markdown/JSX blueprints enter staged outer orbits first—nothing commits to your inner <strong className="text-emerald-300">Approved Vault</strong> until you review and click <strong className="text-white">Approve</strong>. All vault records stay in your browser&apos;s <code className="text-slate-200">localStorage</code>, and optional AI features can run via a session-only API key that deletes automatically when you close your browser tab.
                </p>
                <div className="grid sm:grid-cols-2 gap-2 pt-1">
                  <div className="rounded-lg border border-white/[0.07] bg-[#0b0f17] p-2.5">
                    <span className="font-mono text-[11px] font-semibold text-emerald-400">
                      Orbit 01 · Approved Vault
                    </span>
                    <p className="text-slate-400 mt-0.5">
                      Committed decisions and completed milestones linked to <code className="text-slate-200">YOU · VAULT</code>.
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] bg-[#0b0f17] p-2.5">
                    <span className="font-mono text-[11px] font-semibold text-amber-400">
                      Orbit 02 · Pending Approval Gate
                    </span>
                    <p className="text-slate-400 mt-0.5">
                      Urgent, finance, legal, and milestone items waiting for your explicit sign-off.
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] bg-[#0b0f17] p-2.5">
                    <span className="font-mono text-[11px] font-semibold text-violet-400">
                      Orbit 03 · Brainstorm &amp; Intake
                    </span>
                    <p className="text-slate-400 mt-0.5">
                      Exploratory ideas, research notes, and imported blueprint drafts.
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] bg-[#0b0f17] p-2.5">
                    <span className="font-mono text-[11px] font-semibold text-rose-400">
                      Orbit 04 · Quarantined / Denied
                    </span>
                    <p className="text-slate-400 mt-0.5">
                      Declined items retained for audit clarity without writing to your core vault.
                    </p>
                  </div>
                </div>
              </section>

              {/* Interactive Usage Examples */}
              <section className="space-y-3 border-t border-white/[0.08] pt-5">
                <h3 className="text-sm font-semibold text-white">
                  Practical Usage Examples
                </h3>

                <div className="space-y-2 rounded-lg border border-white/[0.07] bg-[#0b0f17] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">
                      Example 1: Multi-Line Tagged Intake (Works 100% Offline)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onLoadExampleIntake(EXAMPLE_INTAKE_NOTES);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-medium whitespace-nowrap shrink-0"
                    >
                      Load into Intake
                    </button>
                  </div>
                  <pre className="overflow-x-auto text-[11px] font-mono text-slate-300 leading-relaxed">
                    {EXAMPLE_INTAKE_NOTES}
                  </pre>
                </div>

                <div className="space-y-2 rounded-lg border border-white/[0.07] bg-[#0b0f17] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">
                      Example 2: Markdown AST Blueprint Import
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onLoadExampleBlueprint(EXAMPLE_MD_BLUEPRINT, 'md');
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 text-[11px] font-medium whitespace-nowrap shrink-0"
                    >
                      Load into Blueprint
                    </button>
                  </div>
                  <pre className="overflow-x-auto text-[11px] font-mono text-slate-300 leading-relaxed">
                    {EXAMPLE_MD_BLUEPRINT}
                  </pre>
                </div>

                <div className="space-y-2 rounded-lg border border-white/[0.07] bg-[#0b0f17] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">
                      Example 3: Unstructured Meeting Transcript (For AI Extract Nodes)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onLoadExampleIntake(EXAMPLE_MEETING_PROSE);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-[11px] font-medium whitespace-nowrap shrink-0"
                    >
                      Load Transcript
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap text-[11px] font-mono text-slate-300 leading-relaxed">
                    {EXAMPLE_MEETING_PROSE}
                  </pre>
                </div>
              </section>

              {/* 4 Recommended Workflows */}
              <section className="space-y-3 border-t border-white/[0.08] pt-5">
                <h3 className="text-sm font-semibold text-white">
                  Recommended Workflows
                </h3>
                <div className="grid gap-3">
                  {WORKFLOWS.map((wf) => (
                    <div
                      key={wf.index}
                      className="rounded-lg border border-white/[0.07] bg-[#0b0f17] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="text-xs font-semibold text-white">
                          {wf.index} {wf.title}
                        </h4>
                        <span className="text-[11px] text-slate-400">
                          Best for: {wf.audience}
                        </span>
                      </div>
                      <ol className="list-decimal list-inside space-y-1 text-slate-300">
                        {wf.steps.map((step, i) => (
                          <li key={i} className="leading-relaxed">
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
