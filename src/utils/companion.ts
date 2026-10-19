import { CompanionAvatarId, MindNode } from '../types/mindmap';

export interface CompanionPersona {
  id: CompanionAvatarId;
  name: string;
  tag: string;
  pitch: number;
  rate: number;
  defaultReply: string;
}

export const COMPANION_PERSONAS: Record<CompanionAvatarId, CompanionPersona> = {
  robot: {
    id: 'robot',
    name: 'Robot Verifier',
    tag: 'Deterministic Gate',
    pitch: 0.92,
    rate: 1.04,
    defaultReply:
      "I checked the map. Select any pending node or click 'Approve' and I'll log the write locally — no writes happen until you confirm.",
  },
  'stuffed-animal': {
    id: 'stuffed-animal',
    name: 'Bear Companion',
    tag: 'Privacy First',
    pitch: 1.12,
    rate: 0.96,
    defaultReply:
      'That fits right in with your approved items. Your vault is private on this device, so nothing here goes anywhere else.',
  },
  grandma: {
    id: 'grandma',
    name: 'Grandma Advisor',
    tag: 'Plain English',
    pitch: 0.98,
    rate: 0.92,
    defaultReply:
      'Good question — let me look at the map: items in amber are waiting on your say-so. Approve what matters today and leave the rest quiet.',
  },
};

export function buildCompanionMessage(
  avatar: CompanionAvatarId,
  selectedNode: MindNode | null,
  intakeDraft: string,
  stats: { total: number; pending: number; approved: number; denied: number }
): string {
  const draftTrimmed = intakeDraft.trim();

  if (selectedNode) {
    const stageText =
      selectedNode.stage === 'approved'
        ? 'already approved in your local vault'
        : selectedNode.stage === 'denied'
        ? 'quarantined in the denied ring (no vault write occurred)'
        : selectedNode.stage === 'active'
        ? 'currently open for live editing'
        : 'sitting in intake awaiting your approval decision';

    if (avatar === 'robot') {
      return `Node "${selectedNode.label}" [${selectedNode.type}] is ${stageText}. Vault tally: ${stats.approved} approved, ${stats.pending} pending gate review.`;
    }
    if (avatar === 'stuffed-animal') {
      return `"${selectedNode.label}" is safe right here and ${stageText}. Everything stays inside your browser's local storage.`;
    }
    return `Looking at "${selectedNode.label}" — it is ${stageText}. ${
      selectedNode.stage === 'approved'
        ? 'You already signed off on this one, so it is settled.'
        : 'Take a quick look at the wording; if it looks right, press Approve.'
    }`;
  }

  if (draftTrimmed.length > 0) {
    const lineCount = draftTrimmed.split('\n').filter((l) => l.trim().length > 0).length;
    if (avatar === 'robot') {
      return `Ready to parse ${lineCount} raw intake line${lineCount === 1 ? '' : 's'} into staged orbital nodes. Nothing commits to the approved vault ring until you verify.`;
    }
    if (avatar === 'stuffed-animal') {
      return `I see ${lineCount} new note${lineCount === 1 ? '' : 's'} ready to land on the map. We will place them gently in the intake ring first.`;
    }
    return `You have ${lineCount} note${lineCount === 1 ? '' : 's'} typed up. Put them on the map first so we can see them clearly before approving anything.`;
  }

  return COMPANION_PERSONAS[avatar].defaultReply;
}

export function speakPlainEnglishConfirmation(text: string, avatar: CompanionAvatarId, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const persona = COMPANION_PERSONAS[avatar];
    utterance.pitch = persona.pitch;
    utterance.rate = persona.rate;
    utterance.lang = 'en-US';
    window.speechSynthesis.speak(utterance);
  } catch {
    // Web Speech API may be restricted in headless/muted environments; fail silently
  }
}
