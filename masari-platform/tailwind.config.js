/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        masari: {
          deep: '#f8fafb',
          primary: '#3c7974',
          secondary: '#6ac7bd',
          light: '#1e293b',
          accent: '#bbe3e7',
          surface: '#ffffff',
          muted: '#64748b',
          border: '#e2e8f0',
        },
      },
      fontFamily: {
        display: ['Sora', 'system-ui', 'sans-serif'],
        body: ['Inter', 'Manrope', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        slideIn: {
          '0%': { opacity: '0', transform: 'translateX(-12px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        floaty: 'floaty 6s ease-in-out infinite',
        fadeUp: 'fadeUp 700ms ease-out both',
        shimmer: 'shimmer 2s linear infinite',
        slideIn: 'slideIn 400ms ease-out both',
        scaleIn: 'scaleIn 350ms ease-out both',
      },
      boxShadow: {
        'card': '0 1px 3px 0 rgba(60, 121, 116, 0.06), 0 1px 2px -1px rgba(60, 121, 116, 0.06)',
        'card-hover': '0 10px 25px -5px rgba(60, 121, 116, 0.1), 0 8px 10px -6px rgba(60, 121, 116, 0.08)',
        'elevated': '0 20px 40px -12px rgba(60, 121, 116, 0.15)',
      },
    },
  },
  plugins: [],
}
