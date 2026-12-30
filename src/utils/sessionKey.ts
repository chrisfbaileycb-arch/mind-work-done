import { CompanionAvatarId, MindEdge, MindNode, NodeRole, NodeStage } from '../types/mindmap';
import { COMPANION_PERSONAS } from './companion';
import { generateId, inferRoleFromType } from './parsers';

export type ApiProvider = 'gemini' | 'openai-compatible';

export interface SessionKeyConfig {
  provider: ApiProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

const SESSION_STORAGE_KEY = 'atrium-session-api-key-v1';

export const DEFAULT_SESSION_CONFIG: SessionKeyConfig = {
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-helium',
  baseUrl: 'https://api.openai.com/v1',
};

/**
 * Reads the ephemeral session API key strictly from sessionStorage.
 * Never touches localStorage so the key is deleted automatically when the browser session/tab closes.
 */
export function loadSessionKeyConfig(): SessionKeyConfig {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SESSION_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      provider: parsed.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' && parsed.model.trim()
        ? parsed.model.trim()
        : parsed.provider === 'openai-compatible'
        ? 'gpt-4o-mini'
        : 'gemini-helium',
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
          ? parsed.baseUrl.trim()
          : DEFAULT_SESSION_CONFIG.baseUrl,
    };
  } catch {
    return { ...DEFAULT_SESSION_CONFIG };
  }
}

export function saveSessionKeyConfig(config: SessionKeyConfig): void {
  try {
    if (!config.apiKey.trim()) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function clearSessionKeyConfig(): void {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

async function callProviderText(
  config: SessionKeyConfig,
  systemInstruction: string,
  userPrompt: string,
  expectJson = false
): Promise<string> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error('No session API key is configured. Open Guide & Key to enter one for this session.');
  }

  if (config.provider === 'gemini') {
    const modelId = encodeURIComponent(config.model.trim() || 'gemini-helium');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`;

    const body: Record<string, unknown> = {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
    };

    if (expectJson) {
      body.generationConfig = {
        responseMimeType: 'application/json',
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        detail = errJson?.error?.message || detail;
      } catch {
        // Use HTTP status
      }
      throw new Error(`Gemini API error: ${detail}`);
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts.map((p: { text?: string }) => p.text || '').join('').trim()
      : '';

    if (!text) {
      throw new Error('Gemini returned an empty response.');
    }
    return text;
  }

  // OpenAI-compatible provider
  const base = (config.baseUrl || DEFAULT_SESSION_CONFIG.baseUrl).replace(/\/+$/, '');
  const url = `${base}/chat/completions`;
  const payload: Record<string, unknown> = {
    model: config.model.trim() || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: userPrompt },
    ],
  };

  if (expectJson) {
    payload.response_format = { type: 'json_object' };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message || detail;
    } catch {
      // Use HTTP status
    }
    throw new Error(`API error: ${detail}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim() || '';
  if (!text) {
    throw new Error('Provider returned an empty response.');
  }
  return text;
}

function extractJsonBlock(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return raw.slice(firstBrace, lastBrace + 1);
  }
  return raw.trim();
}

export async function testSessionApiKey(config: SessionKeyConfig): Promise<string> {
  const reply = await callProviderText(
    config,
    'Reply with a concise 1-sentence confirmation that the connection works.',
    'Confirm connection for Atrium Visual Mind-Map.',
    false
  );
  return reply;
}

export async function aiExtractIntakeNodes(
  config: SessionKeyConfig,
  rawText: string
): Promise<{ nodes: MindNode[]; edges: MindEdge[]; summary: string }> {
  const systemInstruction = `You extract structured mind-map nodes and relationships from raw emails, notes, or transcripts for Atrium Visual Mind-Map.
Return strictly valid JSON with this exact shape:
{
  "summary": "1-sentence plain-English summary of what was extracted",
  "nodes": [
    {
      "key": "short_id_1",
      "label": "Concise actionable node title (max 56 chars)",
      "type": "URGENT | FINANCE | MILESTONE | BRAINSTORM | EMAIL | TASK",
      "role": "approval | brainstorm",
      "notes": "1-2 sentences of key context, deadlines, or owners from the source text"
    }
  ],
  "edges": [
    { "from": "short_id_1", "to": "short_id_2", "label": "short relationship verb" }
  ]
}
Use role "approval" for urgent, financial, legal, compliance, or milestone decisions; use "brainstorm" for ideas and exploratory notes. Extract between 1 and 8 high-signal nodes.`;

  const rawOutput = await callProviderText(config, systemInstruction, rawText, true);
  const parsed = JSON.parse(extractJsonBlock(rawOutput));

  const rawNodes = Array.isArray(parsed?.nodes) ? parsed.nodes : [];
  if (rawNodes.length === 0) {
    throw new Error('The AI response did not contain any extractable nodes.');
  }

  const now = new Date().toISOString();
  const keyToId = new Map<string, string>();
  const nodes: MindNode[] = rawNodes.map((item: Record<string, unknown>, idx: number) => {
    const id = generateId(`ai-${idx}`);
    const key = typeof item.key === 'string' && item.key ? item.key : `k-${idx}`;
    keyToId.set(key, id);

    const type = String(item.type || 'INTAKE').toUpperCase().slice(0, 16);
    const inferred = inferRoleFromType(type);
    const role: NodeRole =
      item.role === 'approval' || item.role === 'brainstorm'
        ? item.role
        : inferred.role;
    const stage: NodeStage = 'intake'; // Always stage in intake so user approves every vault write

    return {
      id,
      label: String(item.label || `Extracted Node ${idx + 1}`).trim(),
      type,
      role,
      stage,
      notes: typeof item.notes === 'string' ? item.notes.trim() : undefined,
      createdAt: now,
      updatedAt: now,
      source: 'intake',
    };
  });

  const edges: MindEdge[] = [];
  if (Array.isArray(parsed?.edges)) {
    parsed.edges.forEach((e: Record<string, unknown>, idx: number) => {
      const fromId = keyToId.get(String(e.from || ''));
      const toId = keyToId.get(String(e.to || ''));
      if (fromId && toId && fromId !== toId) {
        edges.push({
          id: generateId(`e-ai-${idx}`),
          from: fromId,
          to: toId,
          label: typeof e.label === 'string' ? e.label.slice(0, 20) : 'related',
        });
      }
    });
  }

  return {
    nodes,
    edges,
    summary:
      typeof parsed?.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : `Extracted ${nodes.length} staged node${nodes.length > 1 ? 's' : ''} via AI.`,
  };
}

export async function aiCompanionReview(
  config: SessionKeyConfig,
  avatar: CompanionAvatarId,
  selectedNode: MindNode | null,
  allNodes: MindNode[],
  intakeDraft: string
): Promise<string> {
  const persona = COMPANION_PERSONAS[avatar];
  const voiceGuidance =
    avatar === 'robot'
      ? 'Speak concisely, analytically, and deterministically like a careful verification robot.'
      : avatar === 'stuffed-animal'
      ? 'Speak warmly, calmly, and reassuringly while emphasizing privacy and clarity.'
      : 'Speak like a sharp, practical, plain-English advisor who cuts through jargon.';

  const systemInstruction = `You are ${persona.name} inside Atrium Visual Mind-Map, a local-first spatial memory cockpit where users approve or deny items before committing them to their vault. ${voiceGuidance} Keep your reply to 2 short plain-English sentences (under 45 words) suitable to be read aloud.`;

  const contextSummary = selectedNode
    ? `Selected node: "${selectedNode.label}" [type=${selectedNode.type}, stage=${selectedNode.stage}, notes="${selectedNode.notes || 'none'}"]. Total map nodes: ${allNodes.length}.`
    : `No node selected. Total map nodes: ${allNodes.length} (${allNodes.filter((n) => n.stage === 'approved').length} approved, ${allNodes.filter((n) => n.stage === 'intake').length} awaiting approval). Current intake draft: "${intakeDraft.slice(0, 240)}".`;

  return callProviderText(
    config,
    systemInstruction,
    `Give a brief plain-English confirmation or recommendation for the user based on this state:\n${contextSummary}`,
    false
  );
}
