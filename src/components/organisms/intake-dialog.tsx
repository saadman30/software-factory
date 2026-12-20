import { Plus } from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/atoms/ui/dialog";
import { useState } from "react";
import { IntakeForm } from "@/components/organisms/intake-form";

export function IntakeDialog({
  triggerLabel = "New request",
}: {
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="gap-1.5" />}>
        <Plus className="size-4" aria-hidden="true" />
        {triggerLabel}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New request</DialogTitle>
          <DialogDescription>
            Describe the change in plain language. The factory will ask follow-up questions next.
          </DialogDescription>
        </DialogHeader>
        <IntakeForm onComplete={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
