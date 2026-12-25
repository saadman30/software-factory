# How Plugin Factory is intended to work

Plugin Factory is an internal control panel that turns an approved requirement into a checked pull request for **FormFlow**, a single WordPress plugin (conditional forms, multi-step surveys, and lead capture).

The product uses four names:

| Name | Job |
| --- | --- |
| Incoming | Untriaged ticket, email, or GitHub issue |
| Requirement | One proposed change against a FormFlow spec |
| Spec | How one FormFlow capability works today |
| Factory run | One execution of an approved requirement |

Work starts as a requirement. Anyone signed in can write and clarify it, then submit it for approval. Only the engineering lead can approve, send back, edit-then-approve, or close it. Approval keeps the same requirement and URL. Only the engineering lead can request a factory run. The factory plans the work, hands the approved plan to a local coding agent through MCP, records verification, and presents the result for human review. Merge publishes the next spec version.

The screens in this repository are a UI prototype of that product. They show the intended workflow, statuses, and review surfaces. Runtime behavior (models, GitHub, CI, and MCP) is represented with typed mock data and in-session UI state.

## Scope

Everything in the factory belongs to FormFlow:

- Intake and requirements are for that plugin.
- Specs describe current FormFlow behavior.
- Safety rules encode FormFlow and WordPress.org constraints.
- Instructions tell the factory how to plan, write, and repair FormFlow patches.

The factory is meant for people who can describe a product change in everyday language. Technical detail (files, diffs, check findings) is available on each factory run, but the default path is: write a requirement against a spec, approve it, then review and merge.

## Starting a requirement

A requirement is the first work item. Every change is written against a FormFlow **spec**. Specs under `/specs` describe current product behavior and stay read-only: open Write a requirement, link the spec, then clarify the draft.

Incoming tickets convert into the same write-requirement flow.

After the requirement is complete, a person submits it for approval. The engineering lead can approve it, send it back to draft with a note, edit it and approve, or close it. Closed requirements stay on the Requirements list and can be reopened.

Approval does not start the factory, and it does not turn the requirement into a different kind of item. The engineering lead requests a factory run from the approved requirement. The requirement stays on Requirements as **In the factory** and links to the open run. After merge it stays on Requirements as **Merged** and names the published spec version. A failed or cancelled run stays visible so a person can open the run or request another factory run.

A later edit creates a new revision. The same item moves back to draft until the new revision is approved. If a run is already in progress, it keeps following the last approved revision until the new one is approved, then restarts from Plan.

### Write a requirement against a spec

Route: `/requirements/new?from=:id`

On a current spec, **Write a requirement** opens the same draft flow with that spec linked. The author describes the change, answers follow-up questions, reviews the spec delta, and saves the requirement.

The interview asks:

1. What should a WordPress admin or form visitor notice after this ships?
2. What exact result should FormFlow produce on a negative path?
3. Which security boundary must hold?
4. One edge case and the exact result.

Answers become draft criteria and starter tests. The author can edit them, generate extra tests from scope, and save the draft.

A draft can be submitted only when the readiness linter reports no blocking findings.

## Requirement statuses

| Status | Meaning | Next step |
| --- | --- | --- |
| Draft | Still being written | Finish the requirement, then submit it |
| Awaiting approval | Waiting on the engineering lead | Approve, send back, or close |
| Approved | Ready for a factory run | Request a factory run |
| In the factory | A factory run is open, failed, or cancelled | Open the run, or request another run after a failed or cancelled run |
| Merged | The change shipped and the spec was published | Start a new revision for a later change |
| Closed | Stopped without shipping | Reopen if the change should continue |

## The run pipeline

Every factory run moves through these stages in order:

```
intake → plan → generate → verify → present
```

Clarification happens on the requirement, before approval. Each stage records status (`pending`, `running`, `done`, `failed`, `skipped`), timestamps, duration, input, output, and logs.

### Intake — approved requirement received

The approved requirement revision is captured for this factory run.

### Plan — decide the change before writing code

The planner lists files, tests, risks, and a short summary. A person approves the plan or asks for a new one before any code is written. After approval, the run becomes **Ready for local build** and presents an MCP handoff for Codex or Cursor. The approved requirement and plan are the build input; the local coding agent changes the developer's checkout.

Planning notes on the requirement can record product constraints. The factory plan is the technical design for that run.

### Generate — write the patch

In the intended runtime, a project-local MCP server exposes the approved handoff to Codex or Cursor and accepts a build report. The local coding agent produces the patch in the developer's checkout. In this UI prototype, the handoff JSON and proposed MCP contract are previews only; there is no MCP process or local build connection.

### Verify — automatic checks and repair

Verification runs PHPCS, PHPStan, Plugin Check, PHPUnit, a boot test, and security rules against the named local commit. The MCP build report carries the commit SHA, changed files, check results, and blockers back to the factory. If the requirement has criteria, verify also shows each criterion as passed, failed, not run, or missing, against the named commit.

If checks fail, repair tries to fix only the failing findings, without expanding scope. Repair is capped. If a finding needs a product decision, the factory stops for a person.

### Present — pull request for a person

A human reviews the pull request, the approved requirement, the spec delta, and the criterion results. The factory does not merge on its own.

## What a person does on a factory run

Route: `/queue/:id`

The Queue lists factory runs. The detail page shows the approved requirement, the plan, checks, and review. Actions depend on status:

| Status | Meaning | Next step |
| --- | --- | --- |
| Approve the plan | Plan is ready | Read the plan, then approve it or send it back |
| Planning / writing / checking | Factory is working | Watch the run |
| Ready for review | Checks passed | Approve and merge, or request changes |
| Checks failed | Repair cap exhausted | Review findings, re-run, or request changes |
| Needs a decision | Factory stopped | Write the open decision |
| Merged | Change is in | Nothing else |

Approve and merge is gated on a non-failed run, a frozen ready requirement, passing must-have tests or a named waiver, and an unchanged spec version.

## Requirements

Route: `/requirements` and `/requirements/:id`

A requirement is the written contract for one change:

- **Intent** — the goal in one or two sentences
- **Scope** — what will change
- **Non-goals** — what this change will leave alone
- **Context files** — FormFlow files the factory should read
- **Acceptance criteria** — given / when / then, with category and priority
- **Test cases** — unit, integration, e2e, security, acceptance, manual, static, or a custom kind
- **Spec delta** — current spec beside the proposed next spec, with added, modified, and removed criteria
- **Trace** — spec version, requirement revision, factory run, plan files, commit, criterion results, and published spec version
- **Open questions** — each with an assumption until resolved

Requirements stay on this list for their whole life, including while a factory run is open and after merge.

### Requirements readiness

The linter treats these as blocking:

- Vague words
- Missing title, intent, scope, context files, or a must-have criterion
- No spec link, or an unconfirmed match
- An acceptance criterion with no linked test
- A Then clause that does not name an observable result
- No negative or security criterion
- Unresolved open questions
- Empty non-goals
- A named context file that is not in the FormFlow file list
- A stale spec version

Planning notes for security or multi-file work are a warning. The factory plan remains the technical design.

## Specs

Route: `/specs`

Specs describe how FormFlow works today, grouped by product area. Each spec names an owner, reviewers, last-confirmed date, current behavior, must/should criteria, and regression tests.

- **Specs** are current capability behavior.
- **Linked requirements** point back to Requirements. Current behavior stays in place until merge.
- **History** keeps immutable spec versions. Merge publishes a replacement snapshot.
- **Glossary** defines FormFlow terms and the difference between a spec, a requirement, and a factory run.
- **Drift** lists missing files, untested criteria, failing regression tests, and out-of-scope diffs.

The prototype prints a YAML name such as `specs/formflow/kb-confirmation-email@1.0.yaml`. The control panel still reads typed data through `src/lib/data.ts`.

## Safety rules, instructions, evals, traces

`/rules`, `/prompts`, `/evals`, `/metrics`, `/governance`, and `/traces` keep the factory operable: safety checks, stage instructions, golden-request replay, performance, people and audit, and OpenTelemetry traces for each factory run. The run's Local build handoff card previews project-scoped `stdio` MCP configuration for Codex and Cursor, the versioned handoff resource, and the two proposed tools: `factory_get_handoff` and `factory_report_build`. Merge and publish stay human-gated.

## Intended runtime vs this prototype

The product intent is a backend that stores requirements, specs, rules, prompts, incidents, metrics, and build reports; calls models for planning; exposes an approved, versioned build handoff through a local MCP server; receives the local agent's commit and check report; and publishes the next spec version on human-approved merge.

This repository implements the control-panel UI for that product with client-side routing and typed mock data.

## Related files

| File | Role |
| --- | --- |
| `src/lib/types.ts` | Shared domain types |
| `src/lib/copy.ts` | Plain-language labels and next-step copy |
| `src/lib/spec.ts` | Requirement lint, coverage, deltas, test generation, YAML |
| `src/lib/knowledge.ts` | Specs, linked requirements, and version history |
| `src/lib/workflow.ts` | Requirement status across approval, factory, and merge |
| `src/lib/data.ts` | Read accessors |
| `src/lib/mcp-handoff.ts` | Versioned MCP handoff contract preview |
| `src/lib/trace.ts` | OpenTelemetry traces derived from factory runs |
| `src/lib/mock-data.ts` | FormFlow catalog |
| `README.md` | How to run the prototype |
