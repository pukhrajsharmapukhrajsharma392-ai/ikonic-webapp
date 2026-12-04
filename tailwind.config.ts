import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#f4f6fa',
        ink: {
          DEFAULT: '#111318',
          90: '#111318e6',
          muted: '#4b5565',
          light: '#768294',
          faint: '#96a0b0',
        },
        navy: {
          deep: '#0d2244',
          DEFAULT: '#163a70',
          hover: '#0f2b56',
          light: '#eaf0fa',
          border: '#d6e0f0',
        },
        surface: {
          DEFAULT: '#ffffff',
          subtle: '#f2f5fb',
          soft: '#eaf0fa',
          border: '#dce3f0',
          hairline: '#163a701f',
        },
      },
      fontFamily: {
        sans: ['var(--font-manrope)', 'Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['var(--font-bodoni)', '"Bodoni Moda"', 'Didot', 'Georgia', 'serif'],
        ui: ['var(--font-inter)', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
    },
  },
  plugins: [],
};

export default config;
