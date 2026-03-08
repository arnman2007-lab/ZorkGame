/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './public/**/*.html',
    './public/**/*.js',
    './server/**/*.js',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'slate-850': 'rgb(18 24 38)',
      },
    },
  },
  plugins: [],
};
