/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "#f5f7fa",
        surface: "#ffffff",
        raised: "#eceff4",
        ink: {
          primary: "#111827",
          secondary: "#4b5565",
          muted: "#6b7487",
        },
        accent: {
          DEFAULT: "#1d4ed8",
          hover: "#1e40af",
          subtle: "#eff6ff",
        },
      },
      transitionTimingFunction: {
        arth: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
