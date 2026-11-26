import { useState } from 'react';
import { ExternalLink, KeyRound, Sparkles } from 'lucide-react';
import { StatefulButton, type ButtonState } from '@/components/motion/button/stateful';
import { CopyButton } from '@/components/motion/copy-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { RECOMMENDED_REDIRECT_URI } from '@/features/auth/lib/pkce';

interface SetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  onSaveClientId: (clientId: string) => void;
  onEnterDemoMode: () => void;
}

export function SetupDialog({
  open,
  onOpenChange,
  clientId,
  onSaveClientId,
  onEnterDemoMode,
}: SetupDialogProps) {
  const [draftClientId, setDraftClientId] = useState(clientId);
  const [saveState, setSaveState] = useState<ButtonState>('idle');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = draftClientId.trim();
    if (!cleaned || cleaned.length < 16) {
      setValidationError('Paste the 32-character Client ID from your Spotify Developer app.');
      setSaveState('error');
      setTimeout(() => setSaveState('idle'), 1500);
      return;
    }
    setValidationError(null);
    setSaveState('success');
    onSaveClientId(cleaned);
    setTimeout(() => {
      setSaveState('idle');
      onOpenChange(false);
    }, 550);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border border-border bg-card sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <KeyRound className="size-4 text-signal" />
            <span>Spotify Developer App Setup</span>
          </DialogTitle>
          <DialogDescription>
            Listransfer runs locally with PKCE OAuth. Create a personal Development Mode app on your
            Premium account and allowlist your old account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 rounded-lg bg-muted/70 p-3.5 text-xs">
          <div className="flex items-start gap-2.5">
            <span className="font-mono-tech flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              1
            </span>
            <p className="leading-relaxed text-muted-foreground">
              Sign into the{' '}
              <a
                href="https://developer.spotify.com/dashboard"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
              >
                Spotify Developer Dashboard
                <ExternalLink className="size-3" />
              </a>{' '}
              with your <strong className="text-foreground">new Premium account</strong> and click{' '}
              <strong className="text-foreground">Create app</strong> (select{' '}
              <strong className="text-foreground">Web API</strong>).
            </p>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="font-mono-tech flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              2
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-muted-foreground">
                Add this exact loopback <strong className="text-foreground">Redirect URI</strong>:
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="font-mono-tech rounded-md border border-border bg-background px-2.5 py-1 text-[11px] text-foreground select-all">
                  {RECOMMENDED_REDIRECT_URI}
                </code>
                <CopyButton value={RECOMMENDED_REDIRECT_URI} showLabel />
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="font-mono-tech flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              3
            </span>
            <p className="leading-relaxed text-muted-foreground">
              In <strong className="text-foreground">Settings → User Management</strong>, add your{' '}
              <strong className="text-foreground">old (non-Premium) Spotify email</strong>. Only the
              app owner needs Premium.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="setup-client-id"
              className="block text-xs font-medium text-muted-foreground"
            >
              Spotify Client ID
            </label>
            <Input
              id="setup-client-id"
              value={draftClientId}
              onChange={(e) => {
                setDraftClientId(e.target.value);
                setValidationError(null);
                if (saveState !== 'idle') setSaveState('idle');
              }}
              placeholder="e.g. 9f3c8b2a1e4d..."
              spellCheck={false}
              autoComplete="off"
              className="font-mono-tech h-9 bg-background text-xs"
            />
            {validationError && (
              <p className="text-xs font-medium text-destructive">{validationError}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onEnterDemoMode();
                onOpenChange(false);
              }}
            >
              <Sparkles className="size-3.5 text-warning" />
              <span>Preview with sample library</span>
            </Button>

            <StatefulButton
              type="submit"
              state={saveState}
              successText="Saved"
              errorText="Invalid ID"
              size="sm"
              className="rounded-lg"
            >
              Save Client ID
            </StatefulButton>
          </div>
        </form>

        <Separator />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Stored strictly in browser <code className="font-mono-tech">localStorage</code>; OAuth
          tokens live in <code className="font-mono-tech">sessionStorage</code> and never leave your
          machine.
        </p>
      </DialogContent>
    </Dialog>
  );
}
