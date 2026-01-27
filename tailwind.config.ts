import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    // Add xs breakpoint for very small screens
    screens: {
      'xs': '480px',
      'sm': '640px',
      'md': '768px',
      'lg': '1024px',
      'xl': '1280px',
      '2xl': '1400px',
    },
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'system-ui', 'sans-serif'],
        serif: ['Instrument Serif', 'Georgia', 'serif'],
        mono: ['SF Mono', 'Fira Code', 'Fira Mono', 'Roboto Mono', 'monospace'],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Surface tokens for subtle backgrounds
        surface: {
          1: "hsl(var(--surface-1))",
          2: "hsl(var(--surface-2))",
          3: "hsl(var(--surface-3))",
          hover: "hsl(var(--surface-hover))",
        },
        // Overlay colors (use with opacity)
        overlay: {
          DEFAULT: "hsl(var(--overlay))",
          heavy: "hsl(var(--overlay-heavy))",
          medium: "hsl(var(--overlay-medium))",
        },
        // Code styling
        code: {
          DEFAULT: "hsl(var(--code-background))",
          foreground: "hsl(var(--code-foreground))",
        },
        // Subtle foreground
        subtle: {
          foreground: "hsl(var(--subtle-foreground))",
        },
        phase: {
          init: "hsl(var(--phase-init))",
          plan: "hsl(var(--phase-plan))",
          search: "hsl(var(--phase-search))",
          critique: "hsl(var(--phase-critique))",
          synthesis: "hsl(var(--phase-synthesis))",
        },
        // Research accent color
        research: {
          DEFAULT: "hsl(var(--research))",
          foreground: "hsl(var(--research-foreground))",
          muted: "hsl(var(--research-muted))",
        },
        // Thinking hierarchy tokens
        thinking: {
          stage: "hsl(var(--thinking-stage))",
          topic: "hsl(var(--thinking-topic))",
          content: "hsl(var(--thinking-content))",
          heading: "hsl(var(--thinking-heading))",
          strong: "hsl(var(--thinking-strong))",
          em: "hsl(var(--thinking-em))",
          "history-topic": "hsl(var(--thinking-history-topic))",
          "history-content": "hsl(var(--thinking-history-content))",
          "history-heading": "hsl(var(--thinking-history-heading))",
          "history-strong": "hsl(var(--thinking-history-strong))",
          "history-em": "hsl(var(--thinking-history-em))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "shimmer": {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "shimmer": "shimmer 1.5s infinite linear",
        "fade-in": "fade-in 0.3s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
