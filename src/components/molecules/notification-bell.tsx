import { Bell } from "lucide-react";
import { Link } from "@/components/atoms/link";
import { Button } from "@/components/atoms/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/atoms/ui/dropdown-menu";
import { RelativeTime } from "@/components/atoms/relative-time";
import { useFactory } from "@/providers/factory-provider";

export function NotificationBell() {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } =
    useFactory();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="relative size-9 border-sidebar-border bg-sidebar-accent/50 text-sidebar-foreground hover:bg-sidebar-accent"
            aria-label="Notifications"
          />
        }
      >
        <Bell className="size-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
            {unreadCount}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-2">
        <div className="mb-2 flex items-center justify-between px-1">
          <p className="text-sm font-medium">What needs a person</p>
          <button
            type="button"
            className="text-xs text-primary hover:underline"
            onClick={markAllNotificationsRead}
          >
            Mark all read
          </button>
        </div>
        {notifications.length === 0 ? (
          <p className="px-1 py-3 text-sm text-muted-foreground">Nothing is waiting.</p>
        ) : (
          notifications.map((item) => (
            <DropdownMenuItem
              key={item.id}
              className="flex cursor-pointer flex-col items-start gap-0.5 py-2"
              onClick={() => markNotificationRead(item.id)}
              render={<Link href={item.href} />}
            >
              <span className={item.unread ? "font-medium" : "text-muted-foreground"}>
                {item.title}
              </span>
              <span className="text-xs text-muted-foreground">{item.body}</span>
              <span className="text-[11px] text-muted-foreground">
                <RelativeTime iso={item.createdAt} />
              </span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
