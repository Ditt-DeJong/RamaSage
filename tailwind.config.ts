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
        primary: {
          DEFAULT: "#0F291E", // Darker Deep Green for better contrast
          foreground: "#D4AF37", // Gold
        },
        accent: {
          DEFAULT: "#EAB308", // Brighter, more vibrant Gold (yellow-500 equivalent)
          light: "#FEF9C3", // Brighter Soft Cream (yellow-100 equivalent)
        },
        background: "#FDFCF8", // Off-white/Ivory
      },
      fontFamily: {
        serif: ["var(--font-playfair)", "serif"],
        sans: ["var(--font-inter)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
