import { AlertTriangle, ExternalLink } from 'lucide-react';
import { StatusIcon, type StatusIconStatus } from '@/components/motion/status-icon';
import type { TransferTaskState } from '@/shared/types/transfer';

function mapTaskStatus(status: TransferTaskState['status']): StatusIconStatus {
  switch (status) {
    case 'running':
      return 'syncing';
    case 'completed':
      return 'success';
    case 'skipped':
    case 'cancelled':
      return 'warning';
    case 'failed':
      return 'error';
    default:
      return 'idle';
  }
}

export function TransferTaskRow({ task }: { task: TransferTaskState }) {
  return (
    <li className="space-y-1.5 bg-card/50 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <StatusIcon status={mapTaskStatus(task.status)} size={18} decorative />
          <span className="truncate text-sm font-medium text-foreground">{task.title}</span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {task.totalCount > 0 && (
            <span className="font-mono-tech text-muted-foreground">
              {task.completedCount}/{task.totalCount}
            </span>
          )}
          <span className="text-muted-foreground">{task.phaseLabel}</span>
          {task.destinationUrl && (
            <a
              href={task.destinationUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-signal hover:underline"
            >
              <span>Open</span>
              <ExternalLink className="size-3" />
            </a>
          )}
        </div>
      </div>

      {task.warnings.length > 0 && (
        <div className="flex items-start gap-1.5 pl-7 text-xs text-warning">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>{task.warnings.join(' ')}</span>
        </div>
      )}

      {task.error && <div className="pl-7 text-xs text-destructive">{task.error}</div>}
    </li>
  );
}
