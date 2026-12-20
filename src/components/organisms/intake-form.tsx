import { useNavigate } from "react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  Eye,
  MapPin,
  MessageSquareText,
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
import type { RequesterRole, SpecFields } from "@/lib/types";
import { KnowledgeArticlePicker, KnowledgeSourceBanner } from "@/components/molecules/knowledge-source";
import { useRuns } from "@/providers/runs-provider";

const roles: RequesterRole[] = ["support", "pm", "cto", "dev"];
const urgencies: SpecFields["urgency"][] = ["low", "medium", "high", "critical"];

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
  const firstErrorRef = useRef<HTMLTextAreaElement>(null);
  const startingArticle = basedOnArticleId
    ? getKnowledgeArticle(basedOnArticleId)
    : undefined;
  const startingFields = startingArticle
    ? intakeFieldsFromArticle(startingArticle)
    : undefined;

  const [articleId, setArticleId] = useState(basedOnArticleId ?? "");
  const [role, setRole] = useState<RequesterRole>("support");
  const [name, setName] = useState("");
  const [whatUserSees, setWhatUserSees] = useState(startingFields?.whatUserSees ?? "");
  const [whatTheyExpect, setWhatTheyExpect] = useState("");
  const [scenario, setScenario] = useState("");
  const [screenArea, setScreenArea] = useState(startingFields?.screenArea ?? "");
  const [urgency, setUrgency] = useState<SpecFields["urgency"]>("medium");
  const [errors, setErrors] = useState<{ sees?: string; expect?: string }>({});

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
    });

    toast.success("Request started", {
      description: "The factory is asking a few follow-up questions.",
    });
    onComplete?.();
    navigate(`/runs/${run.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="flex gap-3 rounded-xl border border-primary/15 bg-primary/6 p-4 text-sm leading-relaxed text-muted-foreground">
        <MessageSquareText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Write this the way you would explain it to a teammate. After you submit, the factory will ask follow-up questions and then plan, write, and check the change.
        </p>
      </div>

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
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Your name</span>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Optional, e.g. Maya Chen…"
              autoComplete="name"
              className="h-10"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Your role</span>
            <Select value={role} onValueChange={(v) => v && setRole(v as RequesterRole)}>
              <SelectTrigger className="h-10 w-full" aria-label="Your role">
                <SelectValue>{roleLabel[role]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r} value={r}>
                    {roleLabel[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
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
