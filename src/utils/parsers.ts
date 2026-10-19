import { MindEdge, MindNode, NodeRole, NodeStage } from '../types/mindmap';

export interface ParsedIntakeItem {
  type: string;
  label: string;
  role: NodeRole;
  stage: NodeStage;
  notes?: string;
}

export function generateId(prefix = 'n'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function inferRoleFromType(rawType: string): { role: NodeRole; stage: NodeStage } {
  const upper = rawType.toUpperCase().trim();
  if (['URGENT', 'FINANCE', 'LEGAL', 'SECURITY', 'APPROVAL', 'R:REVENUE_ENGINE'].includes(upper)) {
    return { role: 'approval', stage: 'intake' };
  }
  if (['DONE', 'APPROVED', 'COMPLETE', 'SHIPPED'].includes(upper)) {
    return { role: 'done', stage: 'approved' };
  }
  if (['MILESTONE', 'GOAL', 'OKR', 'RELEASE'].includes(upper)) {
    return { role: 'approval', stage: 'intake' };
  }
  if (['BRAINSTORM', 'IDEA', 'RESEARCH', 'EXPLORE', 'CONCEPT'].includes(upper)) {
    return { role: 'brainstorm', stage: 'intake' };
  }
  return { role: 'brainstorm', stage: 'intake' };
}

/**
 * Parses raw multi-line intake notes, emails, or JSON snippets into structured nodes.
 */
export function parseIntakeText(raw: string): ParsedIntakeItem[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Check if user pasted JSON directly into intake box
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      const bp = parseBlueprintInput(trimmed, 'json');
      if (bp.nodes.length > 0) {
        return bp.nodes.map((n) => ({
          type: n.type,
          label: n.label,
          role: n.role,
          stage: n.stage,
          notes: n.notes,
        }));
      }
    } catch {
      // Fall back to line-by-line parsing
    }
  }

  const lines = trimmed.replace(/\r/g, '').split('\n');
  const results: ParsedIntakeItem[] = [];

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;

    // Strip leading bullet markers (-, *, 1.)
    line = line.replace(/^([-*•]|\d+\.)\s+/, '');

    // Check for markdown checkbox: [x] or [ ]
    const checkboxMatch = line.match(/^\[([xX ])\]\s+(.*)$/);
    if (checkboxMatch) {
      const isDone = checkboxMatch[1].toLowerCase() === 'x';
      const label = checkboxMatch[2].trim();
      if (label) {
        results.push({
          type: isDone ? 'DONE' : 'TASK',
          label,
          role: isDone ? 'done' : 'approval',
          stage: isDone ? 'approved' : 'intake',
        });
      }
      continue;
    }

    // Check for bracket tag: [URGENT], [MILESTONE], [FINANCE], etc.
    const tagMatch = line.match(/^\[([A-Za-z0-9_:-]+)\]\s*(.*)$/);
    if (tagMatch) {
      const rawType = tagMatch[1].toUpperCase();
      const body = tagMatch[2].trim();
      if (!body) continue;

      const [labelPart, ...noteParts] = body.split(/\s+—\s+|\s+--\s+|\s+:\s+/);
      const { role, stage } = inferRoleFromType(rawType);
      results.push({
        type: rawType,
        label: body.length <= 64 ? body : labelPart.trim(),
        role,
        stage,
        notes: noteParts.length > 0 ? noteParts.join(' — ').trim() : undefined,
      });
      continue;
    }

    // Check for Email headers like "Subject: ..."
    const subjectMatch = line.match(/^(Subject|Re|Fwd):\s*(.+)$/i);
    if (subjectMatch) {
      const label = subjectMatch[2].trim();
      results.push({
        type: 'EMAIL',
        label,
        role: 'approval',
        stage: 'intake',
        notes: `Imported from email header (${subjectMatch[1]})`,
      });
      continue;
    }

    // Default plain line
    results.push({
      type: 'INTAKE',
      label: line,
      role: line.toLowerCase().includes('urgent') || line.toLowerCase().includes('invoice') || line.toLowerCase().includes('approve')
        ? 'approval'
        : 'brainstorm',
      stage: 'intake',
    });
  }

  return results;
}

export interface BlueprintParseResult {
  blueprintName: string;
  formatDetected: 'json' | 'md' | 'jsx';
  nodes: MindNode[];
  edges: MindEdge[];
}

/**
 * Parses JSON workflow manifests, Markdown AST outlines, or JSX component snippets into MindNodes and MindEdges.
 */
export function parseBlueprintInput(raw: string, preferredKind: 'auto' | 'json' | 'md' | 'jsx' = 'auto'): BlueprintParseResult {
  const src = raw.trim();
  const now = new Date().toISOString();

  if (!src) {
    return { blueprintName: 'Empty Blueprint', formatDetected: 'json', nodes: [], edges: [] };
  }

  // Determine format if auto
  let kind: 'json' | 'md' | 'jsx' = preferredKind === 'auto' ? 'json' : preferredKind;
  if (preferredKind === 'auto') {
    if (src.startsWith('{') || src.startsWith('[')) {
      kind = 'json';
    } else if (src.startsWith('<') && src.includes('>')) {
      kind = 'jsx';
    } else {
      kind = 'md';
    }
  }

  if (kind === 'json') {
    try {
      const data = JSON.parse(src);
      const nodes: MindNode[] = [];
      const edges: MindEdge[] = [];
      const blueprintName = data?.name || data?.title || 'JSON Workflow Manifest';

      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data?.nodes)
        ? data.nodes
        : Array.isArray(data?.items)
        ? data.items
        : [];

      const roleMap = new Map<string, string>(); // role/id -> generated node id

      rawList.forEach((item: Record<string, unknown>, idx: number) => {
        const id = typeof item.id === 'string' && item.id ? item.id : generateId(`bp-${idx}`);
        const rawRole = String(item.role || item.type || 'intake');
        const label = String(item.label || item.name || item.title || `Blueprint Node ${idx + 1}`);
        const notes = typeof item.notes === 'string' ? item.notes : typeof item.description === 'string' ? item.description : `Role: ${rawRole}`;

        const isApproval =
          rawRole.startsWith('R:') ||
          rawRole.toLowerCase().includes('approval') ||
          rawRole.toLowerCase().includes('revenue') ||
          rawRole.toLowerCase().includes('urgent') ||
          rawRole.toLowerCase().includes('finance');

        const role: NodeRole =
          rawRole === 'done' || item.stage === 'approved'
            ? 'done'
            : isApproval
            ? 'approval'
            : 'brainstorm';

        nodes.push({
          id,
          label,
          type: rawRole.toUpperCase().replace(/^R:/, ''),
          role,
          stage: 'intake',
          notes,
          createdAt: now,
          updatedAt: now,
          source: 'blueprint',
        });

        roleMap.set(rawRole, id);
        if (typeof item.id === 'string') roleMap.set(item.id, id);
      });

      // Parse explicit edges if provided, otherwise chain sequential nodes
      if (Array.isArray(data?.edges)) {
        data.edges.forEach((e: Record<string, unknown>, idx: number) => {
          const fromKey = String(e.from || e.source || '');
          const toKey = String(e.to || e.target || '');
          const fromId = roleMap.get(fromKey) || fromKey;
          const toId = roleMap.get(toKey) || toKey;
          if (fromId && toId) {
            edges.push({
              id: generateId(`e-bp-${idx}`),
              from: fromId,
              to: toId,
              label: typeof e.label === 'string' ? e.label : 'blueprint',
            });
          }
        });
      } else if (nodes.length > 1) {
        for (let i = 1; i < nodes.length; i++) {
          edges.push({
            id: generateId(`e-bp-${i}`),
            from: nodes[i - 1].id,
            to: nodes[i].id,
            label: 'flow',
          });
        }
      }

      return { blueprintName, formatDetected: 'json', nodes, edges };
    } catch {
      // If JSON parse failed and user clicked MD or auto, fall through to Markdown AST parser
      if (preferredKind === 'json') {
        throw new Error('Invalid JSON syntax in blueprint snippet. Check brackets and quotes.');
      }
    }
  }

  if (kind === 'jsx') {
    // Parse JSX tags like <Node role="R:auth" label="OAuth Gate" />
    const tagRegex = /<([A-Za-z0-9_.-]+)([^>]*)\/?>/g;
    const nodes: MindNode[] = [];
    const edges: MindEdge[] = [];
    let match: RegExpExecArray | null;
    let idx = 0;

    while ((match = tagRegex.exec(src)) !== null) {
      const tagName = match[1];
      if (tagName.startsWith('/')) continue;
      const attrs = match[2] || '';
      const labelMatch = attrs.match(/(?:label|name|title)=["']([^"']+)["']/i);
      const roleMatch = attrs.match(/(?:role|type|stage)=["']([^"']+)["']/i);

      const label = labelMatch ? labelMatch[1] : `${tagName} Component`;
      const rawRole = roleMatch ? roleMatch[1] : tagName.toUpperCase();
      const { role } = inferRoleFromType(rawRole);

      const node: MindNode = {
        id: generateId(`jsx-${idx++}`),
        label,
        type: rawRole.toUpperCase(),
        role,
        stage: 'intake',
        notes: `Extracted from JSX <${tagName}> element`,
        createdAt: now,
        updatedAt: now,
        source: 'blueprint',
      };
      nodes.push(node);
    }

    for (let i = 1; i < nodes.length; i++) {
      edges.push({
        id: generateId(`e-jsx-${i}`),
        from: nodes[i - 1].id,
        to: nodes[i].id,
        label: 'child',
      });
    }

    return {
      blueprintName: 'JSX Component Blueprint',
      formatDetected: 'jsx',
      nodes,
      edges,
    };
  }

  // Markdown AST parser: headings become cluster hubs, bullet points become child nodes
  const lines = src.replace(/\r/g, '').split('\n');
  const nodes: MindNode[] = [];
  const edges: MindEdge[] = [];
  let currentHeadingNode: MindNode | null = null;
  let blueprintName = 'Markdown AST Blueprint';

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) return;

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      if (level === 1 && blueprintName === 'Markdown AST Blueprint') {
        blueprintName = text;
      }
      const { role } = inferRoleFromType(text);
      const headingNode: MindNode = {
        id: generateId(`md-h-${idx}`),
        label: text,
        type: `H${level}`,
        role: level <= 2 ? 'approval' : role,
        stage: 'intake',
        notes: `Markdown AST Heading (Level ${level})`,
        createdAt: now,
        updatedAt: now,
        source: 'blueprint',
      };
      nodes.push(headingNode);
      if (currentHeadingNode && level > 2) {
        edges.push({
          id: generateId(`e-md-${idx}`),
          from: currentHeadingNode.id,
          to: headingNode.id,
          label: 'section',
        });
      }
      currentHeadingNode = headingNode;
      return;
    }

    const bulletMatch = line.match(/^([-*•]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      let itemText = bulletMatch[2].trim();
      let itemType = currentHeadingNode ? currentHeadingNode.label.toUpperCase().slice(0, 12) : 'AST_NODE';

      const tagMatch = itemText.match(/^\[([A-Za-z0-9_:-]+)\]\s*(.+)$/);
      if (tagMatch) {
        itemType = tagMatch[1].toUpperCase();
        itemText = tagMatch[2].trim();
      }

      const { role } = inferRoleFromType(itemType);
      const itemNode: MindNode = {
        id: generateId(`md-li-${idx}`),
        label: itemText,
        type: itemType,
        role,
        stage: 'intake',
        notes: currentHeadingNode ? `Under section: ${currentHeadingNode.label}` : 'Markdown AST node',
        createdAt: now,
        updatedAt: now,
        source: 'blueprint',
      };
      nodes.push(itemNode);

      if (currentHeadingNode) {
        edges.push({
          id: generateId(`e-md-li-${idx}`),
          from: currentHeadingNode.id,
          to: itemNode.id,
          label: 'ast-child',
        });
      }
    }
  });

  return {
    blueprintName,
    formatDetected: 'md',
    nodes,
    edges,
  };
}

export const SAMPLE_BLUEPRINTS: Record<'json' | 'md' | 'jsx', string> = {
  json: JSON.stringify(
    {
      name: 'quarterly-revenue-engine',
      type: 'JSON',
      nodes: [
        { id: 'rev-core', role: 'R:revenue_engine', label: 'Revenue Engine v2', notes: 'Primary billing & metering core' },
        { id: 'rev-usage', role: 'FINANCE', label: 'Usage Metering Aggregator', notes: 'Hourly rollup of active seats' },
        { id: 'rev-dunning', role: 'URGENT', label: 'Automated Invoice Recovery', notes: 'Retry failed ACH/card webhooks' },
      ],
      edges: [
        { from: 'rev-core', to: 'rev-usage', label: 'meters' },
        { from: 'rev-core', to: 'rev-dunning', label: 'recovers' },
      ],
    },
    null,
    2
  ),
  md: `### Q4 Launch Readiness
- [URGENT] Finalize SOC2 penetration test remediation
- [MILESTONE] Freeze public REST schema v2.4

### Spatial Vault Capabilities
- [BRAINSTORM] Offline IndexedDB binary snapshot export
- [FINANCE] Benchmark zero-egress storage cost savings`,
  jsx: `<Workflow name="incident-response">
  <Stage role="URGENT" label="PagerDuty Severity-1 Triage" />
  <Stage role="MILESTONE" label="Customer Status Page Broadcast" />
  <Stage role="BRAINSTORM" label="Blameless Postmortem Synthesis" />
</Workflow>`,
};
