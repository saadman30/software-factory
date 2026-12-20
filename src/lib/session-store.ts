import type { KnowledgeOverlay } from "./knowledge";
import type { Run, Spec } from "./types";

const KEY = "sf-factory-session-v2";

export type FactorySession = {
  runs: Run[];
  specs: Spec[];
  knowledge: KnowledgeOverlay;
};

export function readFactorySession(): FactorySession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as FactorySession;
  } catch {
    return null;
  }
}

export function writeFactorySession(session: FactorySession): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(session));
}

export function livingSpecYamlName(articleId: string, version: string, pluginId = "formflow"): string {
  return `specs/${pluginId}/${articleId}@${version}.yaml`;
}
