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
        industrial: {
          bg: "#090D16",
          card: "rgba(15, 23, 42, 0.8)",
          crimson: "#EF4444",
          amber: "#F59E0B",
          emerald: "#10B981",
          cyan: "#38BDF8",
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
