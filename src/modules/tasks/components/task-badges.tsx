import { Badge } from "@/components/ui/badge";
import {
  formatTaskLabel,
  type TaskPriority,
  type TaskStatus,
} from "../constants/task.constants";

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const variant =
    status === "verified"
      ? ("default" as const)
      : status === "rejected" || status === "cancelled"
        ? ("destructive" as const)
        : status === "in_progress" || status === "completed"
          ? ("secondary" as const)
          : ("outline" as const);

  return (
    <Badge variant={variant} className="capitalize">
      {formatTaskLabel(status)}
    </Badge>
  );
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const classes =
    priority === "urgent"
      ? "border-destructive/50 bg-destructive/10 text-destructive"
      : priority === "high"
        ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400"
        : priority === "medium"
          ? "border-primary/40 bg-primary/10 text-primary"
          : "border-border bg-muted text-muted-foreground";

  return (
    <Badge variant="outline" className={`capitalize ${classes}`}>
      {priority}
    </Badge>
  );
}
