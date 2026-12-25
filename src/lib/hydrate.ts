import { KNOWLEDGE_REQUEST_MAP, KNOWLEDGE_SPEC_MAP } from "./knowledge-catalog";
import { REQUEST_SPEC_CATALOG } from "./request-spec-catalog";
import type { Run, Spec, SpecTestCase } from "./types";

const SPEC_DEFAULTS: Record<
  string,
  Pick<
    Spec,
    | "basedOnArticleId"
    | "basedOnArticleVersion"
    | "resultingSummary"
    | "resultingHowItWorks"
    | "supersededCriterionIds"
    | "frozenAt"
    | "commitSha"
  >
> = {
  "spec-001": {
    basedOnArticleId: "kb-confirmation-email",
    basedOnArticleVersion: "1.0",
    resultingSummary:
      "After a successful submit, the visitor receives a confirmation email with the submission time and the site time zone.",
    resultingHowItWorks:
      "FormFlow sends one confirmation email to the submitter. The email shows the submission date and time, then a line with the site time zone. HTML and plain-text variants both print that line. If the site time zone is empty, the email prints Time zone: UTC.",
    supersededCriterionIds: ["kb-confirm-ac-1"],
    frozenAt: "2026-03-14T09:02:00Z",
    commitSha: "ff001a1",
  },
  "spec-002": {
    basedOnArticleId: "kb-license",
    basedOnArticleVersion: "1.0",
    resultingSummary:
      "WP Admin → FormFlow → Settings → License always shows a key field, description, and Save, including when no key is stored.",
    resultingHowItWorks:
      "The License tab shows a key field, a short description, and Save. On a fresh install with no key, the form still renders and an inline notice asks for a key. Access requires manage_options.",
    frozenAt: "2026-03-12T10:00:00Z",
    commitSha: "ff002b2",
  },
  "spec-003": {
    basedOnArticleId: "kb-rest-submit",
    basedOnArticleVersion: "1.0",
    resultingSummary:
      "Embedded forms submit through formflow/v1/submit. The route returns 429 after too many posts from the same IP.",
    resultingHowItWorks:
      "A visitor POST to formflow/v1/submit stores an entry when the payload is valid. After 10 posts from the same IP in a minute, the route returns HTTP 429 with Retry-After. Administrators previewing a form skip the limit. The limiter keys REMOTE_ADDR only.",
    frozenAt: undefined,
  },
  "spec-004": {
    basedOnArticleId: "kb-form-embed",
    basedOnArticleVersion: "1.0",
    resultingSummary: "A published form renders on a WordPress page. The embed footer shows the site time zone.",
    resultingHowItWorks:
      "The embed prints the form fields, a submit button, and a short footer. The footer shows the site time zone. JavaScript enhances the embed; a noscript path still shows the fields and the time zone.",
  },
  "spec-005": {
    basedOnArticleId: "kb-entry-lookup",
    basedOnArticleVersion: "1.0",
    resultingSummary:
      "FormFlow loads entries for a submitter email with prepared statements. Public status checks still need the entries nonce.",
    resultingHowItWorks:
      "Entry lookup finds rows by submitter email. Admin AJAX search and the public form status check share this helper. Queries use $wpdb->prepare. Public calls still need the entries nonce.",
    frozenAt: "2026-03-10T12:00:00Z",
    commitSha: "ff005c3",
  },
  "spec-006": {
    basedOnArticleId: "kb-entries",
    basedOnArticleVersion: "1.2",
    resultingSummary:
      "Staff review submissions in WP Admin → FormFlow → Entries. Long form titles truncate with an ellipsis.",
    resultingHowItWorks:
      "The entries table lists submissions. Hovering a row shows the form name and time. Long form titles truncate at 48 characters, and the full name stays in the title attribute.",
  },
};

function bindTestFile(spec: Spec, test: SpecTestCase): SpecTestCase {
  if (test.file) return test;
  const file =
    spec.contextFiles.find((item) => item.startsWith("tests/")) ??
    (spec.basedOnArticleId === "kb-confirmation-email"
      ? "tests/phpunit/Email/FormConfirmedTest.php"
      : spec.basedOnArticleId === "kb-license"
        ? "tests/phpunit/Admin/LicenseSettingsTest.php"
        : spec.basedOnArticleId === "kb-rest-submit"
          ? "tests/phpunit/Rest/SubmitRateLimitTest.php"
          : spec.basedOnArticleId === "kb-form-embed"
            ? "tests/phpunit/Embed/FooterTimeZoneTest.php"
            : spec.basedOnArticleId === "kb-entry-lookup"
              ? "tests/phpunit/Entries/LookupTest.php"
              : "tests/phpunit/Entries/TitleTruncateTest.php");
  return { ...test, file, commitSha: test.commitSha ?? spec.commitSha };
}

function designFor(spec: Spec): Spec["design"] {
  if (spec.design) return spec.design;
  return {
    files: spec.contextFiles.map((path) => ({
      path,
      action: "modify" as const,
      criterionIds: spec.acceptanceCriteria.map((ac) => ac.id),
    })),
    interfaces: spec.scope,
    data: ["Keep stored FormFlow data inside the named capability."],
    risks: [
      {
        description: "The patch could change a neighboring screen.",
        mitigation: "Stay inside the named context files.",
      },
    ],
  };
}

export function hydrateSpecs(seed: Spec[]): Spec[] {
  const extras = REQUEST_SPEC_CATALOG;
  return [...seed, ...extras].map((spec) => {
    const defaults = SPEC_DEFAULTS[spec.id];
    const basedOnArticleId =
      spec.basedOnArticleId ?? defaults?.basedOnArticleId ?? KNOWLEDGE_SPEC_MAP[spec.id];
    const next: Spec = {
      ...spec,
      ...defaults,
      basedOnArticleId,
      basedOnArticleVersion: spec.basedOnArticleVersion ?? defaults?.basedOnArticleVersion ?? "1.0",
      livingMatchConfirmed: spec.livingMatchConfirmed ?? Boolean(basedOnArticleId),
      version: spec.version ?? "1",
      status: spec.status,
    };
    next.testCases = next.testCases.map((test) => bindTestFile(next, test));
    next.design = designFor(next);
    return next;
  });
}

const REQUEST_SPEC_BY_RUN = new Map<string, string>();
for (const spec of REQUEST_SPEC_CATALOG) {
  for (const runId of spec.runIds) REQUEST_SPEC_BY_RUN.set(runId, spec.id);
}

const VERSION_FOR_RUN: Record<string, string> = {
  "run-001": "1.0",
  "run-002": "1.0",
  "run-002a": "1.0",
  "run-003": "1.0",
  "run-003a": "1.0",
  "run-004": "1.1",
  "run-005": "1.2",
  "run-006": "1.0",
  "run-007": "1.0",
  "run-008": "1.0",
  "run-009": "1.0",
  "run-010": "1.0",
  "run-011": "1.0",
  "run-012": "1.0",
  "run-013": "1.0",
  "run-014": "1.0",
  "run-015": "1.0",
  "run-016": "1.0",
  "run-017": "1.2",
};

export function hydrateRuns(seed: Run[], specs: Spec[]): Run[] {
  return seed.map((run) => {
    const spec =
      specs.find((item) => item.id === run.specId) ??
      specs.find((item) => item.runIds.includes(run.id));
    const specId = run.specId ?? spec?.id ?? REQUEST_SPEC_BY_RUN.get(run.id);
    const basedOnArticleId =
      run.basedOnArticleId ?? spec?.basedOnArticleId ?? KNOWLEDGE_REQUEST_MAP[run.id] ?? KNOWLEDGE_REQUEST_MAP[run.requestId ?? ""];
    const started = !["draft", "ready"].includes(run.status);
    return {
      ...run,
      specId,
      basedOnArticleId,
      basedOnArticleVersion: run.basedOnArticleVersion ?? spec?.basedOnArticleVersion ?? VERSION_FOR_RUN[run.id],
      livingMatchConfirmed: run.livingMatchConfirmed ?? Boolean(basedOnArticleId),
      governingSpecVersion: started ? spec?.version ?? "1" : run.governingSpecVersion,
      commitSha: run.commitSha ?? spec?.commitSha,
      requestId: specId ?? run.requestId ?? run.id,
    };
  });
}
