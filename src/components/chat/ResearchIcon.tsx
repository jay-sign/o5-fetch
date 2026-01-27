import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  strokeWidth?: number;
}

// Constellation - Connected nodes representing discovery and insight
// A unique, minimal design suggesting connected knowledge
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
      {/* Central node */}
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
      {/* Radiating lines */}
      <path d="M12 9.5V4" />
      <path d="M12 14.5V20" />
      <path d="M9.5 12H4" />
      <path d="M14.5 12H20" />
      {/* Corner accents */}
      <circle cx="4" cy="4" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="20" cy="20" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

// Alternative: Aperture - A camera iris suggesting focused analysis
export function ResearchIconAperture({ className, strokeWidth = 2 }: ResearchIconProps) {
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
      {/* Outer circle */}
      <circle cx="12" cy="12" r="9" />
      {/* Aperture blades */}
      <path d="M12 3L14 10" />
      <path d="M19.8 8L13 11" />
      <path d="M19.8 16L13 13" />
      <path d="M12 21L10 14" />
      <path d="M4.2 16L11 13" />
      <path d="M4.2 8L11 11" />
    </svg>
  );
}

// Alternative: Spark - A minimal starburst suggesting insight/discovery
export function ResearchIconSpark({ className, strokeWidth = 2.5 }: ResearchIconProps) {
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
      {/* Vertical line */}
      <path d="M12 2V22" />
      {/* Horizontal line */}
      <path d="M2 12H22" />
      {/* Diagonal accents */}
      <path d="M5 5L8 8" />
      <path d="M19 5L16 8" />
      <path d="M5 19L8 16" />
      <path d="M19 19L16 16" />
    </svg>
  );
}

// Alternative: Ripple - Concentric circles with central focus
export function ResearchIconRipple({ className, strokeWidth = 1.75 }: ResearchIconProps) {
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
      {/* Ripple rings */}
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="9" />
    </svg>
  );
}
