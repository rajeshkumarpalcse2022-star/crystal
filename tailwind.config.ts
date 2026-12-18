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
        navy: {
          50: "#eef3fa",
          100: "#d9e4f3",
          200: "#b6cbe7",
          300: "#86a9d5",
          400: "#5081bd",
          500: "#2c61a3",
          600: "#1e4a83",
          700: "#1a3d6b",
          800: "#16335a",
          900: "#0f2543",
          950: "#0a1a30",
        },
        brand: {
          400: "#fb923c",
          500: "#f97316",
          600: "#ea580c",
          700: "#c2410c",
        },
        surface: "#f5f7fb",
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 37, 67, 0.06), 0 8px 24px rgba(15, 37, 67, 0.06)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
