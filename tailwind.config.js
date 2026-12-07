// tailwind.config.js — Viola (فيولا) Design Tokens
module.exports = {
  mode: 'jit',
  content: ['./src/**/*.{js,ts,jsx,tsx,html}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        viola: {
          burgundy: '#B2456E',
          'burgundy-dark': '#943459',
          'burgundy-deep': '#4F1B30',
          rose: '#DF7396',
          pink: '#F7C6D5',
          soft: '#F7E3EA',
          mist: '#FBF5F6',
          blush: '#FBF5F6',
          gold: '#C99E82',
          text: '#4F1B30',
          muted: '#855A6B',
          border: '#EED5DF',
        },
        primary: '#B2456E',
        secondary: '#DF7396',
        accent: '#C99E82',
      },
      fontFamily: {
        ar: ['Cairo', 'system-ui', 'sans-serif'],
        en: ['Montserrat', 'system-ui', 'sans-serif'],
        sans: ['Cairo', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        sm2: '12px',
        md2: '20px',
        lg2: '28px',
      },
      boxShadow: {
        card: '0 10px 30px rgba(178, 69, 110, 0.10)',
        soft: '0 4px 14px rgba(214, 65, 122, 0.12)',
        btn: '0 6px 16px rgba(178, 69, 110, 0.28)',
      },
    },
  },
  plugins: [],
};
