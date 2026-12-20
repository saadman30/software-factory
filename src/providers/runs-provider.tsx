import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { shiftDates } from "@/lib/clock";
import { getPlugin, getRuns, getSpecs } from "@/lib/data";
import { latestRun, requestIdFor, runsForRequest } from "@/lib/requests";
import {
  applyWorkflowStatus,
  isFactoryRun,
  latestFactoryRun,
  remapClarifyingRun,
  runHasEnded,
} from "@/lib/workflow";
import {
  canMergeSpec,
  executeSpecTests,
  isSpecReady,
  lintSpec,
  specFromIntake,
} from "@/lib/spec";
import {
  buildKnowledge,
  requirementFromArticle,
  findKnowledgeArticle,
  findRequestSpec,
  specFieldsFromArticle,
  type KnowledgeOverlay,
} from "@/lib/knowledge";
import { readFactorySession, writeFactorySession } from "@/lib/session-store";
import { buildTrace, buildTraces, findTrace, hasFactoryRun } from "@/lib/trace";
import type {
  KnowledgeArticle,
  KnowledgeCatalog,
  KnowledgeRequestSpec,
  Run,
  Spec,
  SpecFields,
  StageKey,
  Trace,
} from "@/lib/types";
import { stageOrder } from "@/lib/copy";

interface NewRunInput {
  requesterRole: Run["requester"]["role"];
  requesterName?: string;
  title: string;
  spec: string;
  specFields: SpecFields;
  basedOnArticleId?: string;
  newCapability?: boolean;
  livingMatchConfirmed?: boolean;
}

interface RunsContextValue {
  runs: Run[];
  specs: Spec[];
  getRunById: (id: string) => Run | undefined;
  getSpecById: (id: string) => Spec | undefined;
  getSpecForRun: (runId: string) => Spec | undefined;
  getRunForSpec: (specId: string) => Run | undefined;
  getRunsForRequest: (runId: string) => Run[];
  getTraces: () => Trace[];
  getTrace: (id: string) => Trace | undefined;
  getTraceForRun: (runId: string) => Trace | undefined;
  getKnowledge: (pluginId?: string) => KnowledgeCatalog;
  getKnowledgeArticle: (id: string, pluginId?: string) => KnowledgeArticle | undefined;
  getKnowledgeForRequest: (requestId: string) => KnowledgeRequestSpec | undefined;
  addRun: (input: NewRunInput) => Run;
  addDraftFromSpec: (spec: Spec, requester?: Run["requester"]) => Spec;
  addRequirement: (spec: Spec, requester?: Run["requester"]) => Spec;
  startChangeFromArticle: (articleId: string) => Spec | undefined;
  ensureSpecForRun: (runId: string) => Spec | undefined;
  updateSpec: (spec: Spec) => void;
  sendToFactory: (runId: string) => void;
  submitRequirement: (specId: string, submittedBy: string) => void;
  approveRequirement: (specId: string, approvedBy: string) => void;
  sendRequirementBack: (specId: string, note: string) => void;
  closeRequirement: (specId: string, closedBy: string, reason: string) => void;
  reopenRequirement: (specId: string) => void;
  startRevision: (specId: string) => void;
  requestFactoryRun: (specId: string) => Run | undefined;
  reviseSpec: (runId: string) => void;
  confirmLivingMatch: (runId: string, articleId?: string, newCapability?: boolean) => void;
  confirmKnowledge: (articleId: string) => void;
  promoteDecision: (articleId: string, question: string, decision: string) => void;
  resolveDrift: (findingId: string, status: "fix_code" | "fix_spec" | "accepted") => void;
  recordWaiver: (specId: string, reason: string, namedBy: string) => void;
  rebaseSpec: (specId: string) => void;
  runSpecTests: (specId: string, commitSha: string) => void;
  mergeBlockReason: (runId: string) => string | null;
  rerunRequest: (
    runId: string,
    options?: { fromStage?: StageKey; promptVersion?: string; rulesVersion?: string }
  ) => Run | undefined;
  updateRunFeedback: (id: string, feedback: string) => void;
  answerClarify: (id: string, answer: string) => void;
  markMerged: (id: string) => void;
  approvePlan: (id: string) => void;
  sendPlanBack: (id: string) => void;
  pauseRun: (id: string) => void;
  resumeRun: (id: string) => void;
  cancelRun: (id: string) => void;
  requestChanges: (id: string) => void;
  recordDecision: (id: string, decision: string) => void;
}

const RunsContext = createContext<RunsContextValue | null>(null);

const roleNames: Record<Run["requester"]["role"], string> = {
  support: "Alex Support",
  pm: "Jordan PM",
  cto: "Riley CTO",
  dev: "Casey Dev",
};

function emptyStages(): Run["stages"] {
  return [
    {
      key: "intake",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "clarify",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "plan",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "generate",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "verify",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "present",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
  ];
}

function buildClarifyThread(spec: string): Run["stages"] {
  const now = new Date();
  const ts = (offsetSec: number) =>
    new Date(now.getTime() + offsetSec * 1000).toISOString();

  return [
    {
      key: "intake",
      status: "done",
      startedAt: ts(0),
      durationSec: 3,
      input: JSON.stringify({ spec }, null, 2),
      output: "Normalized intake; routed to clarifier.",
      logs: ["[intake] accepted", "[intake] routed → clarify"],
    },
    {
      key: "clarify",
      status: "running",
      startedAt: ts(4),
      durationSec: null,
      input: spec,
      output: "Awaiting requester answers",
      logs: ["[clarify] started", "[clarify] waiting for requester"],
      clarifyThread: [
        {
          author: "ai",
          text: "Thanks — I captured the request. Which screen or area should change, and what does success look like for the user?",
          timestamp: ts(6),
        },
        {
          author: "requester",
          text: spec,
          timestamp: ts(20),
        },
        {
          author: "ai",
          text: "Got it. One more: any edge cases (empty state, permissions, email vs admin UI) we should lock into acceptance criteria?",
          timestamp: ts(28),
        },
      ],
      acceptanceCriteria: [
        {
          id: "pending-1",
          text: "Confirm expected vs actual behavior (pending)",
          confirmed: false,
        },
        {
          id: "pending-2",
          text: "Confirm screen/area and urgency (pending)",
          confirmed: false,
        },
      ],
    },
    {
      key: "plan",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "generate",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "verify",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "present",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
  ];
}

function buildFactoryStages(spec: Spec): Run["stages"] {
  const now = new Date();
  const ts = (offsetSec: number) => new Date(now.getTime() + offsetSec * 1000).toISOString();
  return [
    {
      key: "intake",
      status: "done",
      startedAt: ts(0),
      durationSec: 3,
      input: JSON.stringify({ specId: spec.id, version: spec.approvedVersion ?? spec.version ?? "1" }, null, 2),
      output: "Approved requirement received.",
      logs: ["[intake] accepted approved requirement", "[intake] routed → plan"],
    },
    {
      key: "clarify",
      status: "skipped",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "Clarification happened on the requirement before approval.",
      logs: ["[clarify] skipped"],
    },
    {
      key: "plan",
      status: "done",
      startedAt: ts(4),
      durationSec: 28,
      input: spec.intent,
      output: "Plan ready for a person to approve.",
      logs: ["[plan] started", "[plan] waiting for approval"],
      plan: {
        summary: `Smallest FormFlow change for: ${spec.title}`,
        filesToTouch: spec.contextFiles.slice(0, 3).map((path) => ({
          path,
          action: "modify" as const,
          rationale: "Apply the approved requirement.",
        })),
        testsToAdd: spec.testCases.slice(0, 3).map((test) => test.title),
        risks: [
          {
            description: "The change could affect a neighboring FormFlow screen.",
            mitigation: "Keep the diff inside the approved scope.",
          },
        ],
      },
    },
    {
      key: "generate",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "verify",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
    {
      key: "present",
      status: "pending",
      startedAt: null,
      durationSec: null,
      input: "",
      output: "",
      logs: [],
    },
  ];
}

function specFieldsFromSpec(spec: Spec, article?: KnowledgeArticle): SpecFields {
  if (article) return specFieldsFromArticle(article, spec);
  return {
    whatUserSees: spec.intent,
    whatTheyExpect: spec.intent,
    scenario: spec.scope[0] ?? "",
    screenArea: spec.scope[0] ?? "",
    urgency: "medium",
  };
}

export function RunsProvider({ children }: { children: ReactNode }) {
  const saved = typeof window === "undefined" ? null : readFactorySession();
  const seedRuns = (saved?.runs ?? shiftDates(getRuns())).map(remapClarifyingRun);
  const [runs, setRuns] = useState<Run[]>(() => seedRuns);
  const [specs, setSpecs] = useState<Spec[]>(() =>
    (saved?.specs ?? shiftDates(getSpecs())).map((spec) => applyWorkflowStatus(spec, seedRuns))
  );
  const [knowledgeOverlay, setKnowledgeOverlay] = useState<KnowledgeOverlay>(
    () => saved?.knowledge ?? {}
  );

  useEffect(() => {
    writeFactorySession({ runs, specs, knowledge: knowledgeOverlay });
  }, [runs, specs, knowledgeOverlay]);

  const getRunById = useCallback(
    (id: string) => runs.find((r) => r.id === id),
    [runs]
  );

  const getSpecById = useCallback(
    (id: string) => specs.find((s) => s.id === id),
    [specs]
  );

  const getSpecForRun = useCallback(
    (runId: string) => {
      const run = runs.find((r) => r.id === runId);
      if (run?.specId) return specs.find((s) => s.id === run.specId);
      return specs.find((s) => s.runIds.includes(runId));
    },
    [runs, specs]
  );

  const getRunForSpec = useCallback(
    (specId: string) => {
      const spec = specs.find((s) => s.id === specId);
      const linked = spec
        ? spec.runIds
            .map((runId) => runs.find((r) => r.id === runId))
            .filter((run): run is Run => Boolean(run))
        : [];
      if (linked.length > 0) return latestRun(linked);
      return latestRun(runs.filter((r) => r.specId === specId));
    },
    [runs, specs]
  );

  const getRunsForRequest = useCallback(
    (runId: string) => {
      const run = runs.find((item) => item.id === runId);
      if (!run) return [];
      return runsForRequest(runs, requestIdFor(run));
    },
    [runs]
  );

  const getTraces = useCallback(
    () =>
      buildTraces(runs.filter(hasFactoryRun)),
    [runs]
  );

  const getTrace = useCallback(
    (id: string) => findTrace(buildTraces(runs), id),
    [runs]
  );

  const getTraceForRun = useCallback(
    (runId: string) => {
      const run = runs.find((item) => item.id === runId);
      if (!run || !hasFactoryRun(run)) return undefined;
      return buildTrace(run, {
        siblingRuns: runsForRequest(runs, requestIdFor(run)),
      });
    },
    [runs]
  );

  const getKnowledge = useCallback(
    (pluginId = "formflow") =>
      buildKnowledge(runs, specs, { pluginId, overlays: knowledgeOverlay }),
    [runs, specs, knowledgeOverlay]
  );

  const getKnowledgeArticle = useCallback(
    (id: string, pluginId?: string) => {
      if (pluginId) {
        return findKnowledgeArticle(
          buildKnowledge(runs, specs, { pluginId, overlays: knowledgeOverlay }),
          id
        );
      }
      return (
        findKnowledgeArticle(buildKnowledge(runs, specs, { pluginId: "formflow", overlays: knowledgeOverlay }), id) ??
        findKnowledgeArticle(buildKnowledge(runs, specs, { pluginId: "mailflow", overlays: knowledgeOverlay }), id)
      );
    },
    [runs, specs, knowledgeOverlay]
  );

  const getKnowledgeForRequest = useCallback(
    (requestId: string) =>
      findRequestSpec(buildKnowledge(runs, specs, { overlays: knowledgeOverlay }), requestId),
    [runs, specs, knowledgeOverlay]
  );

  const addRun = useCallback(
    (input: NewRunInput) => {
      const id = `run-${Date.now()}`;
      const specId = `spec-${Date.now()}`;
      const createdAt = new Date().toISOString();
      const article = input.basedOnArticleId
        ? findKnowledgeArticle(buildKnowledge(runs, specs), input.basedOnArticleId)
        : undefined;

      const run: Run = {
        id,
        requestId: id,
        title: input.title,
        plugin: getPlugin().name,
        requester: {
          name: input.requesterName ?? roleNames[input.requesterRole],
          role: input.requesterRole,
        },
        status: "draft",
        currentStage: "intake",
        repairAttempts: 0,
        costUsd: 0,
        durationSec: 0,
        promptVersion: "1.3",
        rulesVersion: "0.4",
        model: "claude-sonnet-4",
        createdAt,
        spec: input.spec,
        specFields: input.specFields,
        specId,
        basedOnArticleId: article?.id ?? input.basedOnArticleId,
        basedOnArticleVersion: article?.currentVersion,
        livingMatchConfirmed: Boolean(article?.id || input.livingMatchConfirmed || input.newCapability),
        stages: emptyStages(),
      };

      const spec = specFromIntake(run, specId);
      spec.status = "draft";
      spec.newCapability = Boolean(input.newCapability) && !article;
      spec.livingMatchConfirmed = Boolean(article || input.livingMatchConfirmed || input.newCapability);
      if (article) {
        spec.basedOnArticleId = article.id;
        spec.basedOnArticleVersion = article.currentVersion;
        spec.scope = spec.scope.length > 0 ? spec.scope : [...article.snapshot.scope];
        spec.nonGoals = [...article.snapshot.nonGoals];
        spec.contextFiles = [...article.snapshot.contextFiles];
        spec.resultingHowItWorks = article.snapshot.howItWorks;
        spec.resultingSummary = article.summary;
      }

      setRuns((prev) => [run, ...prev]);
      setSpecs((prev) => [spec, ...prev]);
      return run;
    },
    [runs, specs]
  );

  const addRequirement = useCallback(
    (spec: Spec, requester?: Run["requester"]) => {
      const createdAt = new Date().toISOString();
      const article = spec.basedOnArticleId
        ? findKnowledgeArticle(buildKnowledge(runs, specs), spec.basedOnArticleId)
        : undefined;
      const nextSpec: Spec = {
        ...spec,
        id: spec.id === "spec-draft" ? `spec-${Date.now()}` : spec.id,
        status: "draft",
        runIds: spec.runIds ?? [],
        basedOnArticleId: article?.id ?? spec.basedOnArticleId,
        basedOnArticleVersion: article?.currentVersion ?? spec.basedOnArticleVersion,
        livingMatchConfirmed: Boolean(article?.id ?? spec.basedOnArticleId),
        newCapability: false,
        authorName: requester?.name ?? spec.authorName,
        version: spec.version ?? "1",
        createdAt: spec.createdAt || createdAt,
        updatedAt: createdAt,
      };
      setSpecs((prev) => [nextSpec, ...prev]);
      return nextSpec;
    },
    [runs, specs]
  );

  const addDraftFromSpec = useCallback(
    (spec: Spec, requester?: Run["requester"]) => addRequirement(spec, requester),
    [addRequirement]
  );

  const startChangeFromArticle = useCallback(
    (articleId: string) => {
      const article = findKnowledgeArticle(buildKnowledge(runs, specs), articleId);
      if (!article) return undefined;
      return addRequirement(requirementFromArticle(article, getPlugin().name));
    },
    [addRequirement, runs, specs]
  );

  const ensureSpecForRun = useCallback(
    (runId: string) => {
      const existing = getSpecForRun(runId);
      if (existing) return existing;
      const run = runs.find((item) => item.id === runId);
      if (!run) return undefined;
      const spec = specFromIntake(run, `spec-${Date.now()}`);
      if (run.basedOnArticleId) spec.basedOnArticleId = run.basedOnArticleId;
      setSpecs((prev) => [spec, ...prev]);
      setRuns((prev) =>
        prev.map((item) => (item.id === runId ? { ...item, specId: spec.id } : item))
      );
      return spec;
    },
    [getSpecForRun, runs]
  );

  const updateSpec = useCallback((next: Spec) => {
    if (next.frozenAt) return;
    const article = next.basedOnArticleId
      ? findKnowledgeArticle(buildKnowledge(runs, specs, { overlays: knowledgeOverlay }), next.basedOnArticleId)
      : undefined;
    const ready = isSpecReady(lintSpec(next, { article, requireMatchConfirm: true }));
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setSpecs((prev) => prev.map((spec) => (spec.id === next.id ? stamped : spec)));
    setRuns((prev) =>
      prev.map((run) => {
        if (run.specId !== next.id && !next.runIds.includes(run.id)) return run;
        if (!isFactoryRun(run)) {
          return {
            ...run,
            title: next.title || run.title,
            spec: next.intent || run.spec,
            basedOnArticleId: next.basedOnArticleId,
            basedOnArticleVersion: next.basedOnArticleVersion,
            livingMatchConfirmed: next.livingMatchConfirmed,
            status: ready ? "ready" : "draft",
          };
        }
        return run;
      })
    );
  }, [knowledgeOverlay, runs, specs]);

  const sendToFactory = useCallback((runId: string) => {
    const run = runs.find((item) => item.id === runId);
    if (run?.specId) requestFactoryRun(run.specId);
  }, [runs]);

  const submitRequirement = useCallback((specId: string, submittedBy: string) => {
    const spec = specs.find((item) => item.id === specId);
    if (!spec || spec.status !== "draft") return;
    const article = spec.basedOnArticleId
      ? findKnowledgeArticle(buildKnowledge(runs, specs, { overlays: knowledgeOverlay }), spec.basedOnArticleId)
      : undefined;
    if (!isSpecReady(lintSpec(spec, { article, requireMatchConfirm: true }))) return;
    const now = new Date().toISOString();
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === specId
          ? {
              ...item,
              status: "awaiting_approval",
              submittedAt: now,
              submittedBy,
              approvalNote: undefined,
              updatedAt: now,
            }
          : item
      )
    );
  }, [knowledgeOverlay, runs, specs]);

  const approveRequirement = useCallback((specId: string, approvedBy: string) => {
    const spec = specs.find((item) => item.id === specId);
    if (!spec || spec.status !== "awaiting_approval") return;
    const now = new Date().toISOString();
    const version = spec.version ?? "1";
    const activeRun = latestFactoryRun(spec, runs);
    const restart = Boolean(activeRun && !runHasEnded(activeRun));
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === specId
          ? {
              ...item,
              status: restart ? "in_factory" : "approved",
              approvedBy,
              approvedAt: now,
              approvedVersion: version,
              frozenAt: now,
              approvalNote: undefined,
              revisions: [
                ...(item.revisions ?? []),
                {
                  version,
                  approvedAt: now,
                  approvedBy,
                  title: item.title,
                  intent: item.intent,
                },
              ],
              updatedAt: now,
            }
          : item
      )
    );
    if (restart && activeRun) {
      setRuns((prev) =>
        prev.map((run) =>
          run.id === activeRun.id
            ? {
                ...run,
                status: "awaiting_plan",
                currentStage: "plan",
                governingSpecVersion: version,
                spec: spec.intent,
                title: spec.title,
                stages: buildFactoryStages({ ...spec, approvedVersion: version }),
              }
            : run
        )
      );
    }
  }, [runs, specs]);

  const sendRequirementBack = useCallback((specId: string, note: string) => {
    const text = note.trim();
    if (!text) return;
    const now = new Date().toISOString();
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === specId && item.status === "awaiting_approval"
          ? { ...item, status: "draft", approvalNote: text, frozenAt: undefined, updatedAt: now }
          : item
      )
    );
  }, []);

  const closeRequirement = useCallback((specId: string, closedBy: string, reason: string) => {
    const now = new Date().toISOString();
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === specId && (item.status === "draft" || item.status === "awaiting_approval")
          ? {
              ...item,
              status: "closed",
              closedBy,
              closedAt: now,
              closedReason: reason.trim() || "Closed by the engineering lead.",
              updatedAt: now,
            }
          : item
      )
    );
  }, []);

  const reopenRequirement = useCallback((specId: string) => {
    const now = new Date().toISOString();
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === specId && item.status === "closed"
          ? { ...item, status: "draft", closedAt: undefined, closedBy: undefined, updatedAt: now }
          : item
      )
    );
  }, []);

  const startRevision = useCallback((specId: string) => {
    const spec = specs.find((item) => item.id === specId);
    if (!spec || (spec.status !== "approved" && spec.status !== "in_factory")) return;
    const now = new Date().toISOString();
    const nextVersion = String(Number(spec.version ?? spec.approvedVersion ?? "1") + 1);
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === specId
          ? {
              ...item,
              status: "draft",
              version: nextVersion,
              frozenAt: undefined,
              submittedAt: undefined,
              submittedBy: undefined,
              updatedAt: now,
            }
          : item
      )
    );
  }, [specs]);

  const requestFactoryRun = useCallback((specId: string) => {
    const spec = specs.find((item) => item.id === specId);
    if (!spec || spec.status !== "approved") return undefined;
    const active = latestFactoryRun(spec, runs);
    if (active && !runHasEnded(active)) return active;
    const now = new Date().toISOString();
    const id = `run-${Date.now()}`;
    const article = spec.basedOnArticleId
      ? findKnowledgeArticle(buildKnowledge(runs, specs, { overlays: knowledgeOverlay }), spec.basedOnArticleId)
      : undefined;
    const run: Run = {
      id,
      requestId: spec.id,
      title: spec.title,
      plugin: getPlugin().name,
      requester: {
        name: spec.authorName ?? "Riley CTO",
        role: "cto",
      },
      status: "awaiting_plan",
      currentStage: "plan",
      repairAttempts: 0,
      costUsd: 0.18,
      durationSec: 30,
      promptVersion: "1.3",
      rulesVersion: "0.4",
      model: "claude-sonnet-4",
      createdAt: now,
      spec: spec.intent,
      specFields: specFieldsFromSpec(spec, article),
      specId: spec.id,
      basedOnArticleId: spec.basedOnArticleId,
      basedOnArticleVersion: spec.basedOnArticleVersion,
      governingSpecVersion: spec.approvedVersion ?? spec.version ?? "1",
      livingMatchConfirmed: spec.livingMatchConfirmed,
      stages: buildFactoryStages(spec),
    };
    setRuns((prev) => [run, ...prev]);
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === spec.id
          ? {
              ...item,
              status: "in_factory",
              frozenAt: now,
              runIds: item.runIds.includes(id) ? item.runIds : [...item.runIds, id],
              updatedAt: now,
            }
          : item
      )
    );
    return run;
  }, [knowledgeOverlay, runs, specs]);

  const rerunRequest = useCallback(
    (
      runId: string,
      options?: { fromStage?: StageKey; promptVersion?: string; rulesVersion?: string }
    ) => {
      const source = runs.find((run) => run.id === runId);
      if (!source) return undefined;
      if (source.status === "draft" || source.status === "ready") return undefined;

      const requestId = requestIdFor(source);
      const siblings = runsForRequest(runs, requestId);
      const inFlight = siblings.find((run) =>
        ["clarifying", "planning", "awaiting_plan", "generating", "verifying", "paused"].includes(
          run.status
        )
      );
      if (inFlight) return inFlight;
      if (source.status === "paused" || source.status === "cancelled" || source.status === "awaiting_plan") {
        return undefined;
      }

      const fromStage = options?.fromStage ?? "plan";
      const startIndex = Math.max(stageOrder.indexOf(fromStage), 0);
      const now = new Date().toISOString();
      const id = `run-${Date.now()}`;
      const promptVersion = options?.promptVersion ?? source.promptVersion;
      const rulesVersion = options?.rulesVersion ?? source.rulesVersion;

      const stages = source.stages.map((stage) => {
        const index = stageOrder.indexOf(stage.key);
        if (index < startIndex) {
          return {
            ...stage,
            status: stage.status === "pending" ? ("skipped" as const) : stage.status,
          };
        }
        if (index === startIndex) {
          return {
            ...stage,
            status: "running" as const,
            startedAt: now,
            durationSec: null,
            output: `Re-run started from ${stage.key}.`,
            logs: [`[rerun] started from ${stage.key}`, `prompt v${promptVersion}`, `rules v${rulesVersion}`],
          };
        }
        return {
          key: stage.key,
          status: "pending" as const,
          startedAt: null,
          durationSec: null,
          input: "",
          output: "",
          logs: [],
        };
      });

      const status: Run["status"] =
        fromStage === "clarify"
          ? "clarifying"
          : fromStage === "plan" || fromStage === "intake"
            ? "planning"
            : fromStage === "generate"
              ? "generating"
              : fromStage === "verify"
                ? "verifying"
                : "planning";

      const next: Run = {
        ...source,
        id,
        requestId,
        status: fromStage === "present" ? "planning" : status,
        currentStage: fromStage === "intake" || fromStage === "present" ? "plan" : fromStage,
        repairAttempts: 0,
        costUsd: 0.18,
        durationSec: 12,
        promptVersion,
        rulesVersion,
        createdAt: now,
        reviewerFeedback: undefined,
        stages:
          fromStage === "intake" || fromStage === "present"
            ? stages.map((stage) =>
                stage.key === "plan"
                  ? {
                      ...stage,
                      status: "running" as const,
                      startedAt: now,
                      durationSec: null,
                      output: "Re-run started from planning.",
                      logs: ["[rerun] started from plan"],
                    }
                  : stage.key === "intake" || stage.key === "clarify"
                    ? stage
                    : {
                        key: stage.key,
                        status: "pending" as const,
                        startedAt: null,
                        durationSec: null,
                        input: "",
                        output: "",
                        logs: [],
                      }
              )
            : stages,
      };

      setRuns((prev) => [
        next,
        ...prev.map((run) =>
          requestIdFor(run) === requestId && !run.requestId
            ? { ...run, requestId }
            : run
        ),
      ]);
      setSpecs((prev) =>
        prev.map((spec) =>
          spec.id === source.specId || spec.runIds.includes(source.id)
            ? {
                ...spec,
                runIds: spec.runIds.includes(id) ? spec.runIds : [...spec.runIds, id],
                status: "in_factory",
                updatedAt: now,
              }
            : spec
        )
      );
      return next;
    },
    [runs]
  );

  const updateRunFeedback = useCallback((id: string, feedback: string) => {
    setRuns((prev) =>
      prev.map((r) => (r.id === id ? { ...r, reviewerFeedback: feedback } : r))
    );
  }, []);

  const mergeBlockReason = useCallback(
    (id: string) => {
      const run = runs.find((item) => item.id === id);
      if (!run) return "Request not found.";
      const spec = specs.find((item) => item.id === run.specId || item.runIds.includes(id));
      const article = spec?.basedOnArticleId
        ? findKnowledgeArticle(buildKnowledge(runs, specs, { overlays: knowledgeOverlay }), spec.basedOnArticleId)
        : undefined;
      return canMergeSpec(spec, article);
    },
    [knowledgeOverlay, runs, specs]
  );

  const markMerged = useCallback((id: string) => {
    if (mergeBlockReason(id)) return;
    const now = new Date().toISOString();
    setRuns((prev) =>
      prev.map((run) =>
        run.id === id && run.status !== "failed"
          ? { ...run, status: "merged" as const }
          : run
      )
    );
    setSpecs((prev) =>
      prev.map((spec) =>
        spec.runIds.includes(id) || spec.id === runs.find((run) => run.id === id)?.specId
          ? spec.status === "draft" || spec.status === "awaiting_approval" || spec.status === "closed"
            ? spec
            : { ...spec, status: "approved", updatedAt: now }
          : spec
      )
    );
  }, [mergeBlockReason, runs]);

  const reviseSpec = useCallback((runId: string) => {
    const run = runs.find((item) => item.id === runId);
    const spec = specs.find((item) => item.id === run?.specId || item.runIds.includes(runId));
    if (!spec) return;
    startRevision(spec.id);
  }, [runs, specs, startRevision]);

  const confirmLivingMatch = useCallback(
    (runId: string, articleId?: string, newCapability?: boolean) => {
      const run = runs.find((item) => item.id === runId);
      const spec = specs.find((item) => item.id === run?.specId || item.runIds.includes(runId));
      if (!spec) return;
      const article = articleId
        ? findKnowledgeArticle(buildKnowledge(runs, specs, { overlays: knowledgeOverlay }), articleId)
        : undefined;
      updateSpec({
        ...spec,
        basedOnArticleId: newCapability ? undefined : article?.id ?? spec.basedOnArticleId,
        basedOnArticleVersion: newCapability ? undefined : article?.currentVersion ?? spec.basedOnArticleVersion,
        newCapability: Boolean(newCapability),
        livingMatchConfirmed: true,
        frozenAt: undefined,
      });
    },
    [knowledgeOverlay, runs, specs, updateSpec]
  );

  const confirmKnowledge = useCallback((articleId: string) => {
    setKnowledgeOverlay((prev) => ({
      ...prev,
      confirmedAt: { ...prev.confirmedAt, [articleId]: new Date().toISOString() },
    }));
  }, []);

  const promoteDecision = useCallback((articleId: string, question: string, decision: string) => {
    const text = decision.trim();
    if (!text) return;
    setKnowledgeOverlay((prev) => ({
      ...prev,
      extraDecisions: {
        ...prev.extraDecisions,
        [articleId]: [
          ...(prev.extraDecisions?.[articleId] ?? []),
          { id: `dec-${Date.now()}`, question, decision: text },
        ],
      },
      confirmedAt: { ...prev.confirmedAt, [articleId]: new Date().toISOString() },
    }));
  }, []);

  const resolveDrift = useCallback(
    (findingId: string, status: "fix_code" | "fix_spec" | "accepted") => {
      setKnowledgeOverlay((prev) => ({
        ...prev,
        driftResolutions: { ...prev.driftResolutions, [findingId]: status },
      }));
    },
    []
  );

  const recordWaiver = useCallback((specId: string, reason: string, namedBy: string) => {
    const spec = specs.find((item) => item.id === specId);
    if (!spec || !reason.trim()) return;
    const unmet = spec.acceptanceCriteria.filter((ac) => ac.priority === "must").map((ac) => ac.id);
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === specId
          ? {
              ...item,
              waiver: {
                criterionIds: unmet,
                reason: reason.trim(),
                namedBy,
                at: new Date().toISOString(),
              },
              frozenAt: item.frozenAt,
            }
          : item
      )
    );
  }, [specs]);

  const rebaseSpec = useCallback((specId: string) => {
    const spec = specs.find((item) => item.id === specId);
    if (!spec?.basedOnArticleId) return;
    const article = findKnowledgeArticle(
      buildKnowledge(runs, specs, { overlays: knowledgeOverlay }),
      spec.basedOnArticleId
    );
    if (!article) return;
    setSpecs((prev) =>
      prev.map((item) =>
        item.id === specId
          ? {
              ...item,
              basedOnArticleVersion: article.currentVersion,
              frozenAt: undefined,
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );
  }, [knowledgeOverlay, runs, specs]);

  const runSpecTests = useCallback((specId: string, commitSha: string) => {
    setSpecs((prev) =>
      prev.map((item) => (item.id === specId ? executeSpecTests(item, commitSha) : item))
    );
    setRuns((prev) =>
      prev.map((run) =>
        run.specId === specId || specs.find((spec) => spec.id === specId)?.runIds.includes(run.id)
          ? { ...run, commitSha }
          : run
      )
    );
  }, [specs]);

  const approvePlan = useCallback((id: string) => {
    const now = new Date().toISOString();
    setRuns((prev) =>
      prev.map((run) => {
        if (run.id !== id || run.status !== "awaiting_plan") return run;
        return {
          ...run,
          status: "generating" as const,
          currentStage: "generate" as const,
          stages: run.stages.map((stage) => {
            if (stage.key === "plan") {
              return { ...stage, status: "done" as const, output: "Plan approved by a person." };
            }
            if (stage.key === "generate") {
              return {
                ...stage,
                status: "running" as const,
                startedAt: now,
                output: "Writing the approved change.",
                logs: ["[generate] plan approved", "[generate] started"],
              };
            }
            return stage;
          }),
        };
      })
    );
  }, []);

  const sendPlanBack = useCallback((id: string) => {
    setRuns((prev) =>
      prev.map((run) =>
        run.id === id && run.status === "awaiting_plan"
          ? { ...run, status: "planning" as const, currentStage: "plan" as const }
          : run
      )
    );
  }, []);

  const pauseRun = useCallback((id: string) => {
    setRuns((prev) =>
      prev.map((run) =>
        run.id === id &&
        ["planning", "generating", "verifying", "clarifying", "awaiting_plan"].includes(run.status)
          ? { ...run, status: "paused" as const }
          : run
      )
    );
  }, []);

  const resumeRun = useCallback((id: string) => {
    setRuns((prev) =>
      prev.map((run) => {
        if (run.id !== id || run.status !== "paused") return run;
        const status: Run["status"] =
          run.currentStage === "clarify"
            ? "clarifying"
            : run.currentStage === "plan"
              ? "planning"
              : run.currentStage === "generate"
                ? "generating"
                : run.currentStage === "verify"
                  ? "verifying"
                  : "planning";
        return { ...run, status };
      })
    );
  }, []);

  const cancelRun = useCallback((id: string) => {
    const run = runs.find((item) => item.id === id);
    setRuns((prev) =>
      prev.map((item) =>
        item.id === id && item.status !== "merged" ? { ...item, status: "cancelled" as const } : item
      )
    );
    if (!run?.specId) return;
    setSpecs((prev) =>
      prev.map((spec) =>
        spec.id === run.specId && spec.status === "in_factory"
          ? { ...spec, status: "approved", updatedAt: new Date().toISOString() }
          : spec
      )
    );
  }, [runs]);

  const requestChanges = useCallback((id: string) => {
    setRuns((prev) =>
      prev.map((run) =>
        run.id === id && run.status !== "merged" && run.status !== "cancelled"
          ? { ...run, status: "needs_human" as const }
          : run
      )
    );
  }, []);

  const recordDecision = useCallback((id: string, decision: string) => {
    const text = decision.trim();
    if (!text) return;
    setRuns((prev) =>
      prev.map((run) =>
        run.id === id
          ? {
              ...run,
              reviewerFeedback: text,
              status: run.status === "needs_human" ? ("passed" as const) : run.status,
            }
          : run
      )
    );
  }, []);

  const answerClarify = useCallback((id: string, answer: string) => {
    const text = answer.trim();
    if (!text) return;
    const now = new Date().toISOString();

    setRuns((prev) =>
      prev.map((run) => {
        if (run.id !== id || run.status !== "clarifying") return run;

        const stages = run.stages.map((stage) => {
          if (stage.key === "clarify") {
            return {
              ...stage,
              status: "done" as const,
              durationSec: stage.durationSec ?? 40,
              output: "Requester answered. Criteria locked.",
              logs: [...stage.logs, "[clarify] requester answered"],
              clarifyThread: [
                ...(stage.clarifyThread ?? []),
                { author: "requester" as const, text, timestamp: now },
              ],
              acceptanceCriteria: [
                { id: "ac-answer", text, confirmed: true },
                {
                  id: "ac-expect",
                  text: run.specFields.whatTheyExpect,
                  confirmed: true,
                },
              ],
            };
          }
          if (stage.key === "plan") {
            return {
              ...stage,
              status: "done" as const,
              startedAt: now,
              durationSec: 28,
              input: text,
              output: "Plan ready for a person to approve.",
              logs: ["[plan] started", "[plan] waiting for approval"],
              plan: {
                summary: `Smallest FormFlow change for: ${run.title}`,
                filesToTouch: [
                  {
                    path: "includes/class-formflow-plugin.php",
                    action: "modify" as const,
                    rationale: "Apply the requested behavior in the plugin core.",
                  },
                ],
                testsToAdd: ["Cover the confirmed acceptance criteria"],
                risks: [
                  {
                    description: "The change could affect a nearby FormFlow screen.",
                    mitigation: "Keep the diff inside the confirmed scope.",
                  },
                ],
              },
            };
          }
          return stage;
        });

        return {
          ...run,
          status: "awaiting_plan" as const,
          currentStage: "plan" as const,
          stages,
        };
      })
    );
  }, []);

  const value = useMemo(
    () => ({
      runs,
      specs,
      getRunById,
      getSpecById,
      getSpecForRun,
      getRunForSpec,
      getRunsForRequest,
      getTraces,
      getTrace,
      getTraceForRun,
      getKnowledge,
      getKnowledgeArticle,
      getKnowledgeForRequest,
      addRun,
      addDraftFromSpec,
      addRequirement,
      startChangeFromArticle,
      ensureSpecForRun,
      updateSpec,
      sendToFactory,
      submitRequirement,
      approveRequirement,
      sendRequirementBack,
      closeRequirement,
      reopenRequirement,
      startRevision,
      requestFactoryRun,
      reviseSpec,
      confirmLivingMatch,
      confirmKnowledge,
      promoteDecision,
      resolveDrift,
      recordWaiver,
      rebaseSpec,
      runSpecTests,
      mergeBlockReason,
      rerunRequest,
      updateRunFeedback,
      answerClarify,
      markMerged,
      approvePlan,
      sendPlanBack,
      pauseRun,
      resumeRun,
      cancelRun,
      requestChanges,
      recordDecision,
    }),
    [
      runs,
      specs,
      getRunById,
      getSpecById,
      getSpecForRun,
      getRunForSpec,
      getRunsForRequest,
      getTraces,
      getTrace,
      getTraceForRun,
      getKnowledge,
      getKnowledgeArticle,
      getKnowledgeForRequest,
      addRun,
      addDraftFromSpec,
      addRequirement,
      startChangeFromArticle,
      ensureSpecForRun,
      updateSpec,
      sendToFactory,
      submitRequirement,
      approveRequirement,
      sendRequirementBack,
      closeRequirement,
      reopenRequirement,
      startRevision,
      requestFactoryRun,
      reviseSpec,
      confirmLivingMatch,
      confirmKnowledge,
      promoteDecision,
      resolveDrift,
      recordWaiver,
      rebaseSpec,
      runSpecTests,
      mergeBlockReason,
      rerunRequest,
      updateRunFeedback,
      answerClarify,
      markMerged,
      approvePlan,
      sendPlanBack,
      pauseRun,
      resumeRun,
      cancelRun,
      requestChanges,
      recordDecision,
    ]
  );

  return <RunsContext.Provider value={value}>{children}</RunsContext.Provider>;
}

export function useRuns() {
  const ctx = useContext(RunsContext);
  if (!ctx) throw new Error("useRuns must be used within RunsProvider");
  return ctx;
}
