import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/ui/select";
import { useFactory } from "@/providers/factory-provider";

export function PluginSwitcher() {
  const { plugins, selectedPluginId, setSelectedPluginId } = useFactory();
  const selected = plugins.find((plugin) => plugin.id === selectedPluginId) ?? plugins[0];

  return (
    <div className="space-y-1.5">
      <p className="px-1 text-[11px] font-medium tracking-wide text-sidebar-foreground/45 uppercase">
        Plugin
      </p>
      <Select value={selectedPluginId} onValueChange={(value) => value && setSelectedPluginId(value)}>
        <SelectTrigger className="h-10 w-full bg-sidebar-accent/40" aria-label="Selected plugin">
          <SelectValue>{selected?.name ?? "FormFlow"}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {plugins.map((plugin) => (
            <SelectItem key={plugin.id} value={plugin.id}>
              {plugin.name} · {plugin.status}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
