import {
  Alert,
  AlertAction,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/motion/alert';
import { Button } from '@/components/ui/button';
import { getLoopbackRedirectUrl } from '../lib/pkce';

export function LocalhostWarningBar({ isLocalhost }: { isLocalhost: boolean }) {
  if (!isLocalhost || typeof window === 'undefined') return null;

  const loopbackUrl = getLoopbackRedirectUrl(window.location.href);

  return (
    <Alert variant="warning" className="rounded-lg border border-warning/30">
      <AlertIcon />
      <AlertContent>
        <AlertTitle>Switch from localhost to 127.0.0.1</AlertTitle>
        <AlertDescription>
          Spotify blocks <code className="font-mono-tech">localhost</code> OAuth callbacks. Open{' '}
          <code className="font-mono-tech">127.0.0.1</code> before signing in.
        </AlertDescription>
        <AlertAction>
          <Button asChild size="xs" variant="outline">
            <a href={loopbackUrl}>Switch to 127.0.0.1</a>
          </Button>
        </AlertAction>
      </AlertContent>
    </Alert>
  );
}
