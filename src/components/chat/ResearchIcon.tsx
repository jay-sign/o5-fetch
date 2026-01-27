import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  strokeWidth?: number;
}

// Discovery Prism - A hexagonal lens with a central focal point
// Represents deep analysis and focused discovery
export function ResearchIcon({ className, strokeWidth = 2 }: ResearchIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("w-4 h-4", className)}
    >
      {/* Outer hexagonal lens */}
      <path d="M12 2L21 7V17L12 22L3 17V7L12 2Z" />
      {/* Central focus point with radiating lines */}
      <circle cx="12" cy="12" r="3" />
      {/* Focal rays - representing deep insight */}
      <line x1="12" y1="5" x2="12" y2="9" />
      <line x1="12" y1="15" x2="12" y2="19" />
    </svg>
  );
}

// Alternative: Orbital - Represents exploration and discovery
export function ResearchIconAlt({ className, strokeWidth = 2 }: ResearchIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("w-4 h-4", className)}
    >
      {/* Central sphere */}
      <circle cx="12" cy="12" r="4" />
      {/* Orbital ring - tilted ellipse */}
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-30 12 12)" />
      {/* Small discovery point */}
      <circle cx="19" cy="8" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

// Alternative: Faceted Diamond - Represents clarity and multifaceted analysis  
export function ResearchIconGem({ className, strokeWidth = 2 }: ResearchIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("w-4 h-4", className)}
    >
      {/* Diamond top facets */}
      <path d="M5 9L12 3L19 9" />
      {/* Diamond body */}
      <path d="M5 9L12 21L19 9" />
      {/* Center line - the "deep" insight */}
      <line x1="12" y1="3" x2="12" y2="21" />
      {/* Cross facet */}
      <line x1="5" y1="9" x2="19" y2="9" />
    </svg>
  );
}
