import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Type scale: 12 / 14 / 16 for text, then 20 / 24 / 36 / 48 / 60 for headings.
      // 18px is off the scale, so text-lg renders at 16px (line height unchanged).
      fontSize: {
        lg: ["1rem", { lineHeight: "1.75rem" }],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
      backdropBlur: {
        xs: "2px",
      },
      animation: {
        'liquid-shape': 'liquid-shape 20s infinite linear',
      },
      keyframes: {
        'liquid-shape': {
          '0%, 100%': { borderRadius: '60% 40% 30% 70% / 60% 30% 70% 40%' },
          '50%': { borderRadius: '30% 60% 70% 30% / 50% 60% 30% 60%' },
        }
      }
    },
  },
  plugins: [],
};
export default config;
