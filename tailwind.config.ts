import type { Config } from "tailwindcss";

// Colors are CSS variables (see app/globals.css) holding RGB channels, so
// opacity modifiers like `text-ink/70` keep working and the palette can be
// swapped in one place.
function token(name: string) {
  return `rgb(var(--${name}) / <alpha-value>)`;
}

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        canvas: token("canvas"),
        panel: token("panel"),
        ink: token("ink"),
        brand: {
          DEFAULT: token("brand"),
          strong: token("brand-strong"),
          soft: token("brand-soft")
        },
        // Older names kept as aliases so every screen picks up the theme.
        tide: token("brand-strong"),
        mist: token("brand-soft"),
        glow: token("accent"),
        sidebar: token("sidebar"),
        cerulean: token("cerulean"),
        soil: token("soil"),
        danger: token("danger"),
        success: token("success")
      },
      fontFamily: {
        display: [
          "Iowan Old Style",
          "Palatino Linotype",
          "Palatino",
          "Book Antiqua",
          "Georgia",
          "serif"
        ],
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif"
        ]
      },
      boxShadow: {
        soft: "0 1px 2px rgba(35, 24, 21, 0.05), 0 4px 16px rgba(74, 46, 39, 0.07)",
        lift: "0 10px 30px rgba(35, 24, 21, 0.18)"
      },
      backgroundImage: {
        "dashboard-radial":
          "radial-gradient(1200px 400px at 0% 0%, rgba(77, 14, 18, 0.06), transparent 60%)"
      }
    }
  },
  plugins: []
};

export default config;
