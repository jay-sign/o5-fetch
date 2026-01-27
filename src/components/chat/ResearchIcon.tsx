import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  strokeWidth?: number;
}

// Discovery Prism - A hexagonal lens with a central focal point
// Represents multi-faceted research and focused discovery
export function ResearchIcon({ className, strokeWidth = 2.5 }: ResearchIconProps) {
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
      <path d="M12 2L20 7V17L12 22L4 17V7L12 2Z" />
      {/* Inner focal diamond */}
      <path d="M12 8L15 12L12 16L9 12L12 8Z" />
    </svg>
  );
}

// Alternative: Orbital - Circles representing exploration paths
export function ResearchIconAlt({ className, strokeWidth = 2.5 }: ResearchIconProps) {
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
      {/* Center dot */}
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      {/* Orbital ring */}
      <ellipse cx="12" cy="12" rx="8" ry="4" transform="rotate(-30 12 12)" />
      {/* Second orbital */}
      <ellipse cx="12" cy="12" rx="8" ry="4" transform="rotate(30 12 12)" />
    </svg>
  );
}

// Alternative: Faceted Diamond - Multi-faceted analysis
export function ResearchIconGem({ className, strokeWidth = 2.5 }: ResearchIconProps) {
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
      {/* Top facet */}
      <path d="M12 2L19 8L12 22L5 8L12 2Z" />
      {/* Horizontal division */}
      <path d="M5 8H19" />
      {/* Center lines */}
      <path d="M12 8V22" />
      <path d="M8 8L12 22" />
      <path d="M16 8L12 22" />
    </svg>
  );
}
