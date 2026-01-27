import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  strokeWidth?: number;
}

// Minimal Spyglass - A sleek, abstract telescope
// Clean lines representing focused discovery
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
      {/* Lens circle */}
      <circle cx="9" cy="9" r="5" />
      {/* Handle - angled line */}
      <path d="M13 13L20 20" />
    </svg>
  );
}

// Alternative: Focus Ring - Concentric circles with a spark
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
      {/* Outer ring */}
      <circle cx="12" cy="12" r="8" />
      {/* Inner focus point */}
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      {/* Discovery spark */}
      <path d="M12 2V4" />
      <path d="M12 20V22" />
    </svg>
  );
}

// Alternative: Horizon Lens - Abstract eye/horizon view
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
      {/* Lens arc */}
      <path d="M2 12C2 12 6 6 12 6C18 6 22 12 22 12" />
      <path d="M2 12C2 12 6 18 12 18C18 18 22 12 22 12" />
      {/* Focus point */}
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}