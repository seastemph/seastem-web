import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { createLocalContactHandler } from './server/local-contact.mjs'
import { localPackageMiddleware } from './server/packages-local.mjs'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-contact',
      apply: 'serve',
      configureServer({ config, middlewares }) {
        const { CONTACT_SHEETS_WEBHOOK_URL } = loadEnv(config.mode, config.envDir, 'CONTACT_SHEETS_WEBHOOK_URL')
        middlewares.use(createLocalContactHandler(CONTACT_SHEETS_WEBHOOK_URL))
        const catalogEnv = loadEnv(config.mode, config.envDir, ['MONGODB_'])
        middlewares.use(localPackageMiddleware(catalogEnv))
      },
    },
  ],
})
