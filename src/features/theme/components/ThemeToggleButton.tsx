import { Moon, Sun } from 'lucide-react';
import { ActionSwapBlurIcon } from '@/components/motion/action-swap-blur';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useThemeMode } from '../ThemeContext';

export function ThemeToggleButton() {
  const { theme, toggleTheme } = useThemeMode();
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={toggleTheme}
          aria-label={label}
          className="text-muted-foreground hover:text-foreground"
        >
          <ActionSwapBlurIcon value={theme}>
            {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </ActionSwapBlurIcon>
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
