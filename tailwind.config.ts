import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", ".never-dark"], // Strictly Light Theme Only
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#177B63",
          hover: "#12634F",
          foreground: "#FFFFFF",
          container: "#E8F4ED",
          "on-container": "#00382B",
        },
        secondary: {
          DEFAULT: "#8DD8C0",
          foreground: "#00382B",
          container: "#F3FFF9",
          "on-container": "#005140",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          low: "#F7F9FA",
          container: "#F1F4F6",
          high: "#E8EDF0",
        },
        ink: {
          DEFAULT: "#18212B",
          muted: "#5B6778",
          subtle: "#7A8699",
        },
        border: {
          DEFAULT: "#E8EDF0",
          strong: "#CBD5E1",
        },
        success: {
          DEFAULT: "#177B63",
          container: "#E8F4ED",
          foreground: "#00382B",
        },
        warning: {
          DEFAULT: "#B56100",
          container: "#FFEDE3",
          foreground: "#4D2600",
        },
        danger: {
          DEFAULT: "#BA1A1A",
          container: "#FFEDEA",
          foreground: "#410002",
        },
        info: {
          DEFAULT: "#006398",
          container: "#E7F2FF",
          foreground: "#001D31",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-arabic)", "system-ui", "sans-serif"],
        arabic: ["var(--font-arabic)", "var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "8px",
        md: "12px",
        lg: "16px",
        xl: "20px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(24, 33, 43, 0.04)",
        "card-hover": "0 12px 28px -6px rgba(24, 33, 43, 0.08)",
        glass: "0 8px 32px -8px rgba(24, 33, 43, 0.08)",
        elevated: "0 20px 50px -12px rgba(24, 33, 43, 0.09)",
      },
    },
  },
  plugins: [],
};

export default config;
