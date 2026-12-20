import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getAuditEvents,
  getCostPolicy,
  getEvalCases,
  getFactoryUsers,
  getFeedbackInsights,
  getIntakeItems,
  getNotifications,
  getPackRollouts,
  getPluginCatalog,
  getReleases,
} from "@/lib/data";
import { factoryNowIso } from "@/lib/clock";
import type {
  AuditEvent,
  CostPolicy,
  EvalCase,
  FactoryPermission,
  FactoryUser,
  FeedbackInsight,
  IntakeItem,
  NotificationItem,
  PackRollout,
  PluginCatalogItem,
  ReleaseItem,
  ReviewComment,
} from "@/lib/ops-types";

type FactoryContextValue = {
  users: FactoryUser[];
  currentUser: FactoryUser;
  setCurrentUserId: (id: string) => void;
  can: (permission: FactoryPermission) => boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  audit: AuditEvent[];
  recordAudit: (action: string, target: string, detail: string) => void;
  comments: ReviewComment[];
  addComment: (comment: Omit<ReviewComment, "id" | "createdAt" | "author">) => void;
  decisions: Record<string, string>;
  saveDecision: (runId: string, decision: string) => void;
  factoryStopped: boolean;
  setFactoryStopped: (stopped: boolean) => void;
  intake: IntakeItem[];
  dismissedIntake: IntakeItem[];
  acceptIntake: (id: string) => IntakeItem | undefined;
  dismissIntake: (id: string) => void;
  restoreIntake: (id: string) => void;
  linkIntake: (id: string, runId: string) => void;
  evals: EvalCase[];
  runEvals: () => void;
  insights: FeedbackInsight[];
  applyInsight: (id: string) => void;
  releases: ReleaseItem[];
  advanceRelease: (id: string, step: "staging" | "wporg") => void;
  rollbackRelease: (id: string) => void;
  rollouts: PackRollout[];
  setRolloutMode: (pack: PackRollout["pack"], mode: PackRollout["mode"]) => void;
  promotePack: (pack: PackRollout["pack"]) => void;
  costPolicy: CostPolicy;
  ruleDrafts: { incidentId: string; name: string }[];
  draftRuleFromIncident: (incidentId: string, name: string) => void;
  plugins: PluginCatalogItem[];
  selectedPluginId: string;
  setSelectedPluginId: (id: string) => void;
  watchedIds: string[];
  toggleWatch: (requestId: string) => void;
};

const FactoryContext = createContext<FactoryContextValue | null>(null);

function readWatched(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(sessionStorage.getItem("factory-watched") ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function FactoryProvider({ children }: { children: ReactNode }) {
  const users = getFactoryUsers();
  const plugins = getPluginCatalog();
  const [currentUserId, setCurrentUserIdState] = useState(() => {
    if (typeof window === "undefined") return "user-riley";
    return sessionStorage.getItem("factory-user") ?? "user-riley";
  });
  const setCurrentUserId = useCallback((id: string) => {
    setCurrentUserIdState(id);
    sessionStorage.setItem("factory-user", id);
  }, []);
  const currentUser = users.find((user) => user.id === currentUserId) ?? users[2]!;
  const [allNotifications, setAllNotifications] = useState(getNotifications);
  const [audit, setAudit] = useState(getAuditEvents);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [decisions, setDecisions] = useState<Record<string, string>>({});
  const [factoryStopped, setFactoryStoppedState] = useState(false);
  const [intake, setIntake] = useState(getIntakeItems);
  const [dismissedIntake, setDismissedIntake] = useState<IntakeItem[]>([]);
  const intakeRef = useRef(intake);
  const dismissedIntakeRef = useRef(dismissedIntake);
  intakeRef.current = intake;
  dismissedIntakeRef.current = dismissedIntake;
  const [evals, setEvals] = useState(getEvalCases);
  const [insights, setInsights] = useState(getFeedbackInsights);
  const [releases, setReleases] = useState(getReleases);
  const [rollouts, setRollouts] = useState(getPackRollouts);
  const [ruleDrafts, setRuleDrafts] = useState<{ incidentId: string; name: string }[]>([]);
  const [selectedPluginId, setSelectedPluginIdState] = useState(() => {
    if (typeof window === "undefined") return "formflow";
    return sessionStorage.getItem("factory-plugin") ?? "formflow";
  });
  const [watchedIds, setWatchedIds] = useState<string[]>(readWatched);
  const costPolicy = getCostPolicy();

  const can = useCallback(
    (permission: FactoryPermission) => currentUser.permissions.includes(permission),
    [currentUser]
  );

  const notifications = useMemo(
    () =>
      allNotifications.filter(
        (item) => !item.audience || item.audience.includes(currentUser.id)
      ),
    [allNotifications, currentUser.id]
  );

  const recordAudit = useCallback(
    (action: string, target: string, detail: string) => {
      setAudit((prev) => [
        {
          id: `aud-${Date.now()}`,
          at: factoryNowIso(),
          actor: currentUser.name,
          action,
          target,
          detail,
        },
        ...prev,
      ]);
    },
    [currentUser.name]
  );

  const setSelectedPluginId = useCallback((id: string) => {
    setSelectedPluginIdState(id);
    sessionStorage.setItem("factory-plugin", id);
  }, []);

  const toggleWatch = useCallback((requestId: string) => {
    setWatchedIds((prev) => {
      const next = prev.includes(requestId)
        ? prev.filter((id) => id !== requestId)
        : [...prev, requestId];
      sessionStorage.setItem("factory-watched", JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo<FactoryContextValue>(
    () => ({
      users,
      currentUser,
      setCurrentUserId,
      can,
      notifications,
      unreadCount: notifications.filter((item) => item.unread).length,
      markNotificationRead: (id) =>
        setAllNotifications((prev) =>
          prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
        ),
      markAllNotificationsRead: () =>
        setAllNotifications((prev) =>
          prev.map((item) =>
            !item.audience || item.audience.includes(currentUser.id)
              ? { ...item, unread: false }
              : item
          )
        ),
      audit,
      recordAudit,
      comments,
      addComment: (comment) =>
        setComments((prev) => [
          {
            ...comment,
            id: `cmt-${Date.now()}`,
            author: currentUser.name,
            createdAt: factoryNowIso(),
          },
          ...prev,
        ]),
      decisions,
      saveDecision: (runId, decision) =>
        setDecisions((prev) => ({ ...prev, [runId]: decision })),
      factoryStopped,
      setFactoryStopped: (stopped) => {
        setFactoryStoppedState(stopped);
        recordAudit(
          stopped ? "Stopped the factory" : "Started the factory",
          "factory",
          stopped
            ? "New runs and merges are held until the factory is started again."
            : "The factory can plan, write, and merge again."
        );
      },
      intake,
      dismissedIntake,
      acceptIntake: (id) => {
        const item = intake.find((entry) => entry.id === id);
        setIntake((prev) => prev.filter((entry) => entry.id !== id));
        if (item) recordAudit("Accepted intake", item.id, item.title);
        return item;
      },
      dismissIntake: (id) => {
        const item = intakeRef.current.find((entry) => entry.id === id);
        if (!item) return;
        setIntake((prev) => prev.filter((entry) => entry.id !== id));
        setDismissedIntake((prev) => [item, ...prev]);
        recordAudit("Dismissed intake", item.id, item.title);
      },
      restoreIntake: (id) => {
        const item = dismissedIntakeRef.current.find((entry) => entry.id === id);
        if (!item) return;
        setDismissedIntake((prev) => prev.filter((entry) => entry.id !== id));
        setIntake((prev) => (prev.some((entry) => entry.id === id) ? prev : [item, ...prev]));
        recordAudit("Restored intake", item.id, item.title);
      },
      linkIntake: (id, runId) => {
        const item = intake.find((entry) => entry.id === id);
        setIntake((prev) => prev.filter((entry) => entry.id !== id));
        if (item) recordAudit("Linked intake", item.id, `Linked to ${runId}`);
      },
      evals,
      runEvals: () => {
        setEvals((prev) =>
          prev.map((item) =>
            item.candidate === "pending" ? { ...item, candidate: "pass", passAt3: 0.67 } : item
          )
        );
        recordAudit("Ran factory evals", "instructions v1.4", "Golden FormFlow requests replayed.");
      },
      insights,
      applyInsight: (id) => {
        setInsights((prev) =>
          prev.map((item) => (item.id === id ? { ...item, status: "applied" } : item))
        );
        recordAudit("Applied reviewer feedback", id, "The suggestion is now part of factory setup.");
      },
      releases,
      advanceRelease: (id, step) =>
        setReleases((prev) =>
          prev.map((item) =>
            item.id === id
              ? step === "staging"
                ? { ...item, staging: "live", health: item.health === "rolled_back" ? "watch" : item.health }
                : { ...item, wpOrg: "published" }
              : item
          )
        ),
      rollbackRelease: (id) =>
        setReleases((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, health: "rolled_back", staging: "pending" } : item
          )
        ),
      rollouts,
      setRolloutMode: (pack, mode) =>
        setRollouts((prev) =>
          prev.map((item) =>
            item.pack === pack
              ? { ...item, mode, canaryShare: mode === "canary" ? 0.2 : 0 }
              : item
          )
        ),
      promotePack: (pack) =>
        setRollouts((prev) =>
          prev.map((item) =>
            item.pack === pack
              ? { ...item, current: item.candidate, mode: "current", canaryShare: 0 }
              : item
          )
        ),
      costPolicy,
      ruleDrafts,
      draftRuleFromIncident: (incidentId, name) => {
        setRuleDrafts((prev) => [...prev, { incidentId, name }]);
        recordAudit("Drafted a safety rule", incidentId, name);
      },
      plugins,
      selectedPluginId,
      setSelectedPluginId,
      watchedIds,
      toggleWatch,
    }),
    [
      users,
      currentUser,
      can,
      notifications,
      audit,
      recordAudit,
      comments,
      decisions,
      factoryStopped,
      intake,
      dismissedIntake,
      evals,
      insights,
      releases,
      rollouts,
      costPolicy,
      ruleDrafts,
      plugins,
      selectedPluginId,
      setSelectedPluginId,
      watchedIds,
      toggleWatch,
    ]
  );

  return <FactoryContext.Provider value={value}>{children}</FactoryContext.Provider>;
}

export function useFactory() {
  const ctx = useContext(FactoryContext);
  if (!ctx) throw new Error("useFactory must be used within FactoryProvider");
  return ctx;
}
