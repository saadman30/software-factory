import { useSyncExternalStore } from "react";
import { factoryNowMs } from "@/lib/clock";
import { formatDate, formatRelativeTime } from "@/lib/format";

function subscribe() {
  return () => {};
}

export function RelativeTime({
  iso,
  prefix,
}: {
  iso: string;
  prefix?: string;
}) {
  const label = useSyncExternalStore(
    subscribe,
    () => formatRelativeTime(iso, factoryNowMs()),
    () => formatDate(iso)
  );

  return (
    <time dateTime={iso} title={formatDate(iso)} suppressHydrationWarning>
      {prefix ? `${prefix} ` : null}
      {label}
    </time>
  );
}
