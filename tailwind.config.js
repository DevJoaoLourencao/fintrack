/** @type {import('tailwindcss').Config} */

// Apple's type scale, in the sizes the HIG actually specifies, with the
// tracking that goes with each one. The negative tracking at 15px and up is
// not a detail — SF is drawn to be set tight, and a scale without it reads as
// a web page set in a system font rather than as a native screen.
//
// The default Tailwind names are remapped onto it so existing markup lands on
// the scale instead of every component having to learn new names.
const text = {
  '2xs': ['0.6875rem', { lineHeight: '0.875rem', letterSpacing: '0.006em' }], // caption 2
  xs: ['0.75rem', { lineHeight: '1rem', letterSpacing: '0' }], // caption 1
  sm: ['0.8125rem', { lineHeight: '1.125rem', letterSpacing: '-0.006em' }], // footnote
  base: ['0.9375rem', { lineHeight: '1.25rem', letterSpacing: '-0.011em' }], // subheadline
  md: ['1rem', { lineHeight: '1.3125rem', letterSpacing: '-0.018em' }], // callout
  lg: ['1.0625rem', { lineHeight: '1.375rem', letterSpacing: '-0.022em' }], // body / headline
  xl: ['1.25rem', { lineHeight: '1.5625rem', letterSpacing: '-0.024em' }], // title 3
  '2xl': ['1.375rem', { lineHeight: '1.75rem', letterSpacing: '-0.026em' }], // title 2
  '3xl': ['1.75rem', { lineHeight: '2.125rem', letterSpacing: '-0.028em' }], // title 1
  '4xl': ['2.125rem', { lineHeight: '2.5625rem', letterSpacing: '-0.031em' }], // large title
  '5xl': ['2.5rem', { lineHeight: '2.875rem', letterSpacing: '-0.034em' }],
  '6xl': ['3rem', { lineHeight: '3.25rem', letterSpacing: '-0.036em' }],
}

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    fontSize: text,
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Text',
          'Inter',
          'Segoe UI Variable Text',
          'Segoe UI',
          'system-ui',
          'sans-serif',
        ],
        display: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Display',
          'Inter',
          'Segoe UI Variable Display',
          'Segoe UI',
          'system-ui',
          'sans-serif',
        ],
      },
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        // The label ladder. Same hue throughout; only the level changes.
        label: {
          DEFAULT: 'hsl(var(--foreground))',
          2: 'hsl(var(--label-2))',
          3: 'hsl(var(--label-3))',
          4: 'hsl(var(--label-4))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary) / <alpha-value>)',
          foreground: 'hsl(var(--primary-foreground))',
        },
        brand: {
          DEFAULT: 'hsl(var(--brand) / <alpha-value>)',
          deep: 'hsl(var(--brand-deep) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent) / <alpha-value>)',
          foreground: 'hsl(var(--accent-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        // Translucent greys that work on any surface underneath them.
        fill: {
          DEFAULT: 'hsl(var(--fill) / var(--fill-opacity))',
          2: 'hsl(var(--fill) / var(--fill-2-opacity))',
          3: 'hsl(var(--fill) / var(--fill-3-opacity))',
        },
        separator: 'hsl(var(--separator) / var(--separator-opacity))',
        border: 'hsl(var(--border))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        elevated: 'hsl(var(--elevated))',
        material: 'hsl(var(--material) / var(--material-opacity))',
        sidebar: 'hsl(var(--sidebar))',
        success: {
          DEFAULT: 'hsl(var(--success) / <alpha-value>)',
          foreground: 'hsl(var(--success-foreground))',
        },
        warning: {
          DEFAULT: 'hsl(var(--warning) / <alpha-value>)',
          foreground: 'hsl(var(--warning-foreground))',
        },
        danger: {
          DEFAULT: 'hsl(var(--danger) / <alpha-value>)',
          foreground: 'hsl(var(--danger-foreground))',
        },
      },
      borderColor: {
        DEFAULT: 'hsl(var(--separator) / var(--separator-opacity))',
      },
      // Apple's corners are continuous curves, which CSS cannot draw. The
      // closest honest approximation is a radius generous enough that the
      // straight segment between the corners is short — so these run larger
      // than web defaults, and controls and containers sit on two clearly
      // different steps rather than sharing one radius.
      borderRadius: {
        none: '0',
        sm: '0.375rem', // 6  — chips
        md: '0.5rem', // 8  — small controls
        lg: '0.625rem', // 10 — buttons, inputs
        xl: '0.75rem', // 12
        '2xl': '1rem', // 16 — grouped list islands
        '3xl': '1.25rem', // 20 — sheets
        '4xl': '1.625rem', // 26 — the modal sheet on a phone
        full: '9999px',
      },
      // Elevation here is mostly the hairline; the shadow only says how far
      // off the page something floats. Apple's own cards cast almost nothing.
      boxShadow: {
        card: '0 1px 2px 0 rgb(0 0 0 / 0.04)',
        raised: '0 2px 8px -2px rgb(0 0 0 / 0.08), 0 1px 2px 0 rgb(0 0 0 / 0.04)',
        popover: '0 8px 28px -6px rgb(0 0 0 / 0.16), 0 2px 6px -2px rgb(0 0 0 / 0.08)',
        sheet: '0 24px 64px -12px rgb(0 0 0 / 0.28), 0 4px 12px -4px rgb(0 0 0 / 0.12)',
        none: 'none',
      },
      backdropBlur: {
        material: '20px',
      },
      // The curve iOS uses for sheets and navigation. It starts fast and
      // settles, which is what makes a sheet feel pulled rather than played.
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.32, 0.72, 0, 1)',
        'spring-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      animation: {
        'sheet-in': 'sheetIn 0.4s cubic-bezier(0.32, 0.72, 0, 1)',
        'sheet-out': 'sheetOut 0.24s cubic-bezier(0.4, 0, 1, 1)',
        'card-in': 'cardIn 0.32s cubic-bezier(0.32, 0.72, 0, 1)',
        'fade-in': 'fadeIn 0.2s ease-out',
        'fade-out': 'fadeOut 0.18s ease-in',
        'banner-in': 'bannerIn 0.42s cubic-bezier(0.32, 0.72, 0, 1)',
      },
      keyframes: {
        sheetIn: {
          from: { transform: 'translate3d(0, 12px, 0) scale(0.97)', opacity: '0' },
          to: { transform: 'translate3d(0, 0, 0) scale(1)', opacity: '1' },
        },
        sheetOut: {
          from: { transform: 'translate3d(0, 0, 0) scale(1)', opacity: '1' },
          to: { transform: 'translate3d(0, 8px, 0) scale(0.98)', opacity: '0' },
        },
        cardIn: {
          from: { transform: 'translate3d(0, 6px, 0)', opacity: '0' },
          to: { transform: 'translate3d(0, 0, 0)', opacity: '1' },
        },
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        fadeOut: { from: { opacity: '1' }, to: { opacity: '0' } },
        bannerIn: {
          from: { transform: 'translate3d(0, -120%, 0)', opacity: '0' },
          to: { transform: 'translate3d(0, 0, 0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
