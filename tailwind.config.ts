import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Inter Tight"',
          '"Inter"',
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        "brand-gray": "#1A1A1A",
        iris: {
          bg: "#0E0E0E",
          surface: "#151515",
          tile: "#1D1D1D",
          muted: "#8C8C8C",
          dim: "#6E6E6E",
          blue: "#2F6BFF",
          indigo: "#435BF8",
          violet: "#5A4CF5",
        },
        industrial: {
          bg: "#0E0E0E",
          card: "rgba(21, 21, 21, 0.88)",
          crimson: "#5A4CF5",
          amber: "#435BF8",
          emerald: "#38BDF8",
          cyan: "#2F6BFF",
        },
      },
      keyframes: {
        wavePulse: {
          "0%, 100%": { transform: "scaleY(0.35)" },
          "50%": { transform: "scaleY(1)" },
        },
      },
      animation: {
        "wave-pulse": "wavePulse 1s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
