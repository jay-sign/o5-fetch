import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  size?: number;
  strokeWidth?: number;
}

/**
 * Custom Research Icon - "Deep Pulse"
 * A unique, minimal icon representing deep exploration and discovery.
 * Features a central focus point with radiating pulse arcs,
 * symbolizing scanning, analysis, and going deeper into knowledge.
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
      className={cn("shrink-0", className)}
    >
      {/* Central focus point */}
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      
      {/* Inner pulse arc */}
      <path d="M12 5.5a6.5 6.5 0 0 1 6.5 6.5" />
      
      {/* Outer pulse arc */}
      <path d="M12 2a10 10 0 0 1 10 10" />
      
      {/* Subtle depth line - going inward */}
      <path d="M7.5 16.5L5 19" />
    </svg>
  );
}

/**
 * Alternate version - "Constellation" style
 * Three connected nodes forming an abstract discovery pattern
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
      className={cn("shrink-0", className)}
    >
      {/* Main node - center of discovery */}
      <circle cx="12" cy="8" r="2.5" fill="currentColor" stroke="none" />
      
      {/* Connection lines */}
      <path d="M12 10.5v4" />
      <path d="M12 14.5l-5 4" />
      <path d="M12 14.5l5 4" />
      
      {/* Secondary nodes */}
      <circle cx="7" cy="18.5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="17" cy="18.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Minimal version - "Insight Lens"
 * A focused lens with a subtle spark of discovery
 */
export function ResearchIconMinimal({ 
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
      className={cn("shrink-0", className)}
    >
      {/* Main lens circle */}
      <circle cx="11" cy="11" r="7" />
      
      {/* Focus center */}
      <circle cx="11" cy="11" r="2" fill="currentColor" stroke="none" />
      
      {/* Discovery spark */}
      <path d="M20 4l-2 2" />
      <path d="M20 4h-3" />
      <path d="M20 4v3" />
    </svg>
  );
}
