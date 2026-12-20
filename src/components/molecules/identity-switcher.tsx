import { PersonAvatar } from "@/components/atoms/person-avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/ui/select";
import { useFactory } from "@/providers/factory-provider";

export function IdentitySwitcher() {
  const { users, currentUser, setCurrentUserId } = useFactory();

  return (
    <div className="space-y-1.5">
      <p className="px-1 text-[11px] font-medium tracking-wide text-sidebar-foreground/45 uppercase">
        Signed in as
      </p>
      <Select value={currentUser.id} onValueChange={(value) => value && setCurrentUserId(value)}>
        <SelectTrigger className="h-10 w-full bg-sidebar-accent/40" aria-label="Signed-in person">
          <SelectValue>{currentUser.name}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {users.map((user) => (
            <SelectItem key={user.id} value={user.id}>
              {user.name} · {user.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2 px-1 text-xs text-sidebar-foreground/60">
        <PersonAvatar name={currentUser.name} />
        <span>{currentUser.title} permissions</span>
      </div>
    </div>
  );
}
