import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    headers: {
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    // Split large third-party libraries into their own chunks so browsers can
    // cache them independently and the landing page only fetches what it needs.
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'antd-core': ['antd'],
          'antd-icons': ['@ant-design/icons'],
          // Export-only libs — used solely by admin report/detail pages.
          'export-libs': ['xlsx', 'jspdf', 'jspdf-autotable', 'file-saver'],
          'query': ['@tanstack/react-query'],
        },
      },
    },
    chunkSizeWarningLimit: 1600,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
  },
})
