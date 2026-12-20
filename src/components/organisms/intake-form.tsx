import { useNavigate } from "react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Eye,
  MapPin,
  Send,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import { Input } from "@/components/atoms/ui/input";
import { Textarea } from "@/components/atoms/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/ui/select";
import { roleLabel, urgencyLabel } from "@/lib/copy";
import { intakeFieldsFromArticle } from "@/lib/knowledge";
import type { SpecFields } from "@/lib/types";
import { KnowledgeArticlePicker, KnowledgeSourceBanner } from "@/components/molecules/knowledge-source";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";

const urgencies: SpecFields["urgency"][] = ["low", "medium", "high", "critical"];

type IntakeDraft = {
  articleId?: string;
  whatUserSees?: string;
  whatTheyExpect?: string;
  scenario?: string;
  screenArea?: string;
  urgency?: SpecFields["urgency"];
};

function readDraft(key: string): IntakeDraft | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null") as IntakeDraft | null;
  } catch {
    return null;
  }
}

export function IntakeForm({
  onComplete,
  basedOnArticleId,
  lockArticle = false,
  onArticleChange,
}: {
  onComplete?: () => void;
  basedOnArticleId?: string;
  lockArticle?: boolean;
  onArticleChange?: (articleId: string) => void;
}) {
  const navigate = useNavigate();
  const { addRun, getKnowledgeArticle } = useRuns();
  const { currentUser } = useFactory();
  const draftKey = `intake-draft:${basedOnArticleId ?? "new"}`;
  const firstErrorRef = useRef<HTMLTextAreaElement>(null);
  const startingArticle = basedOnArticleId
    ? getKnowledgeArticle(basedOnArticleId)
    : undefined;
  const startingFields = startingArticle
    ? intakeFieldsFromArticle(startingArticle)
    : undefined;

  const saved = readDraft(draftKey);
  const [articleId, setArticleId] = useState(basedOnArticleId ?? saved?.articleId ?? "");
  const role = currentUser.role;
  const name = currentUser.name;
  const [whatUserSees, setWhatUserSees] = useState(saved?.whatUserSees ?? startingFields?.whatUserSees ?? "");
  const [whatTheyExpect, setWhatTheyExpect] = useState(saved?.whatTheyExpect ?? "");
  const [scenario, setScenario] = useState(saved?.scenario ?? "");
  const [screenArea, setScreenArea] = useState(saved?.screenArea ?? startingFields?.screenArea ?? "");
  const [urgency, setUrgency] = useState<SpecFields["urgency"]>(saved?.urgency ?? "medium");
  const [errors, setErrors] = useState<{ sees?: string; expect?: string }>({});
  const dirty = Boolean(whatUserSees || whatTheyExpect || scenario || screenArea);

  useEffect(() => {
    sessionStorage.setItem(
      draftKey,
      JSON.stringify({ articleId, whatUserSees, whatTheyExpect, scenario, screenArea, urgency })
    );
  }, [articleId, draftKey, scenario, screenArea, urgency, whatTheyExpect, whatUserSees]);

  useEffect(() => {
    function onLeave(event: BeforeUnloadEvent) {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  function applyArticle(nextId: string) {
    setArticleId(nextId);
    onArticleChange?.(nextId);
    const article = nextId ? getKnowledgeArticle(nextId) : undefined;
    if (!article) return;
    const fields = intakeFieldsFromArticle(article);
    setWhatUserSees(fields.whatUserSees);
    setScreenArea(fields.screenArea);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: { sees?: string; expect?: string } = {};
    if (!whatUserSees.trim()) {
      nextErrors.sees = "Describe what people see today so the factory knows the problem.";
    }
    if (!whatTheyExpect.trim()) {
      nextErrors.expect = "Describe the result you want so the factory knows when the change is done.";
    }
    setErrors(nextErrors);
    if (nextErrors.sees || nextErrors.expect) {
      firstErrorRef.current?.focus();
      return;
    }

    const title =
      whatTheyExpect.trim().length > 72
        ? `${whatTheyExpect.trim().slice(0, 69)}…`
        : whatTheyExpect.trim();

    const spec = [
      whatUserSees.trim(),
      whatTheyExpect.trim(),
      scenario.trim() && `Scenario: ${scenario.trim()}`,
      screenArea.trim() && `Area: ${screenArea.trim()}`,
    ]
      .filter(Boolean)
      .join(" ");

    const run = addRun({
      requesterRole: role,
      requesterName: name.trim() || undefined,
      title,
      spec,
      specFields: {
        whatUserSees: whatUserSees.trim(),
        whatTheyExpect: whatTheyExpect.trim(),
        scenario: scenario.trim(),
        screenArea: screenArea.trim(),
        urgency,
      },
      basedOnArticleId: articleId || undefined,
      newCapability: !articleId,
      livingMatchConfirmed: Boolean(articleId),
    });

    toast.success("Draft request saved", {
      description: "Finish the structured requirements, then send the request to the factory.",
    });
    sessionStorage.removeItem(draftKey);
    onComplete?.();
    navigate(`/requests/${run.id}?tab=requirements`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <p className="text-sm text-muted-foreground">
        Describe the change in plain language. This creates a draft request. Lock a lint-clean spec before the factory plans.
      </p>

      {lockArticle && articleId ? (
        <KnowledgeSourceBanner articleId={articleId} action="change" />
      ) : (
        <KnowledgeArticlePicker value={articleId} onChange={applyArticle} />
      )}

      <fieldset className="space-y-4">
        <legend className="flex items-center gap-2 text-sm font-semibold">
          <UserRound className="size-4 text-primary" aria-hidden="true" />
          Who is asking
        </legend>
        <p className="text-sm text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{name}</span> · {roleLabel[role]}
        </p>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">How urgent is this?</span>
          <Select
            value={urgency}
            onValueChange={(v) => v && setUrgency(v as SpecFields["urgency"])}
          >
            <SelectTrigger className="h-10 w-full" aria-label="Urgency">
              <SelectValue>{urgencyLabel[urgency]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {urgencies.map((u) => (
                <SelectItem key={u} value={u}>
                  {urgencyLabel[u]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="flex items-center gap-2 text-sm font-semibold">
          <Eye className="size-4 text-primary" aria-hidden="true" />
          Describe the problem
        </legend>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">
            What do people see today? <span className="text-destructive">*</span>
          </span>
          <span className="block text-xs text-muted-foreground">
            Include the screen or message, and anything confusing or broken.
          </span>
          <Textarea
            ref={firstErrorRef}
            value={whatUserSees}
            onChange={(e) => {
              setWhatUserSees(e.target.value);
              if (errors.sees) setErrors((prev) => ({ ...prev, sees: undefined }));
            }}
            placeholder="Example: The confirmation email shows a time, but not the time zone…"
            rows={3}
            required
            aria-invalid={Boolean(errors.sees)}
            aria-describedby={errors.sees ? "sees-error" : undefined}
          />
          {errors.sees ? (
            <span id="sees-error" className="block text-sm text-destructive" role="alert">
              {errors.sees}
            </span>
          ) : null}
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">
            What should they see instead? <span className="text-destructive">*</span>
          </span>
          <span className="block text-xs text-muted-foreground">
            Describe the finished result in everyday language.
          </span>
          <Textarea
            value={whatTheyExpect}
            onChange={(e) => {
              setWhatTheyExpect(e.target.value);
              if (errors.expect) setErrors((prev) => ({ ...prev, expect: undefined }));
            }}
            placeholder="Example: The email shows a clear Time zone line under the time…"
            rows={3}
            required
            aria-invalid={Boolean(errors.expect)}
            aria-describedby={errors.expect ? "expect-error" : undefined}
          />
          {errors.expect ? (
            <span id="expect-error" className="block text-sm text-destructive" role="alert">
              {errors.expect}
            </span>
          ) : null}
        </label>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="flex items-center gap-2 text-sm font-semibold">
          <MapPin className="size-4 text-primary" aria-hidden="true" />
          Helpful extra detail
        </legend>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Steps to reproduce</span>
          <span className="block text-xs text-muted-foreground">
            Optional. Walk through how someone hits the problem.
          </span>
          <Textarea
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            placeholder="Example: Submit a form from another country, then open the confirmation email…"
            rows={3}
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Where does this happen?</span>
          <Input
            value={screenArea}
            onChange={(e) => setScreenArea(e.target.value)}
            placeholder="Example: Confirmation email after a form is submitted…"
            className="h-10"
          />
        </label>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button type="submit" size="lg" className="h-10">
          <Send className="size-4" aria-hidden="true" />
          Start this request
        </Button>
      </div>
    </form>
  );
}
