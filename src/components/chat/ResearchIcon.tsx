import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  strokeWidth?: number;
}

/**
 * Custom Research Icon - "Orbital"
 * A minimal, unique icon representing exploration and discovery
 * Features a central focal point with an orbital ring - symbolizing
 * the journey of research orbiting around knowledge
 */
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
      {/* Central focal point */}
      <circle cx="12" cy="12" r="2.5" />
      {/* Orbital ring - tilted ellipse */}
      <ellipse cx="12" cy="12" rx="8" ry="3" transform="rotate(-30 12 12)" />
      {/* Small satellite dot on orbit */}
      <circle cx="18.5" cy="8" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Alternative Research Icon - "Signal Beacon"
 * Represents sending out queries and receiving insights
 */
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
      {/* Base/ground station */}
      <path d="M12 19v-4" />
      <circle cx="12" cy="12" r="2" />
      {/* Signal waves */}
      <path d="M8.5 8.5a5 5 0 0 1 7 0" />
      <path d="M6 6a8 8 0 0 1 12 0" />
    </svg>
  );
}

/**
 * Third option - "Rover Track"
 * Minimal rover-inspired with exploration path
 */
export function ResearchIconRover({ className, strokeWidth = 2 }: ResearchIconProps) {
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
      {/* Rover body - minimal rectangle */}
      <rect x="7" y="10" width="10" height="5" rx="1.5" />
      {/* Antenna/sensor */}
      <path d="M11 10V7" />
      <circle cx="11" cy="6" r="1" />
      {/* Wheels */}
      <circle cx="9" cy="16.5" r="1.5" />
      <circle cx="15" cy="16.5" r="1.5" />
    </svg>
  );
}

export default ResearchIcon;
