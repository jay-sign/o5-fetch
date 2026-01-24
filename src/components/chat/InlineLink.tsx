import { ReactNode, useState } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe } from 'lucide-react';

interface InlineLinkProps {
  href: string;
  children: ReactNode;
  variant?: 'default' | 'artifact';
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string) {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
}

// Check if the link text is just a URL (not custom anchor text)
function isUrlText(children: ReactNode, href: string): boolean {
  if (typeof children !== 'string') return false;
  const text = children.trim().toLowerCase();
  const urlLower = href.toLowerCase();
  
  // Check if text is the URL or a variation of it
  return (
    text === urlLower ||
    text === urlLower.replace(/^https?:\/\//, '') ||
    text === urlLower.replace(/^https?:\/\/www\./, '') ||
    text.startsWith('http://') ||
    text.startsWith('https://') ||
    text.startsWith('www.')
  );
}

/**
 * Premium inline link component with favicon and domain chip.
 * Shows as an elegant inline chip for raw URLs, or styled text for custom anchor text.
 */
export function InlineLink({ href, children, variant = 'default' }: InlineLinkProps) {
  const [faviconError, setFaviconError] = useState(false);
  const domain = getDomain(href);
  const isRawUrl = isUrlText(children, href);
  const isArtifact = variant === 'artifact';

  // For custom anchor text (e.g., [click here](url)), show elegant underlined text
  if (!isRawUrl) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-1 transition-colors duration-150",
          isArtifact
            ? cn(
                "text-foreground/90 hover:text-foreground",
                "underline decoration-foreground/20 underline-offset-[3px] decoration-[1.5px]",
                "hover:decoration-foreground/40"
              )
            : cn(
                "text-foreground/85 hover:text-foreground",
                "underline decoration-foreground/15 underline-offset-[3px] decoration-[1px]",
                "hover:decoration-foreground/30"
              )
        )}
      >
        {children}
        <ExternalLink className="w-3 h-3 text-muted-foreground/60 inline-block align-middle" />
      </a>
    );
  }

  // For raw URLs, show as an elegant inline chip with favicon + domain
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 align-baseline",
        "px-2 py-0.5 -my-0.5 rounded-lg",
        "bg-muted/40 hover:bg-muted/60",
        "border border-border/50 hover:border-border",
        "transition-colors duration-150 group",
        "no-underline"
      )}
    >
      {/* Favicon */}
      <span className="w-4 h-4 rounded shrink-0 overflow-hidden flex items-center justify-center bg-muted/30">
        {!faviconError ? (
          <img
            src={getFaviconUrl(domain)}
            alt=""
            className="w-3.5 h-3.5 object-contain"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFaviconError(true)}
          />
        ) : (
          <Globe className="w-3 h-3 text-muted-foreground" />
        )}
      </span>

      {/* Domain */}
      <span className={cn(
        "font-medium truncate max-w-[180px]",
        isArtifact ? "text-[13px]" : "text-[12px]",
        "text-foreground/80 group-hover:text-foreground"
      )}>
        {domain}
      </span>

      <ExternalLink className="w-3 h-3 text-muted-foreground/50 group-hover:text-muted-foreground shrink-0" />
    </a>
  );
}
