import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        breach: {
          50: "#fff1f0",
          100: "#ffe1de",
          200: "#ffc7c2",
          300: "#ff9d96",
          400: "#ff6459",
          500: "#ff3126",
          600: "#ed1408",
          700: "#c80d03",
          800: "#a50f07",
          900: "#88140d",
          950: "#4b0502",
        },
        surface: {
          950: "#080808",
          900: "#0f0f0f",
          800: "#161616",
          700: "#1e1e1e",
          600: "#262626",
          500: "#333333",
        },
      },
      fontFamily: {
        mono: ["'JetBrains Mono'", "monospace"],
        display: ["'Bebas Neue'", "sans-serif"],
        body: ["'DM Sans'", "sans-serif"],
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "scan": "scan 2s linear infinite",
        "flicker": "flicker 0.15s infinite",
      },
      keyframes: {
        scan: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100vh)" },
        },
        flicker: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.8" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
