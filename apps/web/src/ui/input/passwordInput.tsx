import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './button';
import { Input } from './input';

/**
 * A password field with the reveal toggle inside it.
 *
 * Chromium draws its own reveal button and the other engines do not, so the
 * control is ours on every browser or on none. It is a `type="button"` inside
 * the form, which is what keeps Enter submitting rather than toggling, and the
 * revealed state lives in this component alone — nothing reads it back, and it
 * resets to hidden whenever the field is mounted again.
 */
export const PasswordInput = ({
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type'>) => {
  const [isVisible, setIsVisible] = useState(false);
  const label = isVisible ? 'Hide password' : 'Show password';

  return (
    <div className="relative">
      {/* Room for the button, so a long password does not run under it. */}
      <Input
        className={cn('pr-10', className)}
        type={isVisible ? 'text' : 'password'}
        {...props}
      />
      <Button
        aria-label={label}
        aria-pressed={isVisible}
        className="absolute inset-y-0 right-1 my-auto text-muted-foreground"
        onClick={() => setIsVisible((previous) => !previous)}
        size="icon-sm"
        title={label}
        type="button"
        variant="ghost"
      >
        {isVisible ? <EyeOffIcon /> : <EyeIcon />}
      </Button>
    </div>
  );
};
