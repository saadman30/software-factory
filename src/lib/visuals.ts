import {
  BadgeCheck,
  Briefcase,
  CircleAlert,
  CircleCheck,
  Code,
  Eye,
  FilePen,
  GitMerge,
  GitPullRequest,
  Headset,
  Inbox,
  LayoutList,
  Loader,
  Map,
  MessageCircleQuestion,
  PenLine,
  Shield,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { RequesterRole, RunStatus, SpecStatus, StageKey } from "./types";
import type { RunBucket } from "./copy";

export const runStatusIcon: Record<RunStatus, LucideIcon> = {
  draft: FilePen,
  ready: CircleCheck,
  clarifying: MessageCircleQuestion,
  planning: Map,
  awaiting_plan: Map,
  awaiting_local_build: Code,
  generating: PenLine,
  verifying: ShieldCheck,
  passed: Eye,
  failed: CircleAlert,
  needs_human: UserRound,
  paused: Loader,
  cancelled: CircleAlert,
  merged: GitMerge,
};

export const specStatusIcon: Record<SpecStatus, LucideIcon> = {
  draft: FilePen,
  awaiting_approval: CircleCheck,
  closed: BadgeCheck,
  approved: BadgeCheck,
  in_factory: Loader,
  merged: GitMerge,
};

export const stageIcon: Record<StageKey, LucideIcon> = {
  intake: Inbox,
  clarify: MessageCircleQuestion,
  plan: Map,
  generate: Code,
  verify: ShieldCheck,
  present: GitPullRequest,
};

export const roleIcon: Record<RequesterRole, LucideIcon> = {
  support: Headset,
  pm: Briefcase,
  cto: Shield,
  dev: Code,
};

export const bucketIcon: Record<RunBucket | "all", LucideIcon> = {
  all: LayoutList,
  needs_you: UserRound,
  in_progress: Loader,
  failed: CircleAlert,
  done: GitMerge,
};

export function runToneTile(
  tone: "attention" | "progress" | "ready" | "done" | "failed"
): "amber" | "sky" | "emerald" | "muted" | "red" {
  switch (tone) {
    case "attention":
      return "amber";
    case "progress":
      return "sky";
    case "ready":
    case "done":
      return "emerald";
    case "failed":
      return "red";
  }
}

export function runToneRail(
  tone: "attention" | "progress" | "ready" | "done" | "failed"
): string {
  switch (tone) {
    case "attention":
      return "bg-amber-500";
    case "progress":
      return "bg-sky-500";
    case "ready":
    case "done":
      return "bg-emerald-500";
    case "failed":
      return "bg-red-500";
  }
}
