# Atrium Visual Mind-Map — Spatial Memory Cockpit

Atrium Visual Mind-Map is a local-first Progressive Web App (PWA) that turns raw notes, emails, meeting transcripts, and JSON/Markdown/JSX blueprints into an interactive **orbital graph**. Every incoming item lands in a staged orbit first—nothing enters your **Approved Vault** until you explicitly review and click **Approve**.

---

## Core Concepts & Orbital Topology

All nodes orbit a central anchor (`YOU · VAULT`) across four deterministic rings:

| Orbit | Semantic Color | Purpose |
| :--- | :--- | :--- |
| **Orbit 01 · Approved Vault** | Emerald (`#22c55e`) | Committed decisions, completed milestones, and verified records logged in your local vault. |
| **Orbit 02 · Pending Approval Gate** | Amber (`#fbbf24`) | High-priority tasks (`[URGENT]`, `[FINANCE]`, `[MILESTONE]`, legal/security items) awaiting explicit sign-off. |
| **Orbit 03 · Brainstorm & Intake** | Violet (`#a78bfa`) | Ideas, research threads, and early drafts staged for spatial exploration. |
| **Orbit 04 · Quarantined / Denied** | Rose (`#f43f5e`) | Rejected proposals kept visible for auditability without writing to your core vault. |

---

## Getting Started

### Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in any modern browser.

### Install as a Standalone PWA
- **Desktop (Chrome / Edge)**: Click **Install App** in the top bar (or use the browser address bar install icon).
- **iOS Safari**: Tap **Install on iOS** in the top bar, or tap **Share → Add to Home Screen**.

### Privacy & Storage Model
- **Mind-Map Vault**: Persisted deterministically in your browser's `localStorage` (`atrium-mindmap-v1`). Nothing leaves your device unless you opt into the Session API Key feature below.
- **Audit Trail & Backups**: Open **Vault Ledger** (or **Audit & Export Vault**) to inspect chronological decisions, download a full JSON snapshot, or restore a previous backup.

---

## Operating with a Front-End Session API Key (Optional BYOK)

Atrium works 100% offline with its built-in deterministic parser and local companion rules. If you want AI-powered note extraction and dynamic companion commentary, you can enter your own API key directly in the browser:

1. Click **Guide & Key** in the top bar (or **Add Session Key** in the Intake rail) and select the **Session API Key** tab.
2. Choose a provider:
   - **Gemini** (default model: `gemini-helium`, or any valid Gemini model ID)
   - **OpenAI-Compatible** (works with OpenAI, OpenRouter, or a local Ollama/vLLM endpoint)
3. Paste your API key and click **Save for This Session**.
4. Once active, two AI controls unlock in the Intake rail:
   - **AI Extract Nodes**: Sends unstructured emails, prose, or meeting transcripts to your chosen model and returns structured nodes, tags, notes, and relationship edges—staged in Intake so you still approve every write.
   - **AI Companion Check**: Generates a contextual plain-English verification of your selected node or current map in the active persona's voice (Robot Verifier, Bear Companion, or Grandma Advisor).

### Session-Only Lifecycle & Security Notice
- **Auto-Deletes on Close**: Your API key is stored strictly in **`sessionStorage`** (never in `localStorage`, cookies, or exported vault JSON files). Closing the browser tab or window automatically deletes the key. You can also wipe it immediately at any time via **Clear Key Now**.
- **Client-Side Security Note**: Because this is a pure front-end PWA, requests made with a front-end API key are sent directly from your browser over HTTPS to the provider endpoint. Only use a scoped/rate-limited personal key and avoid entering keys on shared or public computers.

---

## Examples of How to Use Atrium

### Example 1: Tagged Raw Intake Notes
Paste multi-line notes or copied emails into the left **Intake Queue** and click **Create Node from Intake**:
```text
[URGENT] Vendor MSA Section 4.2 — verify 30-day renewal notice before Friday
[FINANCE] Compare Q4 reserved compute spend vs on-demand burst
[MILESTONE] Freeze v2.4 schema and publish migration notes
[BRAINSTORM] Keyboard-first orbital navigation shortcuts
```
Atrium parses tags automatically, assigns each item to the matching orbital ring, and reads a plain-English summary aloud if Web Speech is enabled.

### Example 2: Importing a JSON Workflow Manifest
Paste a structured JSON graph into the right **Blueprint & Snippet Importer** and click **Render Blueprint onto Map**:
```json
{
  "name": "quarterly-revenue-engine",
  "type": "JSON",
  "nodes": [
    { "id": "rev-core", "role": "R:revenue_engine", "label": "Revenue Engine v2", "notes": "Primary billing core" },
    { "id": "rev-usage", "role": "FINANCE", "label": "Usage Metering", "notes": "Hourly seat rollup" },
    { "id": "rev-dunning", "role": "URGENT", "label": "Invoice Recovery", "notes": "Retry failed webhooks" }
  ],
  "edges": [
    { "from": "rev-core", "to": "rev-usage", "label": "meters" },
    { "from": "rev-core", "to": "rev-dunning", "label": "recovers" }
  ]
}
```

### Example 3: Importing a Markdown AST Outline
Paste headings and bullet lists (or drag-and-drop any `.md` / `.json` / `.txt` file onto the Intake dropzone):
```markdown
### Q4 Launch Readiness
- [URGENT] Complete penetration test remediation
- [MILESTONE] Cut production release candidate

### Spatial Vault Roadmap
- [BRAINSTORM] Offline encrypted archive export
- [FINANCE] Benchmark storage overhead
```
Headings become cluster hubs and bullet items become linked child nodes.

### Example 4: Spatial Editing, Linking & Approval Gates
- **Click any node** to inspect its label, tag, orbital family, and context notes in the **Selected Node Inspector**.
- **Drag any node** anywhere on the canvas to arrange custom spatial clusters; click **Snap to Orbits** whenever you want to restore deterministic rings.
- **Link nodes** using the inspector's **Link to another node** dropdown to visualize dependencies.
- **Approve or Deny** directly on the selected node (or in the inspector). Press `Ctrl+Z` / `Ctrl+Shift+Z` to undo or redo any change.

---

## Recommended Workflows

### 1. Morning Inbox-to-Orbit Triage (10-Minute Daily Ritual)
- **Best for**: Founders, executives, and operators drowning in scattered emails and Slack threads.
- **Steps**:
  1. Copy action items from morning emails into the **Intake Queue** (or click **AI Extract Nodes** with a session key).
  2. Filter the top bar to **Pending Gate** to isolate amber items requiring decisions today.
  3. Switch the Companion Avatar to **Grandma Advisor** or **Robot Verifier** with **Web Speech API** enabled to hear a plain-English check on each item.
  4. Click **Approve** on commitments you are taking on (moving them into the green inner vault) and **Deny** on out-of-scope requests so you retain a clear record of what you declined.

### 2. Technical Architecture & Sprint Blueprinting
- **Best for**: Engineering leads, product managers, and systems architects.
- **Steps**:
  1. Draft a sprint or system outline in Markdown (`### Component` + `- [MILESTONE]` / `- [URGENT]` items) or paste a JSON manifest into the **Blueprint Importer**.
  2. Verify the extracted node count and tags in the live **AST / Manifest Preview** before rendering.
  3. Click **Render Blueprint onto Map**, drag related nodes into spatial clusters, and connect cross-team dependencies with **+ Link**.
  4. Open **Audit & Export Vault → Export Vault JSON** to attach a clean architectural snapshot to your sprint doc or repository.

### 3. Contract, Finance & Compliance Gatekeeping
- **Best for**: Legal reviewers, finance leads, and security auditors who need explicit approval trails.
- **Steps**:
  1. Intake contract clauses, vendor renewals, or budget requests prefixed with `[URGENT]` or `[FINANCE]`.
  2. Double-click each node to add verification notes (clause numbers, dollar thresholds, counterparty owners).
  3. Approve verified items into **Orbit 01** and quarantine rejected clauses into **Orbit 04 (Denied)** so nothing is silently dropped.
  4. Review the **Vault Ledger** modal at the end of the review cycle to audit every timestamped decision and export the JSON record.

### 4. Private AI-Assisted Meeting Synthesis (Zero-Persistence Key)
- **Best for**: Consultants and team leads summarizing messy transcripts without storing API keys or leaving data on a remote SaaS server.
- **Steps**:
  1. Open **Guide & Key → Session API Key** and paste a scoped Gemini or OpenAI-compatible key for the session.
  2. Paste raw meeting notes into the **Intake Queue** and click **AI Extract Nodes** to automatically extract deliverables, blockers, and follow-up links.
  3. Click **AI Companion Check** on any ambiguous node to get a concise plain-English risk or readiness summary.
  4. Approve the final action items into your local vault and close the browser tab—your session API key is wiped automatically while your approved mind-map stays safely saved on your device.
