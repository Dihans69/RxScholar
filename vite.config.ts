import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, Plugin} from 'vite';

const firebaseAuthPatchPlugin = (): Plugin => ({
  name: 'firebase-auth-patch-plugin',
  enforce: 'pre',
  transform(code: string, id: string) {
    if (!id.includes('firebase')) return null;
    if (code.includes('Pending promise was never set')) {
      return {
        code: code.replace(
          /debugAssert\(this\.pendingPromise,\s*['"]Pending promise was never set['"]\);?/g,
          'if (!this.pendingPromise) return;'
        ),
        map: null,
      };
    }
    return null;
  },
});

export default defineConfig(() => {
  return {
    base: './',
    plugins: [firebaseAuthPatchPlugin(), react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '3dmol': path.resolve(__dirname, 'node_modules/3dmol/build/3Dmol.es6-min.js'),
      },
    },
    build: {
      target: 'esnext',
      minify: false,
      sourcemap: false,
      reportCompressedSize: false,
      chunkSizeWarningLimit: 3000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('/3dmol/')) return 'vendor-3dmol';
            if (id.includes('/three/')) return 'vendor-three';
            if (id.includes('/pdfjs-dist/')) return 'vendor-pdfjs';
            if (id.includes('/smiles-drawer/')) return 'vendor-smiles';
            if (id.includes('/xlsx/')) return 'vendor-xlsx';
            if (id.includes('/pptxgenjs/')) return 'vendor-pptx';
            if (id.includes('/docx/')) return 'vendor-docx';
            if (id.includes('/jspdf/')) return 'vendor-jspdf';
            if (id.includes('/mammoth/')) return 'vendor-mammoth';
            if (id.includes('/jszip/')) return 'vendor-jszip';
            if (id.includes('/@tiptap/') || id.includes('/prosemirror')) return 'vendor-tiptap';
            if (id.includes('/firebase/') || id.includes('/@firebase/')) return 'vendor-firebase';
            if (id.includes('/recharts/') || id.includes('/d3-') || id.includes('/d3/')) return 'vendor-charts';
            if (id.includes('/lucide-react/')) return 'vendor-icons';
            if (id.includes('/motion/') || id.includes('/framer-motion/')) return 'vendor-motion';
            if (id.includes('/react/') || id.includes('/react-dom/')) return 'vendor-react';
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
