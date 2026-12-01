import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// `vite build --mode ha-panel` builds the Home Assistant panel (src/ha-panel.tsx)
// as a single ES module plus stylesheet in dist-ha/, for /config/www.
export default defineConfig(({ mode }) => {
  if (mode === 'ha-panel') {
    return {
      base: './',
      plugins: [react(), tailwindcss()],
      define: { 'process.env.NODE_ENV': JSON.stringify('production') },
      build: {
        outDir: 'dist-ha',
        emptyOutDir: true,
        minify: true,
        // library mode keeps whitespace by default; this is an app bundle, so minify fully
        rolldownOptions: { output: { minify: true } },
        lib: {
          entry: 'src/ha-panel.tsx',
          formats: ['es'],
          fileName: () => 'thermoprint-panel.js',
          cssFileName: 'thermoprint-panel',
        },
      },
    }
  }

  return {
    base: '/thermoprint/',
    plugins: [react(), tailwindcss()],
  }
})
