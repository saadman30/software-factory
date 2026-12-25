import type {
  KnowledgeArticle,
  KnowledgeCriterion,
  KnowledgeGlossaryTerm,
  KnowledgeSnapshot,
  KnowledgeTestCase,
  KnowledgeVersion,
  SpecCriterionCategory,
  SpecTestLevel,
} from "./types";

function testFileFor(areaHint: string, category: SpecCriterionCategory): string {
  if (areaHint.includes("email") && areaHint.includes("admin")) {
    return category === "security"
      ? "tests/phpunit/Email/AdminNotifyTest.php"
      : "tests/phpunit/Email/AdminNotifyTest.php";
  }
  if (areaHint.includes("email")) return "tests/phpunit/Email/FormConfirmedTest.php";
  if (areaHint.includes("lookup")) return "tests/phpunit/Entries/LookupTest.php";
  if (areaHint.includes("entries")) {
    return category === "security"
      ? "tests/phpunit/Entries/LookupTest.php"
      : "tests/phpunit/Entries/TableTest.php";
  }
  if (areaHint.includes("embed") || areaHint.includes("picker")) {
    return areaHint.includes("picker")
      ? "tests/phpunit/Embed/FormPickerTest.php"
      : "tests/phpunit/Embed/FormEmbedTest.php";
  }
  if (areaHint.includes("license") || areaHint.includes("settings")) {
    return areaHint.includes("license")
      ? "tests/phpunit/Admin/LicenseSettingsTest.php"
      : "tests/phpunit/Admin/SettingsTest.php";
  }
  if (areaHint.includes("upload")) return "tests/phpunit/Forms/UploadFieldTest.php";
  if (areaHint.includes("multi-step") || areaHint.includes("progress")) {
    return "tests/phpunit/Forms/MultiStepTest.php";
  }
  if (areaHint.includes("closed")) return "tests/phpunit/Forms/ClosedFormsTest.php";
  if (areaHint.includes("submit") || areaHint.includes("rest")) {
    return "tests/phpunit/Rest/SubmitRateLimitTest.php";
  }
  return "tests/phpunit/Forms/BuilderTest.php";
}

function levelFor(category: SpecCriterionCategory): SpecTestLevel {
  if (category === "security") return "security";
  if (category === "happy_path") return "acceptance";
  return "integration";
}

function completeContract(title: string, snap: KnowledgeSnapshot): KnowledgeSnapshot {
  const criteria: KnowledgeCriterion[] = snap.acceptanceCriteria.map((ac) => ({
    ...ac,
    testCaseIds:
      ac.testCaseIds && ac.testCaseIds.length > 0 ? ac.testCaseIds : [`${ac.id}-t`],
  }));

  if (!criteria.some((ac) => ac.category === "security")) {
    const securityId = `${criteria[0]?.id ?? title}-sec`;
    criteria.push({
      id: securityId,
      given: "A user without the required WordPress capability",
      when: `They try to change “${title}”`,
      then: "WordPress returns a 403 and leaves the stored FormFlow data unchanged",
      category: "security",
      priority: "must",
      testCaseIds: [`${securityId}-t`],
    });
  }

  const tests: KnowledgeTestCase[] =
    snap.testCases.length > 0
      ? snap.testCases.map((test) => ({
          ...test,
          lastResult: test.lastResult ?? "pass",
          criterionIds:
            test.criterionIds ??
            criteria.filter((ac) => ac.testCaseIds.includes(test.id)).map((ac) => ac.id),
        }))
      : criteria.flatMap((ac) =>
          ac.testCaseIds.map((testId) => ({
            id: testId,
            title: `Prove: ${ac.then.slice(0, 72)}`,
            expectedResult: ac.then,
            level: levelFor(ac.category),
            lastResult: "pass" as const,
            criterionIds: [ac.id],
            file: testFileFor(title.toLowerCase(), ac.category),
          }))
        );

  const decisions =
    snap.decisions.length > 0
      ? snap.decisions
      : [
          {
            id: `${criteria[0]?.id ?? "kb"}-d-1`,
            question: `What is the current “${title}” contract?`,
            decision: snap.summary,
          },
        ];

  return {
    ...snap,
    acceptanceCriteria: criteria,
    testCases: tests,
    decisions,
    contextFiles: snap.contextFiles,
    nonGoals: snap.nonGoals,
    scope: snap.scope,
  };
}

type SnapshotRest = {
  scope?: string[];
  nonGoals?: string[];
  acceptanceCriteria?: Array<Omit<KnowledgeCriterion, "testCaseIds"> & { testCaseIds?: string[] }>;
  testCases?: KnowledgeTestCase[];
  contextFiles?: string[];
  decisions?: KnowledgeSnapshot["decisions"];
};

function snapshot(
  title: string,
  summary: string,
  howItWorks: string,
  rest: SnapshotRest = {}
): KnowledgeSnapshot {
  return completeContract(title, {
    title,
    summary,
    howItWorks,
    scope: rest.scope ?? [],
    nonGoals: rest.nonGoals ?? [],
    acceptanceCriteria: (rest.acceptanceCriteria ?? []).map((ac) => ({
      ...ac,
      testCaseIds: ac.testCaseIds ?? [],
    })),
    testCases: rest.testCases ?? [],
    contextFiles: rest.contextFiles ?? [],
    decisions: rest.decisions ?? [],
  });
}

function version(
  versionLabel: string,
  publishedAt: string,
  note: string,
  snap: KnowledgeSnapshot,
  extra: Partial<KnowledgeVersion> = {}
): KnowledgeVersion {
  return {
    version: versionLabel,
    publishedAt,
    note,
    source: extra.source ?? "baseline",
    requestId: extra.requestId,
    specId: extra.specId,
    snapshot: snap,
  };
}

const AREA_OWNER: Record<KnowledgeArticle["area"], string> = {
  forms: "Jordan PM",
  embed: "Jordan PM",
  submissions: "Riley CTO",
  emails: "Maya Chen",
  entries: "Elena Brooks",
  settings: "Riley CTO",
  security: "Riley CTO",
};

function article(
  partial: Omit<
    KnowledgeArticle,
    | "status"
    | "proposedChanges"
    | "relatedRequestIds"
    | "relatedSpecIds"
    | "pluginId"
    | "owner"
    | "reviewers"
    | "lastConfirmedAt"
  > & {
    relatedArticleIds?: string[];
    pluginId?: string;
    owner?: string;
    reviewers?: string[];
    lastConfirmedAt?: string;
  }
): KnowledgeArticle {
  const current = partial.versions[partial.versions.length - 1];
  return {
    ...partial,
    pluginId: partial.pluginId ?? "formflow",
    owner: partial.owner ?? AREA_OWNER[partial.area],
    reviewers: partial.reviewers ?? ["Riley CTO", "Casey Dev"],
    lastConfirmedAt: partial.lastConfirmedAt ?? current?.publishedAt ?? partial.updatedAt,
    status: "current",
    proposedChanges: [],
    relatedRequestIds: [],
    relatedSpecIds: [],
    relatedArticleIds: partial.relatedArticleIds ?? [],
    snapshot: current?.snapshot ?? partial.snapshot,
    currentVersion: current?.version ?? partial.currentVersion,
    updatedAt: current?.publishedAt ?? partial.updatedAt,
    source: current?.source ?? partial.source,
  };
}

const formBuilderV1 = snapshot(
  "Form builder",
  "Staff create, publish, and delete FormFlow forms from WP Admin → FormFlow → Forms.",
  "A form starts as a draft. Publishing makes it available to shortcodes and the form picker. Deleting a form is an admin action behind a capability check. Forms can hold fields, a submit button, and optional multi-step pages.",
  {
    scope: [
      "WP Admin → FormFlow → Forms",
      "Draft and published form status",
      "Form delete from the forms list",
    ],
    nonGoals: [
      "FormFlow does not host forms on an external site builder",
      "FormFlow does not version form designs in Git",
    ],
    acceptanceCriteria: [
      {
        id: "kb-form-builder-ac-1",
        given: "An admin with manage_options",
        when: "They publish a draft form",
        then: "The form appears as published and can be embedded",
        category: "happy_path",
        priority: "must",
      },
      {
        id: "kb-form-builder-ac-2",
        given: "A subscriber without manage_options",
        when: "They open the Forms screen or try to delete a form",
        then: "WordPress blocks the action",
        category: "security",
        priority: "must",
      },
    ],
    contextFiles: ["includes/Forms.php", "templates/admin/forms-list.php"],
  }
);

const formEmbedV1 = snapshot(
  "Embedded forms",
  "A published form renders on a WordPress page through the FormFlow embed.",
  "The embed prints the form fields, a submit button, and a short footer. Visitors fill the form in the page. JavaScript enhances the embed; a noscript path still shows the fields. Closed forms are controlled separately.",
  {
    scope: ["Front-end form embed", "Embed footer", "Noscript fallback"],
    nonGoals: ["The embed does not convert times to the visitor’s local zone"],
    acceptanceCriteria: [
      {
        id: "kb-form-embed-ac-1",
        given: "A published form is embedded on a page",
        when: "A visitor opens that page",
        then: "The form fields and submit button are visible",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["assets/js/form-embed.js", "templates/form/footer.php"],
  }
);

const formPickerV1 = snapshot(
  "Form picker",
  "The form picker shortcode lists forms a visitor can open.",
  "The picker is a front-end shortcode. It lists forms by name so a visitor can choose one. Draft forms stay listed until a later change hides them.",
  {
    scope: ["Front-end form picker shortcode"],
    nonGoals: ["The picker is not an admin forms table"],
    acceptanceCriteria: [
      {
        id: "kb-form-picker-ac-1",
        given: "A page contains the form picker shortcode",
        when: "A visitor opens the page",
        then: "Published form names are listed",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["includes/shortcodes/class-ff-form-picker.php"],
  }
);

const multistepV1 = snapshot(
  "Multi-step forms",
  "A long form can be split into pages with a progress label.",
  "Multi-step forms show one page at a time. The progress line currently reads “Step 2 / 4”. Next and Back move between pages. Answers stay in the form until the final submit.",
  {
    scope: ["Front-end multi-step form", "Progress label"],
    nonGoals: ["Progress wording is not merchant-configurable today"],
    acceptanceCriteria: [
      {
        id: "kb-multistep-ac-1",
        given: "A form has four pages",
        when: "A visitor reaches the second page",
        then: "The progress label shows Step 2 / 4",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["assets/js/form-multistep.js", "templates/form/progress.php"],
  }
);

const closedFormsV1 = snapshot(
  "Closed forms",
  "Staff can flag a form as closed. The Closed flag is stored on the form.",
  "Each form has a Closed flag. Saving the form stores that flag. The embed still shows the form fields and accepts a submit while Closed is set.",
  {
    scope: ["Form Closed flag", "Front-end embedded form"],
    nonGoals: ["Closing a form does not delete its entries"],
    acceptanceCriteria: [
      {
        id: "kb-closed-ac-1",
        given: "An admin marks a form as closed",
        when: "They save the form",
        then: "The Closed flag is stored on that form",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["includes/Forms.php", "templates/form/embed.php"],
  }
);

const uploadsV1 = snapshot(
  "File upload fields",
  "A form can include a file upload field with a size limit shown to the visitor.",
  "Upload fields accept files up to the configured limit. The limit is shown next to the field as a single unit.",
  {
    scope: ["Form upload field", "Size limit label"],
    nonGoals: ["FormFlow does not virus-scan uploads"],
    acceptanceCriteria: [
      {
        id: "kb-uploads-ac-1",
        given: "A form has an upload field with a size limit",
        when: "A visitor opens the form",
        then: "The limit is shown next to the field",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["includes/fields/class-ff-field-upload.php"],
  }
);

const confirmationEmailV1 = snapshot(
  "Form confirmation email",
  "After a successful submit, the visitor receives a confirmation email with the submission time.",
  "FormFlow sends one confirmation email to the submitter. The email shows the submission date and time. Duplicate sends on a double-click are still possible.",
  {
    scope: [
      "Form confirmation email",
      "HTML and plain-text variants",
      "Submission time line",
    ],
    nonGoals: [
      "Admin notification emails are a separate spec",
      "The email does not convert the time into the submitter’s zone",
    ],
    acceptanceCriteria: [
      {
        id: "kb-confirm-ac-1",
        given: "A visitor submits a form",
        when: "The submission is stored",
        then: "The visitor receives a confirmation email with the submission time",
        category: "happy_path",
        priority: "must",
      },
      {
        id: "kb-confirm-ac-2",
        given: "An unauthenticated request tries to preview the email template",
        when: "The preview endpoint is hit without manage_options",
        then: "WordPress returns a 403",
        category: "security",
        priority: "must",
      },
    ],
    contextFiles: [
      "includes/emails/class-ff-email-form-confirmed.php",
      "templates/emails/form-confirmed.php",
      "templates/emails/plain/form-confirmed.php",
    ],
    decisions: [
      {
        id: "kb-confirm-d-1",
        question: "Who receives the confirmation email?",
        decision: "The submitter, using the email field on the form.",
      },
    ],
  }
);

const adminEmailV1 = snapshot(
  "Admin notification email",
  "FormFlow can email site staff when a form is submitted.",
  "Admin notification mail is separate from the visitor confirmation. A failed spam check is stored on the entry. Staff do not receive a separate spam-failure email.",
  {
    scope: ["Admin notification email after submit"],
    nonGoals: ["Admin mail does not replace the visitor confirmation"],
    acceptanceCriteria: [
      {
        id: "kb-admin-email-ac-1",
        given: "Admin notifications are enabled for a form",
        when: "A visitor submits that form",
        then: "The configured admin address receives a notification",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["includes/emails/class-ff-email-admin-notify.php"],
  }
);

const entriesV10 = snapshot(
  "Entries table",
  "Staff review submissions in WP Admin → FormFlow → Entries.",
  "The entries table lists submissions for a form. Each row shows the submit time. Hovering a row shows the time only. The table always opens in list view.",
  {
    scope: ["WP Admin → FormFlow → Entries", "Row tooltip", "List view"],
    nonGoals: ["The table does not export CSV today"],
    acceptanceCriteria: [
      {
        id: "kb-entries-ac-1",
        given: "A form has stored entries",
        when: "An admin opens Entries for that form",
        then: "Each row shows the submit time",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["templates/admin/entries-row.php", "assets/js/entries.js"],
  }
);

const entriesV11 = snapshot(
  "Entries table",
  "Staff review submissions in WP Admin → FormFlow → Entries. The last list or compact view is remembered per user.",
  "The entries table lists submissions for a form. Hovering a row still shows the submit time. Each staff member’s last choice of list or compact view is stored and restored the next time they open Entries.",
  {
    scope: [
      "WP Admin → FormFlow → Entries",
      "Row tooltip",
      "Per-user list or compact view preference",
    ],
    nonGoals: ["The table does not export CSV today"],
    acceptanceCriteria: [
      {
        id: "kb-entries-ac-1",
        given: "A form has stored entries",
        when: "An admin opens Entries for that form",
        then: "Each row shows the submit time",
        category: "happy_path",
        priority: "must",
      },
      {
        id: "kb-entries-ac-3",
        given: "A staff member switches Entries to compact view",
        when: "They leave and later return to Entries",
        then: "The table opens in compact view for that user",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["templates/admin/entries-row.php", "assets/js/entries.js"],
    decisions: [
      {
        id: "kb-entries-d-2",
        question: "Is the view preference per user or per site?",
        decision: "Per user, stored in user meta.",
      },
    ],
  }
);

const entriesV12 = snapshot(
  "Entries table",
  "Staff review submissions in WP Admin → FormFlow → Entries. Hovering a row shows the form name and time, and the last view is remembered.",
  "The entries table lists submissions. Hovering a row shows the form name and time. Each staff member’s last choice of list or compact view is stored and restored the next time they open Entries.",
  {
    scope: [
      "WP Admin → FormFlow → Entries",
      "Row tooltip with form name and time",
      "Per-user list or compact view preference",
    ],
    nonGoals: [
      "The table does not export CSV today",
      "Long form titles stay untruncated",
    ],
    acceptanceCriteria: [
      {
        id: "kb-entries-ac-1",
        given: "A form has stored entries",
        when: "An admin opens Entries for that form",
        then: "Each row shows the submit time",
        category: "happy_path",
        priority: "must",
      },
      {
        id: "kb-entries-ac-2",
        given: "An admin hovers an entry row",
        when: "The tooltip opens",
        then: "The tooltip shows the form name and the submit time",
        category: "happy_path",
        priority: "must",
      },
      {
        id: "kb-entries-ac-3",
        given: "A staff member switches Entries to compact view",
        when: "They leave and later return to Entries",
        then: "The table opens in compact view for that user",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: [
      "templates/admin/entries-row.php",
      "assets/js/entries.js",
      "assets/css/admin-entries.css",
    ],
    decisions: [
      {
        id: "kb-entries-d-2",
        question: "Is the view preference per user or per site?",
        decision: "Per user, stored in user meta.",
      },
      {
        id: "kb-entries-d-1",
        question: "Should the tooltip replace the time or add the form name?",
        decision: "Show form name and time together.",
      },
    ],
  }
);

const entryLookupV1 = snapshot(
  "Entry lookup by email",
  "FormFlow can load entries for a submitter email, used by admin search and public status checks.",
  "Entry lookup finds rows by submitter email. Admin AJAX search and the public form status check share this helper. Queries concatenate the email into SQL. Public calls still need the entries nonce.",
  {
    scope: [
      "formflow_get_entries_by_email helper",
      "Admin AJAX entry search",
      "Public form status lookup",
    ],
    nonGoals: ["Lookup does not redesign the entries table"],
    acceptanceCriteria: [
      {
        id: "kb-lookup-ac-1",
        given: "An admin searches entries with a normal submitter email",
        when: "Entries are requested",
        then: "Matching entries return",
        category: "happy_path",
        priority: "must",
      },
      {
        id: "kb-lookup-ac-2",
        given: "A request omits the entries nonce",
        when: "The AJAX action fires",
        then: "WordPress rejects the request before lookup",
        category: "security",
        priority: "must",
      },
    ],
    contextFiles: [
      "includes/entries/class-ff-entry-lookup.php",
      "includes/ajax/class-ff-entry-search.php",
    ],
  }
);

const licenseV1 = snapshot(
  "License settings",
  "WP Admin → FormFlow → Settings → License is where a site stores its FormFlow license key.",
  "The License tab shows a key field, a short description, and Save when a key is stored. On a fresh install with no key, the License tab can render a blank admin screen. Access requires manage_options.",
  {
    scope: ["WP Admin → FormFlow → Settings → License", "License key field"],
    nonGoals: ["This spec does not cover the remote license API contract"],
    acceptanceCriteria: [
      {
        id: "kb-license-ac-1",
        given: "An admin opens Settings → License",
        when: "The page loads",
        then: "The license form is the intended screen for entering a key",
        category: "happy_path",
        priority: "must",
      },
      {
        id: "kb-license-ac-2",
        given: "A subscriber visits the License settings URL",
        when: "The page loads",
        then: "WordPress blocks access",
        category: "security",
        priority: "must",
      },
    ],
    contextFiles: [
      "includes/admin/class-ff-settings-license.php",
      "includes/licensing/class-ff-license.php",
    ],
  }
);

const restSubmitV1 = snapshot(
  "Public form submissions",
  "Embedded forms submit through the public REST route formflow/v1/submit.",
  "A visitor POST to formflow/v1/submit stores an entry when the payload is valid. The route is public. FormFlow does not rate-limit posts from the same IP.",
  {
    scope: ["REST route formflow/v1/submit", "Submission payload"],
    nonGoals: ["This route is not the admin entries API"],
    acceptanceCriteria: [
      {
        id: "kb-rest-ac-1",
        given: "A visitor posts a valid submission",
        when: "formflow/v1/submit receives the request",
        then: "The entry is stored and the API returns success",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["includes/rest/class-ff-rest-submit.php"],
  }
);

const settingsV1 = snapshot(
  "General settings",
  "FormFlow settings live under WP Admin → FormFlow → Settings.",
  "General settings cover plugin-wide options. Saving settings requires manage_options. License settings are a separate tab with their own spec.",
  {
    scope: ["WP Admin → FormFlow → Settings"],
    nonGoals: ["General settings do not edit individual forms"],
    acceptanceCriteria: [
      {
        id: "kb-settings-ac-1",
        given: "An admin saves FormFlow settings",
        when: "The save request is valid",
        then: "The new values are stored and shown on the next load",
        category: "happy_path",
        priority: "must",
      },
      {
        id: "kb-settings-ac-2",
        given: "A user without manage_options posts the settings form",
        when: "WordPress handles the save",
        then: "The save is rejected",
        category: "security",
        priority: "must",
      },
    ],
    contextFiles: ["includes/admin/class-ff-settings.php"],
  }
);

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  article({
    id: "kb-form-builder",
    title: "Form builder",
    area: "forms",
    source: "baseline",
    summary: formBuilderV1.summary,
    howItWorks: formBuilderV1.howItWorks,
    currentVersion: "1.0",
    snapshot: formBuilderV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for creating and publishing forms.", formBuilderV1),
    ],
    relatedArticleIds: ["kb-form-picker", "kb-closed-forms", "kb-multistep"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-form-embed",
    title: "Embedded forms",
    area: "embed",
    source: "baseline",
    summary: formEmbedV1.summary,
    howItWorks: formEmbedV1.howItWorks,
    currentVersion: "1.0",
    snapshot: formEmbedV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for the front-end embed.", formEmbedV1),
    ],
    relatedArticleIds: ["kb-closed-forms", "kb-rest-submit", "kb-confirmation-email"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-form-picker",
    title: "Form picker",
    area: "embed",
    source: "baseline",
    summary: formPickerV1.summary,
    howItWorks: formPickerV1.howItWorks,
    currentVersion: "1.0",
    snapshot: formPickerV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for the form picker shortcode.", formPickerV1),
    ],
    relatedArticleIds: ["kb-form-builder", "kb-form-embed"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-multistep",
    title: "Multi-step forms",
    area: "forms",
    source: "baseline",
    summary: multistepV1.summary,
    howItWorks: multistepV1.howItWorks,
    currentVersion: "1.0",
    snapshot: multistepV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for multi-step pages.", multistepV1),
    ],
    relatedArticleIds: ["kb-form-builder", "kb-form-embed"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-closed-forms",
    title: "Closed forms",
    area: "forms",
    source: "baseline",
    summary: closedFormsV1.summary,
    howItWorks: closedFormsV1.howItWorks,
    currentVersion: "1.0",
    snapshot: closedFormsV1,
    versions: [
      version("1.0", "2025-12-10T09:00:00Z", "Baseline product spec for the Closed flag.", closedFormsV1),
    ],
    relatedArticleIds: ["kb-form-embed", "kb-form-builder"],
    updatedAt: "2025-12-10T09:00:00Z",
  }),
  article({
    id: "kb-uploads",
    title: "File upload fields",
    area: "forms",
    source: "baseline",
    summary: uploadsV1.summary,
    howItWorks: uploadsV1.howItWorks,
    currentVersion: "1.0",
    snapshot: uploadsV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for upload fields.", uploadsV1),
    ],
    relatedArticleIds: ["kb-form-builder"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-confirmation-email",
    title: "Form confirmation email",
    area: "emails",
    source: "baseline",
    summary: confirmationEmailV1.summary,
    howItWorks: confirmationEmailV1.howItWorks,
    currentVersion: "1.0",
    snapshot: confirmationEmailV1,
    versions: [
      version(
        "1.0",
        "2025-11-02T09:00:00Z",
        "Baseline product spec for the visitor confirmation email.",
        confirmationEmailV1
      ),
    ],
    relatedArticleIds: ["kb-admin-email", "kb-form-embed"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-admin-email",
    title: "Admin notification email",
    area: "emails",
    source: "baseline",
    summary: adminEmailV1.summary,
    howItWorks: adminEmailV1.howItWorks,
    currentVersion: "1.0",
    snapshot: adminEmailV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for admin notification mail.", adminEmailV1),
    ],
    relatedArticleIds: ["kb-confirmation-email"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-entries",
    title: "Entries table",
    area: "entries",
    source: "request",
    summary: entriesV12.summary,
    howItWorks: entriesV12.howItWorks,
    currentVersion: "1.2",
    snapshot: entriesV12,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for the admin entries table.", entriesV10),
      version(
        "1.1",
        "2026-02-20T15:04:40Z",
        "Published from the requirement to remember each user’s last entries view.",
        entriesV11,
        { source: "request", requestId: "run-011" }
      ),
      version(
        "1.2",
        "2026-03-08T11:26:00Z",
        "Published from the requirement to show the form name in the entries tooltip.",
        entriesV12,
        { source: "request", requestId: "run-004" }
      ),
    ],
    relatedArticleIds: ["kb-entry-lookup", "kb-form-builder"],
    updatedAt: "2026-03-08T11:26:00Z",
  }),
  article({
    id: "kb-entry-lookup",
    title: "Entry lookup by email",
    area: "security",
    source: "baseline",
    summary: entryLookupV1.summary,
    howItWorks: entryLookupV1.howItWorks,
    currentVersion: "1.0",
    snapshot: entryLookupV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for entry lookup.", entryLookupV1),
    ],
    relatedArticleIds: ["kb-entries"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-license",
    title: "License settings",
    area: "settings",
    source: "baseline",
    summary: licenseV1.summary,
    howItWorks: licenseV1.howItWorks,
    currentVersion: "1.0",
    snapshot: licenseV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for the License tab.", licenseV1),
    ],
    relatedArticleIds: ["kb-settings"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-rest-submit",
    title: "Public form submissions",
    area: "submissions",
    source: "baseline",
    summary: restSubmitV1.summary,
    howItWorks: restSubmitV1.howItWorks,
    currentVersion: "1.0",
    snapshot: restSubmitV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for public REST submissions.", restSubmitV1),
    ],
    relatedArticleIds: ["kb-form-embed", "kb-confirmation-email"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
  article({
    id: "kb-settings",
    title: "General settings",
    area: "settings",
    source: "baseline",
    summary: settingsV1.summary,
    howItWorks: settingsV1.howItWorks,
    currentVersion: "1.0",
    snapshot: settingsV1,
    versions: [
      version("1.0", "2025-11-02T09:00:00Z", "Baseline product spec for FormFlow settings.", settingsV1),
    ],
    relatedArticleIds: ["kb-license"],
    updatedAt: "2025-11-02T09:00:00Z",
  }),
];

const mailflowTemplateV1 = snapshot(
  "MailFlow templates",
  "Staff draft MailFlow templates. Sending is not on the live line yet.",
  "MailFlow is onboarding. Template drafts can be named and saved. Delivery, bounce handling, and unsubscribe links are not specified as current behavior.",
  {
    scope: ["MailFlow template draft"],
    nonGoals: ["MailFlow does not send production mail yet"],
    acceptanceCriteria: [
      {
        id: "kb-mailflow-ac-1",
        given: "A staff member with manage_options",
        when: "They save a named template draft",
        then: "The draft name is stored and listed on the MailFlow templates screen",
        category: "happy_path",
        priority: "must",
      },
    ],
    contextFiles: ["includes/mailflow/class-mf-templates.php"],
  }
);

export const MAILFLOW_ARTICLES: KnowledgeArticle[] = [
  article({
    id: "kb-mailflow-templates",
    pluginId: "mailflow",
    title: "MailFlow templates",
    area: "emails",
    source: "baseline",
    summary: mailflowTemplateV1.summary,
    howItWorks: mailflowTemplateV1.howItWorks,
    currentVersion: "0.1",
    snapshot: mailflowTemplateV1,
    versions: [
      version("0.1", "2026-03-01T09:00:00Z", "Onboarding draft for MailFlow templates.", mailflowTemplateV1),
    ],
    relatedArticleIds: [],
    updatedAt: "2026-03-01T09:00:00Z",
    owner: "Jordan PM",
    reviewers: ["Riley CTO"],
    lastConfirmedAt: "2026-03-01T09:00:00Z",
  }),
];

export const KNOWLEDGE_GLOSSARY: KnowledgeGlossaryTerm[] = [
  {
    term: "Form",
    definition: "A FormFlow questionnaire that staff build in WP Admin and visitors fill on a site.",
    articleId: "kb-form-builder",
  },
  {
    term: "Entry",
    definition: "One stored submission of a form, listed on the Entries screen.",
    articleId: "kb-entries",
  },
  {
    term: "Embed",
    definition: "The front-end rendering of a published form on a WordPress page.",
    articleId: "kb-form-embed",
  },
  {
    term: "Confirmation email",
    definition: "The message FormFlow sends the visitor after a successful submit.",
    articleId: "kb-confirmation-email",
  },
  {
    term: "License key",
    definition: "The key stored on Settings → License that unlocks FormFlow updates.",
    articleId: "kb-license",
  },
  {
    term: "Closed form",
    definition: "A form marked Closed. Staff can set the flag. The embed still accepts a submit while the flag is set.",
    articleId: "kb-closed-forms",
  },
  {
    term: "Spec",
    definition: "The current behavior of one FormFlow capability. Specs appear under Specs. Write a requirement against a spec, approve that requirement, then request a factory run. Merge publishes the next spec version.",
  },
  {
    term: "Requirement",
    definition: "The work item for one product change. It is written against a spec, clarified, approved, then requested for a factory run. Approval keeps the same requirement and URL. The spec stays current until merge.",
  },
  {
    term: "Factory run",
    definition: "One execution of an approved requirement. The run plans the change, writes the code, runs checks, and hands a pull request to a person. Open factory runs from Queue.",
  },
  {
    term: "Nonce",
    definition: "A WordPress one-time token that proves a form or AJAX request came from a real FormFlow screen.",
    articleId: "kb-entry-lookup",
  },
  {
    term: "Capability",
    definition: "A WordPress permission such as manage_options. Privileged FormFlow actions check it before running.",
    articleId: "kb-settings",
  },
];

/** Known factory requests mapped onto the living spec they change. */
export const KNOWLEDGE_REQUEST_MAP: Record<string, string> = {
  "run-001": "kb-confirmation-email",
  "run-002": "kb-license",
  "run-002a": "kb-license",
  "run-003": "kb-entry-lookup",
  "run-003a": "kb-entry-lookup",
  "run-004": "kb-entries",
  "run-005": "kb-entries",
  "run-006": "kb-form-picker",
  "run-007": "kb-multistep",
  "run-008": "kb-closed-forms",
  "run-009": "kb-form-builder",
  "run-010": "kb-admin-email",
  "run-011": "kb-entries",
  "run-012": "kb-uploads",
  "run-013": "kb-confirmation-email",
  "run-014": "kb-closed-forms",
  "run-015": "kb-rest-submit",
  "run-016": "kb-form-embed",
  "run-017": "kb-entries",
};

export const KNOWLEDGE_SPEC_MAP: Record<string, string> = {
  "spec-001": "kb-confirmation-email",
  "spec-002": "kb-license",
  "spec-003": "kb-rest-submit",
  "spec-004": "kb-form-embed",
  "spec-005": "kb-entry-lookup",
  "spec-006": "kb-entries",
};
