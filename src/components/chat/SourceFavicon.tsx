import * as React from 'react';
import { Globe } from 'lucide-react';

import { cn } from '@/lib/utils';

type FaviconSize = 'xs' | 'sm' | 'md';

export interface SourceFaviconProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  /** Preferred favicon URL (may fail). */
  src?: string | null;
  /** Domain used for reliable Google favicon fallback. */
  domain: string;
  size?: FaviconSize;
}

function getGoogleFavicon(domain: string, size: FaviconSize) {
  const sz = size === 'xs' ? 32 : 64;
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=${sz}`;
}

/**
 * Stable favicon renderer:
 * - never blanks/flickers to placeholder when `src` changes
 * - never downgrades a previously loaded icon to a broken one
 * - always has a reliable Google favicon fallback
 */
export const SourceFavicon = React.forwardRef<HTMLImageElement, SourceFaviconProps>(
  ({ src, domain, size = 'xs', className, onLoad, onError, ...props }, ref) => {
    const sizeClass =
      size === 'xs'
        ? 'w-3 h-3'
        : size === 'sm'
          ? 'w-4 h-4 sm:w-5 sm:h-5'
          : 'w-5 h-5';

    const googleFavicon = React.useMemo(() => getGoogleFavicon(domain, size), [domain, size]);

    // The image we're currently showing. Only changes after a candidate successfully loads.
    const [displaySrc, setDisplaySrc] = React.useState<string>(() => src || googleFavicon);
    const [hasLoadedOnce, setHasLoadedOnce] = React.useState(false);
    const requestId = React.useRef(0);

    // If the domain changes, reset (this is a different site).
    React.useEffect(() => {
      setDisplaySrc(src || googleFavicon);
      setHasLoadedOnce(false);
      requestId.current += 1;
      // Intentionally NOT depending on `src` to avoid flicker on src upgrades.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [domain, googleFavicon]);

    // Preload upgrades (preferred src) without blanking the current icon.
    React.useEffect(() => {
      if (!src) return;
      if (src === displaySrc) return;

      const id = ++requestId.current;
      const probe = new Image();
      probe.decoding = 'async';
      probe.onload = () => {
        if (requestId.current !== id) return;
        setDisplaySrc(src);
        setHasLoadedOnce(true);
      };
      probe.onerror = () => {
        // Keep the previous icon if we already have one.
        if (requestId.current !== id) return;
        if (!hasLoadedOnce) setDisplaySrc(googleFavicon);
      };
      probe.src = src;
    }, [src, displaySrc, googleFavicon, hasLoadedOnce]);

    return (
      <>
        {!hasLoadedOnce && (
          <Globe
            className={cn(sizeClass, 'text-muted-foreground/40 absolute', className)}
            strokeWidth={1.5}
          />
        )}
        <img
          {...props}
          ref={ref}
          src={displaySrc || googleFavicon}
          alt={props.alt ?? ''}
          className={cn(sizeClass, 'object-contain', !hasLoadedOnce && 'opacity-0', className)}
          loading={props.loading ?? 'eager'}
          onLoad={(e) => {
            setHasLoadedOnce(true);
            onLoad?.(e);
          }}
          onError={(e) => {
            // If the currently displayed src fails, immediately fall back.
            if (displaySrc !== googleFavicon) setDisplaySrc(googleFavicon);
            onError?.(e);
          }}
        />
      </>
    );
  }
);
SourceFavicon.displayName = 'SourceFavicon';
