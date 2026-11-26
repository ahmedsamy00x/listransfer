import { ArrowLeft, Download, Pause, Play, RotateCcw } from 'lucide-react';
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/motion/alert';
import { DigitSwap } from '@/components/motion/digit-swap';
import { Button } from '@/components/ui/button';
import { downloadTransferReportJson } from '@/shared/lib/backup';
import type { TransferReport, TransferTaskState } from '@/shared/types/transfer';
import { TransferTaskRow } from './TransferTaskRow';

interface TransferConsoleProps {
  status: 'running' | 'paused' | 'completed';
  tasks: TransferTaskState[];
  rateLimitWaitSeconds: number | null;
  report: TransferReport | null;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
  onRetryFailed: () => void;
  onBackToSelection: () => void;
}

export function TransferConsole({
  status,
  tasks,
  rateLimitWaitSeconds,
  report,
  onPause,
  onResume,
  onCancel,
  onRetryFailed,
  onBackToSelection,
}: TransferConsoleProps) {
  const finishedCount = tasks.filter(
    (t) =>
      t.status === 'completed' ||
      t.status === 'skipped' ||
      t.status === 'failed' ||
      t.status === 'cancelled'
  ).length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const skippedCount = tasks.filter((t) => t.status === 'skipped').length;
  const failedCount = tasks.filter((t) => t.status === 'failed' || t.status === 'cancelled').length;
  const progressPercent = tasks.length === 0 ? 0 : Math.round((finishedCount / tasks.length) * 100);

  return (
    <section aria-label="Transfer progress and report" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            {status === 'completed'
              ? report?.cancelled
                ? 'Transfer cancelled'
                : 'Transfer complete'
              : status === 'paused'
                ? 'Transfer paused'
                : 'Transferring to Deck B...'}
          </h1>
          <p className="font-mono-tech flex items-center gap-1.5 text-xs text-muted-foreground">
            <DigitSwap value={finishedCount} />
            <span>
              of {tasks.length} task(s) processed · {progressPercent}%
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {status === 'running' && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={onPause}>
                <Pause className="size-3.5" />
                <span>Pause</span>
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={onCancel}>
                Cancel
              </Button>
            </>
          )}

          {status === 'paused' && (
            <>
              <Button type="button" variant="default" size="sm" onClick={onResume}>
                <Play className="size-3.5" />
                <span>Resume</span>
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={onCancel}>
                Cancel
              </Button>
            </>
          )}

          {status === 'completed' && (
            <>
              {failedCount > 0 && (
                <Button type="button" variant="default" size="sm" onClick={onRetryFailed}>
                  <RotateCcw className="size-3.5" />
                  <span>Retry failed ({failedCount})</span>
                </Button>
              )}
              {report && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadTransferReportJson(report)}
                >
                  <Download className="size-3.5" />
                  <span>Download report</span>
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" onClick={onBackToSelection}>
                <ArrowLeft className="size-3.5" />
                <span>Back to selection</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Progress Track */}
      <div
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full bg-signal transition-[width] duration-300 ease-[var(--ease-out)]"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {rateLimitWaitSeconds !== null && (
        <Alert variant="warning" className="rounded-xl border border-warning/30">
          <AlertIcon />
          <AlertContent>
            <AlertTitle>Rate limit reached (429)</AlertTitle>
            <AlertDescription>
              Waiting <strong className="font-mono-tech">{rateLimitWaitSeconds}s</strong> before
              automatically resuming requests.
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {status === 'completed' && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-card p-3.5">
            <p className="text-xs text-muted-foreground">Completed</p>
            <p className="font-mono-tech mt-0.5 text-xl font-semibold text-foreground">
              {completedCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3.5">
            <p className="text-xs text-muted-foreground">Skipped</p>
            <p className="font-mono-tech mt-0.5 text-xl font-semibold text-warning">
              {skippedCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3.5">
            <p className="text-xs text-muted-foreground">Failed / Cancelled</p>
            <p className="font-mono-tech mt-0.5 text-xl font-semibold text-foreground">
              {failedCount}
            </p>
          </div>
        </div>
      )}

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {tasks.map((task) => (
          <TransferTaskRow key={task.id} task={task} />
        ))}
      </ul>

      {report && report.skippedLocalTracks.length > 0 && (
        <details className="rounded-xl border border-warning/30 bg-warning/5 p-4">
          <summary className="cursor-pointer text-xs font-semibold text-warning">
            {report.skippedLocalTracks.length} local file(s) skipped (not supported by Spotify Web
            API)
          </summary>
          <ul className="mt-3 space-y-1 text-xs text-foreground">
            {report.skippedLocalTracks.map((item, idx) => (
              <li key={`${item.playlistId}-${idx}`} className="font-mono-tech">
                [{item.playlistName}] {item.trackName}
                {item.artists.length > 0 ? ` — ${item.artists.join(', ')}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
