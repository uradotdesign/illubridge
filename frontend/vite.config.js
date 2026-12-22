import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'ILLUBRIDGE_');
  const port = Number(env.ILLUBRIDGE_API_PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid ILLUBRIDGE_API_PORT');
  return {
    plugins: [vue()],
    server: {
      proxy: { '/svgs': 'http://127.0.0.1:' + port },
    },
  };
});
