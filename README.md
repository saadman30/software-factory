# Plugin Factory

**UI prototype** for an internal control panel that turns approved requirements into verified pull requests for **FormFlow**, a single WordPress plugin. Work starts as a requirement, then approval, then a factory run. The same requirement keeps that name and URL after approval.

Product workflow, stages, requirements, knowledge, safety rules, and review behavior are described in [docs/how-it-works.md](docs/how-it-works.md). Trace IDs, span trees, and OTLP export are described in [docs/tracing.md](docs/tracing.md).

No backend, database, auth, API routes, or env configuration. All data is typed static mock data. The factory is scoped to FormFlow — intake and requests all belong to that plugin.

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
| `/` | Home — what needs attention. Factory-run items open Queue first |
| `/requirements` | Requirements being written, submitted, closed, or approved for a factory run |
| `/requirements/new` | Write a requirement against a FormFlow spec |
| `/requirements/:id` | Clarify a requirement, submit it, approve, send back, close, or request a factory run |
| `/change-specs`, `/change-specs/:id` | Redirect to Requirements |
| `/incoming` | Tickets, email, and GitHub issues waiting to become requirements |
| `/queue` | Factory runs. Open a run here for plan, checks, review, and merge |
| `/queue/:id` | One factory run |
| `/specs` | How FormFlow works today |
| `/specs/:id` | One FormFlow spec: current behavior, history, proposed changes |
| `/releases` | Staging, WordPress.org publish, rollback, and DORA health |
| `/rules` | Safety rules editor |
| `/prompts` | Factory instructions editor |
| `/evals` | Golden-request replay, pack rollout, and reviewer-feedback loop |
| `/metrics` | Performance dashboard |
| `/governance` | People, permissions, factory security, cost, audit, plugin catalog |
| `/traces` | Factory traces (OpenTelemetry waterfall) |
| `/traces/:id` | One trace: spans, logs, resource, OTLP JSON |
| `/new` | Redirects to write requirements |
| `/requests`, `/runs`, `/knowledge` | Redirects to the new requirements, queue, and specs routes |

## Mock data

| File | Role |
| --- | --- |
| `src/lib/types.ts` | Shared TypeScript interfaces |
| `src/lib/mock-data.ts` | All static mock data (FormFlow plugin, 17 requests / 19 factory runs, 6 requirement documents, 18 rules, 12 incidents, prompts, metrics) |
| `src/lib/trace.ts` | OpenTelemetry trace derivation, W3C IDs, OTLP JSON |
| `src/lib/knowledge.ts` | Living specs derived from the baseline catalog and factory requests |
| `src/lib/data.ts` | Read accessors (`getPlugin()`, `getRuns()`, `getRun(id)`, `getTrace(id)`, `getKnowledge()`, `getRules()`, …) — swap these for API calls later |

Pages and components should import from `src/lib/data.ts`, not from `mock-data.ts` directly.

## Visual-only interactions

These update React state and/or show toasts; nothing is persisted:

- Create run (intake) → adds to in-memory list and navigates to detail
- Write a new spec from a living Knowledge spec → draft request linked to that spec
- Approve & merge (marks the request merged in this session and publishes its spec to Knowledge) / Request changes
- Re-run from a step or re-run this step (adds another factory run on the same request)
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
| Organisms | `src/components/organisms` | Distinct sections such as the sidebar, request table, and trace waterfall |
| Templates | `src/components/templates` | Page chrome: app shell, page header, and page template |
| Pages | `src/pages` | Route screens that compose the layers above |

Session providers live in `src/providers`. Pages import from `src/lib/data.ts`, not from mock data directly.

## Design notes

- Guided product UI: plain-language labels, next-step banners, and a home overview
- Workshop visual language: paper canvas, display headings, copper accents, and status rails
- Light theme by default, with dark and system options
- Status colors: green ready/merged, blue in progress, amber needs a person, red failed
- Responsive layout with a desktop sidebar and a mobile menu
