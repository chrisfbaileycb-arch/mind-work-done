export type NodeStage = 'intake' | 'active' | 'approved' | 'denied';

export type NodeRole = 'done' | 'brainstorm' | 'approval' | 'intake' | 'vault';

export type CompanionAvatarId = 'robot' | 'stuffed-animal' | 'grandma';

export interface MindNode {
  id: string;
  label: string;
  type: string; // e.g. 'URGENT', 'MILESTONE', 'FINANCE', 'BRAINSTORM', 'BLUEPRINT', 'INTAKE'
  role: NodeRole;
  stage: NodeStage;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  customX?: number;
  customY?: number;
  source?: 'intake' | 'blueprint' | 'seed' | 'manual';
}

export interface MindEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: 'intake' | 'approve' | 'deny' | 'edit' | 'blueprint' | 'delete' | 'reset' | 'link';
  summary: string;
  nodeIds: string[];
}

export interface VaultSnapshot {
  nodes: MindNode[];
  edges: MindEdge[];
  auditLog: AuditLogEntry[];
}

export const RING_COLORS: Record<string, string> = {
  done: '#22c55e',       // Emerald
  approved: '#22c55e',   // Emerald
  brainstorm: '#a78bfa', // Violet
  intake: '#38bdf8',     // Sky Cyan
  approval: '#fbbf24',   // Amber
  active: '#f8fafc',     // Crisp White
  denied: '#f43f5e',     // Rose
  vault: '#10b981',      // Vault Core Emerald
};

export const INITIAL_SEED_SNAPSHOT: VaultSnapshot = {
  nodes: [
    {
      id: 'n-seed-1',
      label: 'Vendor invoice — renew clause before Friday',
      type: 'URGENT',
      role: 'approval',
      stage: 'intake',
      notes: 'Counterparty legal requested 30-day notice window amendment on MSA Section 4.2 before Friday 5 PM.',
      createdAt: '2026-10-13T09:15:00Z',
      updatedAt: '2026-10-13T09:15:00Z',
      source: 'seed',
    },
    {
      id: 'n-seed-2',
      label: 'Q4 Revenue Engine Architecture',
      type: 'MILESTONE',
      role: 'done',
      stage: 'approved',
      notes: 'Approved annual recurring revenue telemetry pipeline and self-serve checkout tiering.',
      createdAt: '2026-10-12T14:20:00Z',
      updatedAt: '2026-10-13T08:00:00Z',
      source: 'seed',
    },
    {
      id: 'n-seed-3',
      label: 'Zero-Knowledge Local Vault Sync',
      type: 'MILESTONE',
      role: 'done',
      stage: 'approved',
      notes: 'Deterministic localStorage persistence verified; zero external network writes.',
      createdAt: '2026-10-12T16:40:00Z',
      updatedAt: '2026-10-12T18:10:00Z',
      source: 'seed',
    },
    {
      id: 'n-seed-4',
      label: 'Audit Q3 Cloud Compute Spend',
      type: 'FINANCE',
      role: 'approval',
      stage: 'intake',
      notes: 'Compare reserved instance utilization in us-east5 against burst GPU allocation.',
      createdAt: '2026-10-13T10:05:00Z',
      updatedAt: '2026-10-13T10:05:00Z',
      source: 'seed',
    },
    {
      id: 'n-seed-5',
      label: 'Spatial Voice Graph Traversal',
      type: 'BRAINSTORM',
      role: 'brainstorm',
      stage: 'intake',
      notes: 'Explore spoken natural-language commands paired with Web Speech synthesis feedback.',
      createdAt: '2026-10-13T11:30:00Z',
      updatedAt: '2026-10-13T11:30:00Z',
      source: 'seed',
    },
    {
      id: 'n-seed-6',
      label: 'Markdown AST Blueprint Importer',
      type: 'BRAINSTORM',
      role: 'brainstorm',
      stage: 'intake',
      notes: 'Map h2/h3 headings to role clusters and bullet items to orbital child nodes.',
      createdAt: '2026-10-13T12:10:00Z',
      updatedAt: '2026-10-13T12:10:00Z',
      source: 'seed',
    },
    {
      id: 'n-seed-7',
      label: 'Series A Data Room Index',
      type: 'FINANCE',
      role: 'done',
      stage: 'approved',
      notes: 'Cap table, audited P&L, and SOC2 Type II attestation organized in local vault.',
      createdAt: '2026-10-11T15:00:00Z',
      updatedAt: '2026-10-12T09:00:00Z',
      source: 'seed',
    },
    {
      id: 'n-seed-8',
      label: 'Deprecated Third-Party Telemetry SDK',
      type: 'URGENT',
      role: 'approval',
      stage: 'denied',
      notes: 'Denied vault write: violates zero-outbound-network privacy invariant.',
      createdAt: '2026-10-11T11:00:00Z',
      updatedAt: '2026-10-11T11:45:00Z',
      source: 'seed',
    },
  ],
  edges: [
    { id: 'e-seed-1', from: 'vault-core', to: 'n-seed-2', label: 'approved' },
    { id: 'e-seed-2', from: 'vault-core', to: 'n-seed-3', label: 'approved' },
    { id: 'e-seed-3', from: 'vault-core', to: 'n-seed-7', label: 'approved' },
    { id: 'e-seed-4', from: 'n-seed-2', to: 'n-seed-4', label: 'cost review' },
    { id: 'e-seed-5', from: 'n-seed-3', to: 'n-seed-5', label: 'extension' },
    { id: 'e-seed-6', from: 'n-seed-5', to: 'n-seed-6', label: 'pipeline' },
    { id: 'e-seed-7', from: 'n-seed-7', to: 'n-seed-1', label: 'legal gate' },
  ],
  auditLog: [
    {
      id: 'log-1',
      timestamp: '2026-10-13T09:15:00Z',
      action: 'intake',
      summary: 'Initialized local spatial memory vault with 8 baseline nodes across 4 orbital rings.',
      nodeIds: ['n-seed-1', 'n-seed-2', 'n-seed-3', 'n-seed-4', 'n-seed-5', 'n-seed-6', 'n-seed-7', 'n-seed-8'],
    },
    {
      id: 'log-2',
      timestamp: '2026-10-13T09:16:00Z',
      action: 'approve',
      summary: 'Approved "Q4 Revenue Engine Architecture" and "Zero-Knowledge Local Vault Sync" into core vault.',
      nodeIds: ['n-seed-2', 'n-seed-3'],
    },
    {
      id: 'log-3',
      timestamp: '2026-10-13T09:17:00Z',
      action: 'deny',
      summary: 'Denied "Deprecated Third-Party Telemetry SDK" — nothing written to vault.',
      nodeIds: ['n-seed-8'],
    },
  ],
};
