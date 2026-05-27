import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {spawn} from 'child_process';

function expressServerPlugin() {
  return {
    name: 'express-server-plugin',
    configureServer() {
      console.log('🚀 Starting background Express API server on port 3001...');
      const backend = spawn('npx', ['tsx', 'src/server.ts'], {
        env: {
          ...process.env,
          API_PORT: '3001',
          NODE_ENV: 'development',
        },
        stdio: 'inherit',
        shell: true
      });

      process.on('exit', () => {
        backend.kill();
      });
    }
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), expressServerPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // Proxy all /api routes to our Express server on port 3001 in dev
      proxy: {
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
