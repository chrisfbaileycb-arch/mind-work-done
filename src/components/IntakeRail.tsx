import React, { useRef, useState } from 'react';
import { CompanionAvatarId } from '../types/mindmap';
import { COMPANION_PERSONAS } from '../utils/companion';

interface IntakeRailProps {
  intakeText: string;
  onChangeIntakeText: (val: string) => void;
  onCreateFromIntake: (raw?: string) => void;
  onAIExtractIntake: () => void;
  isAIExtracting: boolean;
  onFileImport: (content: string, filename: string) => void;
  activeAvatar: CompanionAvatarId;
  onSelectAvatar: (avatar: CompanionAvatarId) => void;
  companionReply: string;
  onAICompanionCheck: () => void;
  isAICompanionLoading: boolean;
  hasSessionApiKey: boolean;
  onOpenSessionKeyModal: () => void;
  voiceEnabled: boolean;
  onToggleVoice: (enabled: boolean) => void;
  onSpeakNow: () => void;
}

const PRESET_TEMPLATES: Record<string, string> = {
  urgent: '[URGENT] Vendor invoice — renew the renewal clause before Friday',
  milestone: '[MILESTONE] Complete spatial vault security audit before Q4 release',
  finance: '[FINANCE] Reconcile annual cloud infrastructure reserve allocation',
  brainstorm: '[BRAINSTORM] Bi-directional Markdown AST graph synchronization',
};

export const IntakeRail: React.FC<IntakeRailProps> = ({
  intakeText,
  onChangeIntakeText,
  onCreateFromIntake,
  onAIExtractIntake,
  isAIExtracting,
  onFileImport,
  activeAvatar,
  onSelectAvatar,
  companionReply,
  onAICompanionCheck,
  isAICompanionLoading,
  hasSessionApiKey,
  onOpenSessionKeyModal,
  voiceEnabled,
  onToggleVoice,
  onSpeakNow,
}) => {
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleInsertPreset = (presetKey: string) => {
    const line = PRESET_TEMPLATES[presetKey];
    if (!line) return;
    const next = intakeText.trim() ? `${intakeText.trim()}\n${line}` : line;
    onChangeIntakeText(next);
  };

  const handleFileRead = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (text.trim()) {
        onFileImport(text, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileRead(file);
    }
  };

  return (
    <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 flex flex-col rounded-xl bg-[#111722]/90 border border-white/[0.08] overflow-y-auto">
      {/* Section Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2.5">
        <span className="text-xs font-semibold tracking-tight text-slate-200">
          Intake Queue · {hasSessionApiKey ? 'Local + AI Key' : 'Local Parse'}
        </span>
        <button
          type="button"
          onClick={onOpenSessionKeyModal}
          className="text-[11px] font-mono text-emerald-400 hover:text-emerald-300 underline-offset-2 hover:underline whitespace-nowrap shrink-0"
          title="Configure an ephemeral front-end API key that deletes when your browser session closes"
        >
          {hasSessionApiKey ? 'Session Key On' : '+ Session Key'}
        </button>
      </div>

      {/* Raw Intake Textarea */}
      <div className="p-3 pb-2">
        <label htmlFor="intake" className="sr-only">
          Paste an email, note or task outline
        </label>
        <textarea
          id="intake"
          rows={5}
          value={intakeText}
          onChange={(e) => onChangeIntakeText(e.target.value)}
          aria-label="Paste an email, note or task outline"
          placeholder={`Paste an email / daily note / task outline…\n[URGENT] vendor invoice — renew the renewal clause before Friday`}
          spellCheck={false}
          className="w-full rounded-lg bg-[#0b0f17] border border-white/[0.08] p-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none resize-none font-mono"
        />
      </div>

      {/* Preset Quick-Insert Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-white/[0.06] px-3 py-2">
        <button
          type="button"
          data-preset="urgent"
          onClick={() => handleInsertPreset('urgent')}
          className="text-[11px] font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors"
        >
          + Urgent
        </button>
        <button
          type="button"
          data-preset="milestone"
          onClick={() => handleInsertPreset('milestone')}
          className="text-[11px] font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-colors"
        >
          + Milestone
        </button>
        <button
          type="button"
          data-preset="finance"
          onClick={() => handleInsertPreset('finance')}
          className="text-[11px] font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 transition-colors"
        >
          + Finance
        </button>
        <button
          type="button"
          data-preset="brainstorm"
          onClick={() => handleInsertPreset('brainstorm')}
          className="text-[11px] font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded bg-violet-500/10 text-violet-300 hover:bg-violet-500/20 transition-colors"
        >
          + Idea
        </button>
      </div>

      {/* File Dropzone */}
      <div
        id="drop"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`mx-3 mb-2.5 flex items-center gap-2.5 rounded-lg border border-dashed px-3 py-2 text-[11px] cursor-pointer transition-colors ${
          isDraggingOver
            ? 'border-emerald-400 bg-emerald-500/10 text-emerald-200'
            : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-300'
        }`}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="shrink-0 text-slate-400"
        >
          <path d="M12 16V4m0 0L8 8m4-4l4 4" />
          <path d="M4 16v3h16v-3" />
        </svg>
        <span className="leading-snug">
          Drop a file here (JSON / MD / TXT), or click to browse local disk
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.md,.markdown,.txt"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileRead(file);
            e.target.value = '';
          }}
        />
      </div>

      {/* Companion Avatar — Plain-English Check */}
      <section id="confirm" className="border-t border-white/[0.08] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-white">
            Companion Avatar
          </p>
          <div className="flex items-center gap-2.5">
            {hasSessionApiKey && (
              <button
                type="button"
                disabled={isAICompanionLoading}
                onClick={onAICompanionCheck}
                className="text-[11px] text-violet-300 hover:text-violet-200 disabled:opacity-50 underline-offset-2 hover:underline whitespace-nowrap shrink-0"
                title="Generate a plain-English check using your session API key"
              >
                {isAICompanionLoading ? 'Checking…' : 'AI Check'}
              </button>
            )}
            <button
              type="button"
              onClick={onSpeakNow}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 underline-offset-2 hover:underline whitespace-nowrap shrink-0"
              title="Speak current confirmation aloud using Web Speech synthesis"
            >
              Speak Aloud
            </button>
          </div>
        </div>

        {/* Persona Switcher */}
        <div className="grid grid-cols-3 gap-1.5" id="avatars">
          {(Object.keys(COMPANION_PERSONAS) as CompanionAvatarId[]).map((id) => {
            const persona = COMPANION_PERSONAS[id];
            const isSelected = activeAvatar === id;
            return (
              <button
                key={id}
                type="button"
                data-avatar={id}
                onClick={() => onSelectAvatar(id)}
                className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 text-center border ${
                  isSelected
                    ? 'bg-violet-500/20 border-violet-400/60 text-white'
                    : 'bg-white/[0.03] border-white/[0.06] text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                {persona.name.split(' ')[0]}
              </button>
            );
          })}
        </div>

        {/* Live Companion Reply Output */}
        <div
          id="companionReply"
          className="min-h-[58px] rounded-lg bg-[#0b0f17] border border-white/[0.06] p-2.5 text-xs leading-relaxed text-slate-200"
        >
          <span className="font-semibold text-violet-300">
            {COMPANION_PERSONAS[activeAvatar].name}:{' '}
          </span>
          {companionReply}
        </div>

        {/* Web Speech API Toggle */}
        <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
          <input
            id="voice"
            type="checkbox"
            checked={voiceEnabled}
            onChange={(e) => onToggleVoice(e.target.checked)}
            className="rounded border-white/20 bg-slate-900 text-emerald-500 focus:ring-emerald-500/40"
          />
          <span>Run plain-English confirmation aloud (Web Speech API)</span>
        </label>
      </section>

      {/* Primary Action Footer */}
      <div className="mt-auto border-t border-white/[0.08] p-3 space-y-2">
        <button
          id="addBtn"
          type="button"
          onClick={() => onCreateFromIntake()}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          Create Node from Intake
        </button>

        {hasSessionApiKey && (
          <button
            type="button"
            disabled={isAIExtracting}
            onClick={onAIExtractIntake}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/40 px-4 py-2 text-xs font-semibold text-violet-200 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isAIExtracting ? 'Extracting Nodes with Session Key…' : 'AI Extract Nodes (Session Key)'}
          </button>
        )}
      </div>
    </aside>
  );
};
