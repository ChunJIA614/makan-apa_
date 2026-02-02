/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Lexend', 'sans-serif'], // Clean, modern sans
        display: ['Lexend', 'sans-serif'], // Removed 'Bangers' for a more pro look
      },
      colors: {
        'brand-primary': '#F97316', // Orange-500
        'brand-secondary': '#1E293B', // Slate-800
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        }
      }
    },
  },
  plugins: [require("daisyui")],
  daisyui: {
    themes: ["corporate", "winter"], // Cleaner, professional themes
  },
}