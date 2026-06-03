import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],

  // CAPACITOR vs ELECTRON base path:
  // Using relative path ('./') is the most robust and compatible configuration
  // for local hybrid environments (both Capacitor WebView and Electron) because
  // it ensures assets are resolved relative to index.html regardless of the protocol.
  base: './',

  // ── Global variable definitions ──────────────────────────────────────────
  // These globals are referenced with `typeof X !== 'undefined'` guards in
  // App.jsx. Without explicit definitions here, Vite's minifier (esbuild/
  // Rollup) can strip or break the `typeof` check in production builds,
  // causing a ReferenceError crash in the Android WebView.
  //
  // Setting them to 'undefined' tells the minifier: "this variable exists
  // but has no value" — the `typeof` guards then evaluate to 'undefined'
  // and the fallback local config is used. This is the correct behaviour
  // for local/Capacitor builds (not the Canvas/Firebase Studio environment).
  define: {
    __firebase_config:     'undefined',
    __app_id:              'undefined',
    __initial_auth_token:  'undefined',
  },

  build: {
    target: 'es2015',
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,

    // Increase the chunk size warning threshold — our vendor-firebase chunk
    // is inherently large (Firebase SDK). The chunks are already split
    // optimally; this just silences the misleading warning.
    chunkSizeWarningLimit: 600,

    rollupOptions: {
      output: {
        // Split the single bundle into cacheable chunks.
        // Android WebView parses these in parallel, cutting startup time.
        manualChunks: {
          'vendor-react':    ['react', 'react-dom'],
          'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          'vendor-icons':    ['lucide-react'],
        },
      },
    },
  },
})