/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0A0E13",
        surface: "#111824",
        "surface-2": "#161F2D",
        line: "#23303F",
        "line-soft": "#1B2533",
        text: "#E7EEF6",
        muted: "#8597A9",
        faint: "#5A6B7C",
        brand: "#4C9BE8",
        "brand-deep": "#336791",
        gain: "#F5A623",
        add: "#3FB950",
        "add-bg": "rgba(63,185,80,0.12)",
        remove: "#F85149",
        "remove-bg": "rgba(248,81,73,0.12)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
      },
      fontWeight: {
        "400": "400",
        "500": "500",
        "600": "600",
        "700": "700",
      },
      borderRadius: { xl: "0.875rem" },
    },
  },
  plugins: [],
};
