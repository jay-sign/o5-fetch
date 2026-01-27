import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  strokeWidth?: number;
}

// Option 1: "Discovery Lens" - A minimal hexagonal lens with focal point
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
      {/* Hexagonal outer frame - like a camera aperture or lens */}
      <path d="M12 2L20 7V17L12 22L4 17V7L12 2Z" />
      {/* Central focal point */}
      <circle cx="12" cy="12" r="3" />
      {/* Focus lines */}
      <line x1="12" y1="5" x2="12" y2="9" />
      <line x1="12" y1="15" x2="12" y2="19" />
    </svg>
  );
}

// Option 2: "Orbital" - A planet with orbital ring (Saturn-inspired, minimal)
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
      <circle cx="12" cy="12" r="5" />
      {/* Orbital ring - tilted ellipse */}
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-20 12 12)" />
      {/* Small orbiting dot */}
      <circle cx="20" cy="9" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

// Option 3: "Faceted Diamond/Gem" - Represents uncovering valuable insights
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
      {/* Top facets */}
      <path d="M12 2L4 8L12 14L20 8L12 2Z" />
      {/* Bottom point */}
      <path d="M4 8L12 22L20 8" />
      {/* Center line */}
      <line x1="12" y1="14" x2="12" y2="22" />
      {/* Inner facet lines */}
      <line x1="8" y1="5" x2="12" y2="8" />
      <line x1="16" y1="5" x2="12" y2="8" />
    </svg>
  );
}

export default ResearchIcon;
