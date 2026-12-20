/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#050B16',
        abyss: '#0B1628',
        cyanx: '#00D9FF',
        bluex: '#438AFF',
        violetx: '#9D7BFF',
        frost: '#E6F1FF',
        alertx: '#FF5263',
        amberx: '#FFB454',
      },
      fontFamily: {
        display: ['Orbitron', '"Noto Sans SC"', '"Microsoft YaHei"', 'sans-serif'],
        hud: ['Rajdhani', '"Noto Sans SC"', '"Microsoft YaHei"', 'sans-serif'],
        sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', '"Hiragino Sans GB"', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 24px rgba(0, 217, 255, 0.28)',
        'glow-soft': '0 0 40px rgba(0, 217, 255, 0.14)',
        'glow-red': '0 0 28px rgba(255, 82, 99, 0.32)',
      },
      keyframes: {
        'slow-zoom': {
          '0%, 100%': { transform: 'scale(1.04)' },
          '50%': { transform: 'scale(1.1)' },
        },
        floaty: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
        'scan-move': {
          '0%': { transform: 'translateY(-110%)', opacity: '0' },
          '15%': { opacity: '0.8' },
          '85%': { opacity: '0.8' },
          '100%': { transform: 'translateY(900%)', opacity: '0' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.8)', opacity: '0.7' },
          '100%': { transform: 'scale(1.7)', opacity: '0' },
        },
        flicker: {
          '0%, 100%': { opacity: '1' },
          '42%': { opacity: '1' },
          '44%': { opacity: '0.55' },
          '46%': { opacity: '0.95' },
          '70%': { opacity: '0.92' },
          '72%': { opacity: '0.6' },
          '74%': { opacity: '1' },
        },
        'sweep-x': {
          '0%': { transform: 'translateX(-120%)' },
          '100%': { transform: 'translateX(320%)' },
        },
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.25' },
        },
        'dash-flow': {
          to: { strokeDashoffset: '-40' },
        },
      },
      animation: {
        'slow-zoom': 'slow-zoom 28s ease-in-out infinite',
        floaty: 'floaty 5s ease-in-out infinite',
        'spin-slow': 'spin-slow 22s linear infinite',
        'spin-slower': 'spin-slow 48s linear infinite',
        'spin-reverse': 'spin-slow 34s linear infinite reverse',
        'scan-move': 'scan-move 4.5s linear infinite',
        shimmer: 'shimmer 2.6s linear infinite',
        'pulse-ring': 'pulse-ring 2.2s ease-out infinite',
        flicker: 'flicker 2.4s linear infinite',
        'sweep-x': 'sweep-x 3.2s ease-in-out infinite',
        blink: 'blink 1.3s ease-in-out infinite',
        'dash-flow': 'dash-flow 1.6s linear infinite',
      },
    },
  },
  plugins: [],
};
