import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { geography } from './shared/manaus/map.ts'

const build = process.env.BDI_REVISION || 'local'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'bdi-release',
      apply: 'build',
      config: () => ({ define: { __BDI_BUILD__: JSON.stringify(build) } }),
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) })
      },
    },
    {
      name: 'manaus-geography',
      configureServer(server) {
        server.middlewares.use('/manaus.json', (_request, response) => {
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.end(JSON.stringify(geography))
        })
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'manaus.json', source: JSON.stringify(geography) })
      },
    },
  ],
  server: { proxy: { '/api': 'http://127.0.0.1:8788' } },
})
