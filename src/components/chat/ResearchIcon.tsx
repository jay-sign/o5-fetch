import { SVGProps } from 'react';

interface ResearchIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

// Discovery Prism - A unique hexagonal lens with central focal point
// Represents looking deeper, multi-faceted research, and focused discovery
export function ResearchIcon({ size = 16, className, ...props }: ResearchIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {/* Outer hexagonal lens frame */}
      <path
        d="M12 2L21 7V17L12 22L3 17V7L12 2Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Central focal point with discovery rays */}
      <circle
        cx="12"
        cy="12"
        r="3"
        stroke="currentColor"
        strokeWidth="1.75"
        fill="none"
      />
      {/* Converging discovery lines */}
      <path
        d="M12 5V9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12 15V19"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M6 8.5L9.5 10.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M14.5 13.5L18 15.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M6 15.5L9.5 13.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M14.5 10.5L18 8.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Alternative: Orbital Discovery - A simplified orbital path with focus point
export function ResearchIconAlt({ size = 16, className, ...props }: ResearchIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {/* Main orbital ring */}
      <ellipse
        cx="12"
        cy="12"
        rx="9"
        ry="4"
        transform="rotate(-30 12 12)"
        stroke="currentColor"
        strokeWidth="1.75"
        fill="none"
      />
      {/* Secondary orbital ring */}
      <ellipse
        cx="12"
        cy="12"
        rx="9"
        ry="4"
        transform="rotate(30 12 12)"
        stroke="currentColor"
        strokeWidth="1.75"
        fill="none"
      />
      {/* Central discovery point */}
      <circle
        cx="12"
        cy="12"
        r="2.5"
        fill="currentColor"
      />
    </svg>
  );
}

// Alternative: Faceted Diamond - A gem-like prism representing multifaceted analysis
export function ResearchIconGem({ size = 16, className, ...props }: ResearchIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {/* Top crown */}
      <path
        d="M4 9L12 3L20 9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Girdle line */}
      <path
        d="M4 9H20"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Bottom pavilion */}
      <path
        d="M4 9L12 21L20 9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Internal facet lines */}
      <path
        d="M8 9L12 21L16 9"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.6"
      />
      <path
        d="M12 3L8 9M12 3L16 9"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.6"
      />
    </svg>
  );
}
