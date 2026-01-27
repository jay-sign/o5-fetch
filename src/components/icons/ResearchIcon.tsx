import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  size?: number;
  strokeWidth?: number;
}

/**
 * Custom Research Icon - A minimal "discovery prism" design
 * Represents breaking down complex topics into clear insights
 */
export function ResearchIcon({ 
  className, 
  size = 24, 
  strokeWidth = 2 
}: ResearchIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("", className)}
    >
      {/* Outer hexagonal lens shape */}
      <path d="M12 2L20 7V17L12 22L4 17V7L12 2Z" />
      
      {/* Inner focal point - small diamond */}
      <path d="M12 9L14.5 12L12 15L9.5 12L12 9Z" />
      
      {/* Radiating insight lines */}
      <line x1="12" y1="2" x2="12" y2="6" />
      <line x1="12" y1="18" x2="12" y2="22" />
    </svg>
  );
}

/**
 * Alternative: Minimal orbital discovery icon
 */
export function ResearchIconAlt({ 
  className, 
  size = 24, 
  strokeWidth = 2 
}: ResearchIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("", className)}
    >
      {/* Tilted orbital ring */}
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-30 12 12)" />
      
      {/* Center discovery point */}
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      
      {/* Accent spark */}
      <line x1="18" y1="6" x2="20" y2="4" />
    </svg>
  );
}

/**
 * Alternative: Minimal prism/gem icon
 */
export function ResearchIconGem({ 
  className, 
  size = 24, 
  strokeWidth = 2 
}: ResearchIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("", className)}
    >
      {/* Top facet */}
      <path d="M6 9L12 3L18 9" />
      
      {/* Middle band */}
      <path d="M3 9H21" />
      
      {/* Bottom point */}
      <path d="M3 9L12 21L21 9" />
      
      {/* Internal facet lines */}
      <line x1="12" y1="3" x2="12" y2="21" />
      <line x1="6" y1="9" x2="12" y2="21" />
      <line x1="18" y1="9" x2="12" y2="21" />
    </svg>
  );
}
