# Plugin Factory

**UI prototype** for an internal control panel that turns approved requirements into verified pull requests for **FormFlow**, a single WordPress plugin.

The product uses four names:

- **Incoming** — untriaged tickets, email, and GitHub issues
- **Requirement** — one proposed change against a FormFlow spec
- **Spec** — how one FormFlow capability works today
- **Factory run** — one execution of an approved requirement

Work starts as a requirement, then approval, then a factory run. The same requirement keeps that name and URL after approval, while the factory is working, and after merge.

Product workflow, stages, requirements, specs, safety rules, and review behavior are described in [docs/how-it-works.md](docs/how-it-works.md). Trace IDs, span trees, and OTLP export are described in [docs/tracing.md](docs/tracing.md).

No backend, database, auth, API routes, MCP server, or env configuration. All data is typed static mock data. The run detail page previews a project-local MCP handoff for Codex and Cursor, but it does not connect to either client or build code. The factory is scoped to FormFlow — intake and requirements all belong to that plugin.

## Stack

- React 19 + Vite + TypeScript
- React Router
- Tailwind CSS + shadcn/ui
- TanStack Table, Monaco Editor, Recharts, lucide-react, sonner

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Production preview:

```bash
npm run build
npm run preview
```


## Routes

| Route | Screen |
| --- | --- |
| `/` | Home — what needs attention |
| `/requirements` | Every requirement, from draft through merge |
| `/requirements/new` | Write a requirement against a FormFlow spec |
| `/requirements/:id` | Clarify, submit, approve, review the spec delta, or request a factory run |
| `/change-specs`, `/change-specs/:id` | Redirect to Requirements |
| `/incoming` | Tickets, email, and GitHub issues waiting to become requirements |
| `/queue` | Factory runs. Open a run here for plan, checks, review, and merge |
| `/queue/:id` | One factory run |
| `/specs` | How FormFlow works today |
| `/specs/:id` | One spec: current behavior, history, linked requirements |
| `/releases` | Staging, WordPress.org publish, rollback, and DORA health |
| `/rules` | Safety rules editor |
| `/prompts` | Factory instructions editor |
| `/evals` | Golden-request replay, pack rollout, and reviewer-feedback loop |
| `/performance` | Performance dashboard |
| `/governance` | People, permissions, factory security, cost, audit, plugin catalog |
| `/traces` | Factory traces (OpenTelemetry waterfall) |
| `/traces/:id` | One trace: spans, logs, resource, OTLP JSON |
| `/new` | Redirects to write a requirement |
| `/requests`, `/runs`, `/knowledge` | Redirects to Requirements, Queue, and Specs |

## Mock data

| File | Role |
| --- | --- |
| `src/lib/types.ts` | Shared TypeScript interfaces |
| `src/lib/mock-data.ts` | Static mock data (FormFlow plugin, factory runs, requirement documents, rules, incidents, prompts, metrics) |
| `src/lib/request-spec-catalog.ts` | Additional structured requirements for factory runs |
| `src/lib/trace.ts` | OpenTelemetry trace derivation, W3C IDs, OTLP JSON |
| `src/lib/mcp-handoff.ts` | Versioned handoff and tool contract preview for a future local MCP server |
| `src/lib/knowledge.ts` | Specs derived from the baseline catalog and requirements |
| `src/lib/data.ts` | Read accessors (`getPlugin()`, `getRuns()`, `getRun(id)`, `getTrace(id)`, `getKnowledge()`, `getRules()`, …) — swap these for API calls later |

Pages and components should import from `src/lib/data.ts`, not from `mock-data.ts` directly.

## Visual-only interactions

These update React state and/or show toasts; nothing is persisted beyond the browser session:

- Write a requirement, submit it, approve it, then request a factory run
- Convert an incoming item into the same write-requirement flow
- Approve a plan, approve and merge, or request changes
- Re-run from a step
- Save rule / toggle rule status / edit rule body
- Save prompt body / model / max repair attempts
- Save reviewer feedback on a run
- Theme toggle (light, dark, or system; light by default)

## Architecture

Components follow atomic design:

| Layer | Path | Role |
| --- | --- | --- |
| Atoms | `src/components/atoms` | Primitives: shadcn UI, brand marks, avatars, links, editors |
| Molecules | `src/components/molecules` | Small composed controls such as status badges, empty states, and stat cards |
| Organisms | `src/components/organisms` | Distinct sections such as the sidebar, requirement detail, and trace waterfall |
| Templates | `src/components/templates` | Page chrome: app shell, page header, and page template |
| Pages | `src/pages` | Route screens that compose the layers above |

Session providers live in `src/providers`. Pages import from `src/lib/data.ts`, not from mock data directly.

## Design notes

- Guided product UI: plain-language labels, next-step banners, and a home overview
- Workshop visual language: paper canvas, display headings, copper accents, and status rails
- Light theme by default, with dark and system options
- Status colors: green ready/merged, blue in progress, amber needs a person, red failed
- Responsive layout with a desktop sidebar and a mobile menu
