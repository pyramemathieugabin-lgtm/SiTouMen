import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: ['bootstrap-icons/font/bootstrap-icons.css']
  },
  server: {
    host: true, // écoute toutes les interfaces réseau
    port: 5173
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('react-router-dom')) return 'router';
          if (id.includes('react') || id.includes('scheduler')) return 'react-core';
          if (id.includes('leaflet') || id.includes('react-leaflet')) return 'leaflet';
          if (id.includes('bootstrap')) return 'bootstrap';
          return 'vendor';
        }
      }
    }
  }
})
