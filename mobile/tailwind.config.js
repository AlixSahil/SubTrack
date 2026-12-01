/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#4F46E5',
          light: '#6366F1',
          dark: '#4338CA',
          subtle: '#EEF2FF',
        },
        secondary: {
          DEFAULT: '#3B82F6',
          light: '#60A5FA',
          subtle: '#EFF6FF',
        },
        surface: {
          light: '#F8FAFC',
          cardLight: '#FFFFFF',
          dark: '#0B0F17',
          cardDark: '#131924',
          elevatedDark: '#1A2232',
        },
        success: '#10B981',
        warning: '#F59E0B',
        danger: '#EF4444',
      },
      borderRadius: {
        card: '16px',
        button: '12px',
        input: '12px',
        pill: '9999px',
      },
    },
  },
  plugins: [],
};
