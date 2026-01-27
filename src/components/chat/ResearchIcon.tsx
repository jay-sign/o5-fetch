import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  strokeWidth?: number;
}

// Minimalist Telescope - Clean, geometric telescope design
// A simple tube with lens, instantly recognizable yet unique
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
      {/* Telescope tube - angled for dynamic feel */}
      <line x1="6" y1="18" x2="16" y2="8" />
      {/* Lens circle at the viewing end */}
      <circle cx="18" cy="6" r="3" />
      {/* Small eyepiece */}
      <circle cx="4.5" cy="19.5" r="1.5" />
    </svg>
  );
}

// Alternative: Spyglass - Elegant extended telescope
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
      {/* Main tube */}
      <line x1="5" y1="19" x2="15" y2="9" />
      {/* Objective lens - larger circle */}
      <circle cx="17.5" cy="6.5" r="4" />
      {/* Inner lens detail */}
      <circle cx="17.5" cy="6.5" r="1.5" />
    </svg>
  );
}

// Alternative: Modern Scope - Geometric and bold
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
      {/* Telescope body */}
      <path d="M4 20L14 10" />
      {/* Lens housing */}
      <path d="M14 10L18 6" />
      {/* Objective lens */}
      <circle cx="19.5" cy="4.5" r="2.5" />
      {/* Tripod legs suggestion */}
      <path d="M4 20L2 22" />
      <path d="M4 20L6 22" />
    </svg>
  );
}
