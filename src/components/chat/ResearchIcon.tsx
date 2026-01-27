import { cn } from '@/lib/utils';

interface ResearchIconProps {
  className?: string;
  strokeWidth?: number;
}

// Minimal Telescope - A sleek, abstracted telescope silhouette
// Clean lines representing discovery and far-reaching exploration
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
      {/* Telescope tube - angled for dynamic feel */}
      <path d="M21 3L10 14" />
      {/* Lens/eyepiece - small circle at viewing end */}
      <circle cx="8" cy="16" r="3" />
      {/* Stand leg */}
      <path d="M5 19L8 16" />
      {/* Second stand leg */}
      <path d="M11 19L8 16" />
    </svg>
  );
}

// Alternative: Spyglass - Even more minimal single-tube design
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
      {/* Main tube */}
      <path d="M3 21L15 9" />
      {/* Lens ring */}
      <circle cx="17" cy="7" r="4" />
      {/* Lens detail */}
      <circle cx="17" cy="7" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

// Alternative: Abstract Scope - Ultra minimal geometric interpretation  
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
      {/* Diagonal scope line */}
      <path d="M4 20L16 8" />
      {/* Objective lens - larger circle */}
      <circle cx="18" cy="6" r="4" />
      {/* Focus point */}
      <circle cx="18" cy="6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
