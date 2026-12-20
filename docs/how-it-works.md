# How Plugin Factory is intended to work

Plugin Factory is an internal control panel that turns an approved requirement into a checked pull request for **FormFlow**, a single WordPress plugin (conditional forms, multi-step surveys, and lead capture).

Work starts as a **requirement**. Anyone signed in can write and clarify it, then submit it for approval. Only the engineering lead can approve, send back, edit-then-approve, or close it. Approval keeps the same requirement and URL. Only the engineering lead can request a factory run. The factory plans the work, writes the code, runs WordPress and security checks, and then hands a pull request to a human for review.

The screens in this repository are a UI prototype of that product. They show the intended workflow, statuses, and review surfaces. Runtime behavior (models, GitHub, CI) is represented with typed mock data and in-session UI state.

## Scope

Everything in the factory belongs to FormFlow:

- Intake and requests are for that plugin.
- Safety rules encode FormFlow and WordPress.org constraints.
- Instructions tell the factory how to clarify, plan, write, and repair FormFlow patches.

The factory is meant for people who can describe a product change in everyday language. Technical detail (files, diffs, check findings) is available on each request, but the default path is: describe the change, answer follow-ups, then review and merge.

## Starting a requirement

A requirement is the first work item. Every change is written as requirements against a FormFlow **spec**. Specs under `/specs` describe current product behavior and are read-only starting points: open Write requirements, link the spec, then clarify the draft.

Incoming tickets convert into a requirement. The plain-language `/new` shortcut is gone.

After the requirement is complete, a person submits it for approval. The engineering lead can approve it, send it back to draft with a note, edit it and approve, or close it. Closed requirements stay on the Requirements list and can be reopened.

Approval does not start the factory, and it does not turn the requirement into a different kind of item. The engineering lead requests a factory run from the approved requirement. While that run is open, the requirement leaves the Requirements list. After the run ends, including merge, it returns and can be requested again.

A later edit creates a new revision. The same item moves back to Requirements until the new revision is approved. If a run is already in progress, it keeps following the last approved revision until the new one is approved, then restarts from Plan.

### Change a living spec

Route: `/knowledge/:id`

On a current spec:

- **Write a new spec** creates a draft request whose requirements are seeded from the living spec (scope, out of scope, context files). The author fills in what should change, marks the spec ready, and sends it to the factory.
- **Describe a change** opens `/new?from=:id` with the current behavior filled in. The resulting request is linked to the same living spec.

New request and write-requirements screens can also pick a current spec to start from.

### Describe a change

Route: `/new`

This is the default path. The requester fills a guided form:

| Field | Purpose |
| --- | --- |
| Name (optional) | Who asked |
| Role | Support, Product, Engineering lead, or Developer |
| Urgency | Low, Medium, High, or Critical |
| What people see today | Current behavior, required |
| What they should see instead | Desired result, required |
| Steps to reproduce | Optional scenario |
| Where this happens | Optional screen or area |

Submitting creates a **draft request**. The title is taken from the desired result. A starter requirements document is attached. The request stays a draft until that spec is lint-clean, the living-spec match is confirmed, and a person sends it to the factory.

### Write requirements first

Route: `/new/requirements`

For larger or riskier changes, the author can write requirements on a draft request before sending it. The factory interviews the author with four questions:

1. What should a WordPress admin or form visitor notice after this ships?
2. What should happen on a negative path (empty input, missing key, over-limit request)?
3. Which security boundary must hold (capability, nonce, escaping)?
4. One edge case to cover.

Answers become draft requirements on that request: goal, scope, out-of-scope items, given/when/then acceptance criteria, and starter tests. The author can edit them, generate extra tests from scope, and save the draft.

A draft request can be sent to the factory only when the readiness linter reports no blocking findings (see [Requirements readiness](#requirements-readiness)).

## The run pipeline

Every request moves through six stages in order:

```
intake → clarify → plan → generate → verify → present
```

Each stage records status (`pending`, `running`, `done`, `failed`, `skipped`), timestamps, duration, input, output, and logs. The request detail screen shows a timeline plus a panel for the selected stage.

### Intake — request received

The original request is captured. For a quick request this is the guided form fields plus a combined plain-language description. If requirements were written first, those structured requirements are the source of truth.

### Clarify — lock what “done” looks like

The clarifier asks the fewest questions needed to pin down:

- which screen or area changes
- expected vs actual behavior
- edge cases (empty state, permissions, email vs admin UI)

The requester answers in plain language. Confirmed acceptance criteria appear beside the conversation. Product policy is asked rather than invented.

When answers are locked, the run leaves **Waiting for answers** and planning starts.

### Plan — decide the change before writing code

The planner lists:

- files to create, modify, or delete, with a rationale
- tests to add
- risks and mitigations
- a short summary

The intended plan prefers the smallest diff that meets the acceptance criteria and calls out WordPress.org and security concerns early.

### Generate — write the patch

The generator produces file diffs the reviewer can inspect. Intended generator behavior includes WordPress coding standards, escaped output, nonce checks, prepared SQL, capability checks, PHPUnit when behavior changes, and a `readme.txt` changelog when the change is user-facing.

### Verify — automatic checks and repair

Verification runs a fixed set of checks:

| Check | What it means in the UI |
| --- | --- |
| PHPCS | WordPress coding style |
| PHPStan | Likely bugs before the change runs |
| Plugin Check | WordPress.org plugin requirements |
| PHPUnit | Tests that cover this change |
| Boot test | FormFlow still loads after the change |
| Security rules | Unsafe queries, missing permission checks, and similar issues |

Results are shown per attempt. Findings include file, line, rule, message, and severity (`error`, `warning`, `info`). A finding can be marked resolved in a later attempt.

If checks fail, the **repair** instruction tries to fix only the failing findings, without expanding scope. Repair is capped (currently three attempts in factory config). If a finding needs a product or policy decision, the repair step is supposed to leave `TODO(human)` and stop rather than guess.

If the request has structured requirements, verify also shows each acceptance criterion and whether its tests passed, failed, or were not run.

### Present — pull request for a person

The factory packages:

- a pass / fail / needs-human banner
- PR title and description
- a verification report
- a checklist of what was covered

A human then reviews. The factory does not merge on its own.

## Repair loop and stopping conditions

Intended verify behavior:

```
generate
   ↓
run checks ── pass ──────────► present (PASS) ──► human review
   │
   fail
   ↓
repair (while attempts remain and the finding is mechanical)
   ↓
run checks again
   │
   ├── still failing after the cap ──► present (FAIL)
   └── needs a person (policy, auth, product judgment) ──► present (NEEDS HUMAN)
```

Example outcomes in the mock catalog:

- First-attempt pass: confirmation email time zone.
- Pass after repairs: blank License settings screen.
- Needs a person: SQL injection fix where public-form authorization is still undecided.
- Failed checks: form delete still fatals after the repair cap.

## What a person does on a request

Route: `/runs/:id`

The list groups factory runs under one request and opens the latest run. The detail page shows a **Factory runs** history, then a **What to do next** banner. Opening an earlier run is read-oriented: review and merge stay on the latest run. Actions on the latest run depend on status:

| Status | Meaning | Next step |
| --- | --- | --- |
| Draft (`draft`) | Requirements are still being written | Finish the requirements |
| Ready to send (`ready`) | Requirements are complete | Send the request to the factory |
| Waiting for answers (`clarifying`) | Factory asked follow-ups | Answer the questions |
| Planning / writing / checking | Factory is working | No action |
| Ready for your review (`passed`) | Checks passed | Approve and merge, or request changes |
| Checks failed (`failed`) | Repair cap exhausted | Review findings, re-run, or request changes |
| Needs your decision (`needs_human`) | Factory stopped | Decide the open question |
| Merged | Change is in | Nothing else |

Review notes record what a person changed before merge and why. That feedback is meant to improve the factory later.

Re-running a stage picks instruction and safety-rule versions, then starts another factory run of the same request from that step. The request detail screen lists every run so a person can open an earlier pass, compare versions, and keep the latest run as the one to review.

Approve and merge is gated on a non-failed run, a frozen lint-clean spec, passing must-have tests or a named waiver, and an unchanged living-spec version. A failed run can request changes, but merge stays disabled until those gates pass.

## Requirements

Route: the **Requirements** tab on `/runs/:id`

Requirements are the written contract for a request:

- **Intent** — the goal in one or two sentences
- **Scope** — what will change
- **Non-goals** — what this change will leave alone
- **Context files** — FormFlow files the factory should read
- **Acceptance criteria** — given / when / then, with category and priority
- **Test cases** — unit, integration, e2e, security, acceptance, manual, static, or a custom kind
- **Open questions** — each with an assumption until resolved

Criterion categories: happy path, negative path, security, edge case. Priority is `must` or `should`.

Old `/specs` URLs redirect to the matching request.

### Requirements readiness

The linter treats these as blocking:

- Vague words (`fast`, `quickly`, `properly`, `correctly`, `easily`, `robust`, `user-friendly`, `etc`, `somehow`, `appropriate`)
- Missing title, intent, scope, context files, or a must-have criterion
- No living-spec link, or an unconfirmed match
- An acceptance criterion with no linked test
- A Then clause that does not name an observable result
- No negative or security criterion
- Unresolved open questions
- Empty non-goals
- A named context file that is not in the FormFlow file list
- Missing design on security or multi-file work
- A stale living-spec version

Warnings, such as a test that is not yet bound to a named file, stay separate from blockers.

Requirements are ready when there are no blocking findings. The editor shows coverage, a readiness list, a design tab, and a YAML copy that can be imported.

**Send to factory** is enabled only when a draft request’s requirements are ready. Send freezes that spec version on the run, trace, and review. Later edits need a new spec revision. After send, the same request moves into clarify, and verify shows criterion results against the named commit.

## Current specs

Route: `/knowledge`

Current specs is the place to learn FormFlow. It follows the usual software-factory split between **current product behavior** and a **proposed change** on a request:

- **Current specs** describe how FormFlow works today, grouped by product area (forms, embed, submissions, emails, entries, settings, security). Each current spec names an owner, reviewers, last-confirmed date, current behavior, must/should criteria, and regression tests. Unpublished changes sit under the spec they would edit.
- **Proposed changes** lists request specs grouped by the current spec they change. A draft or in-flight request stays unpublished. Current behavior stays in place until merge.
- **History** on a current spec keeps immutable versions. Version `1.0` is the baseline. Each merged request publishes a replacement snapshot: current behavior after the change, with superseded criteria removed.
- **Glossary** defines FormFlow terms and the difference between a current spec and a request spec.
- **Drift** lists missing files, untested criteria, failing regression tests, and out-of-scope diffs. A person chooses to fix code, fix spec, or accept the finding.

Open a current spec at `/knowledge/:id`. How it works is the current snapshot. History compares a version with the one before it. Proposed changes shows every request that touched that capability.

From that page a person can write a new requirement against the current spec. When the factory run is merged, the approved requirement is published onto that current spec as the next version.

## Safety rules

Route: `/rules`

Safety rules are automatic checks. A generated change should not be marked ready if it breaks an **active** rule.

Rules have:

- Category: security, coding standard, architecture, testing, WordPress.org
- Source: incident, WordPress.org rejection, baseline, or team convention
- Status: active, draft, or disabled
- Versioned body (PHP, YAML, regex, or JSON)
- Catch history against past incidents

The current pack is version **0.4**. The UI also lists 12 past incidents (security reports, wp.org rejections, production bugs) and how many the pack would catch. Missed incidents are the cue to add or tighten a rule.

Typical active rules include nonce verification on form handlers, escaped output, `current_user_can` before privileged actions, prepared `$wpdb` queries, sanitized input, prefixing, text domain, changelog updates, and PHPUnit coverage for AJAX handlers.

## Instructions

Route: `/prompts`

Each AI stage has a written instruction, a model, a version history, and (for repair) a max-attempt cap.

| Stage | Role |
| --- | --- |
| Clarifier | Ask follow-ups and write acceptance criteria |
| Planner | Choose files, tests, and risks |
| Generator | Write the FormFlow patch |
| Repair | Fix failed findings without expanding scope |

Current instruction pack is version **1.3**, with `claude-sonnet-4` as the mock model. Operators can compare instruction versions and compare two finished requests (outcome, cost, repair tries, time).

Re-runs of a factory stage are intended to select which instruction version and which safety-rule version to use, so a change in factory setup can be evaluated against the same request.

## Performance

Route: `/metrics`

The performance view tracks how well the factory turns requests into checked pull requests. Intended signals:

- Pass rate, including first-attempt pass rate
- Average repair tries and the distribution of attempts
- Average cost per pull request
- Median time from request to pull request
- Reviewer edit rate
- Security findings that reached review (target: none)
- Failures by check and by cause (`spec quality`, `codebase context`, `missing rule`, `model error`)
- Rules that fired most often

Weekly series cover the last eight weeks in the mock dashboard.

## Home and request lists

Route: `/`

Home is an inbox:

- **Needs you** — drafts, waiting for answers, needs a decision, or ready for review
- **In progress** — planning, writing, or checking
- **Failed checks**
- **Drafts** — requests that have not been sent yet

The How it works tab restates the three product steps: describe the change, let the factory work, then review and merge.

Route: `/runs` lists every request with plain-language status, the next step, and a run count when the request has been through the factory more than once.

## Traces

Route: `/traces`

Each factory run is one OpenTelemetry trace. The trace ID follows W3C Trace Context. The waterfall shows the root run, each stage, model calls (`gen_ai.chat`), check attempts, and repairs. Logs on a trace carry the same trace and span IDs.

Open a trace from **Traces**, or from the **Trace** tab on a request. A later factory run of the same request is a new trace linked to the previous one. See [tracing.md](./tracing.md).

## Intended runtime vs this prototype

The product intent is a backend that:

- stores requests, requirements, living product specs, rules, prompts, incidents, and metrics
- calls models with the versioned instructions
- applies the FormFlow repository, produces a real branch/PR
- runs PHPCS, PHPStan, Plugin Check, PHPUnit, boot, and security rules
- repairs within the configured cap
- records cost, duration, and versions on each run
- emits an OpenTelemetry trace for every factory run, with W3C context, GenAI spans, and correlated logs

This repository implements the control-panel UI for that product:

- Client-side React Router routes only
- Data read through `src/lib/data.ts` (swap these accessors for API calls later)
- Mock catalog in `src/lib/mock-data.ts`: 17 requests (19 factory runs), 6 requirement documents, 18 rules, 12 incidents, 4 instruction stages, metrics
- Session state for new requests, requirements edits, clarify answers, reviewer notes, knowledge confirms, drift resolutions, and additional factory runs, persisted in the browser so a refresh keeps unpublished work
- Visual-only toasts for merge, rule/prompt save

Pages and components should import accessors from `src/lib/data.ts`, not `mock-data.ts` directly.

## Related files

| File | Role |
| --- | --- |
| `src/lib/types.ts` | Shared domain types |
| `src/lib/copy.ts` | Plain-language labels and next-step copy |
| `src/lib/spec.ts` | Requirements lint, coverage, test generation, YAML |
| `src/lib/knowledge.ts` | Living specs, request specs, and version history |
| `src/lib/data.ts` | Read accessors |
| `src/lib/trace.ts` | OpenTelemetry traces derived from factory runs |
| `src/lib/mock-data.ts` | FormFlow catalog |
| `README.md` | How to run the prototype |
