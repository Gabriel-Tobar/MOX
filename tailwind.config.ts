import type { Config } from "tailwindcss";

/**
 * Design tokens do MOX.
 * As cores usam variáveis CSS (definidas em globals.css) para que o mesmo
 * componente funcione nos temas escuro (padrão) e claro sem reescrever classes.
 */
const config: Config = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        "surface-2": "rgb(var(--surface-2) / <alpha-value>)",
        "surface-3": "rgb(var(--surface-3) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        "line-2": "rgb(var(--line-2) / <alpha-value>)",
        text: "rgb(var(--text) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        dim: "rgb(var(--dim) / <alpha-value>)",
        lime: {
          DEFAULT: "rgb(var(--accent) / <alpha-value>)",
          soft: "rgb(var(--accent-soft) / <alpha-value>)",
          ink: "rgb(var(--accent-ink) / <alpha-value>)",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        ui: ["var(--font-ui)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "18px",
        pill: "100px",
      },
      boxShadow: {
        glow: "0 10px 34px -12px rgb(var(--accent) / 0.55)",
        card: "0 22px 50px -30px rgb(0 0 0 / 0.65)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "none" },
        },
        "spin-slow": {
          to: { transform: "rotate(360deg)" },
        },
        radar: {
          "0%": { transform: "scale(0.4)", opacity: "0.8" },
          "70%,100%": { transform: "scale(3.4)", opacity: "0" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "dash-flow": {
          to: { strokeDashoffset: "-90" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.7s cubic-bezier(0.16,0.8,0.3,1) both",
        "spin-slow": "spin-slow 8s linear infinite",
        radar: "radar 3.4s cubic-bezier(0.15,0.6,0.3,1) infinite",
        shimmer: "shimmer 1.8s ease-in-out infinite",
        "dash-flow": "dash-flow 9s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
