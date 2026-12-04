import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// `npm run dev` serve solo il frontend: le funzioni in /api sono serverless e
// qui non esistono, quindi ogni chiamata tornerebbe l'index.html e il client
// fallirebbe con "Unexpected token '<'".
//
// Le inoltriamo al deployment di questo progetto (o a API_TARGET), cosi' si
// puo' lavorare sull'interfaccia senza rideployare a ogni modifica.
//
// ATTENZIONE: cosi' si legge e si scrive sul database di quel deployment.
declare const process: { env: Record<string, string | undefined> }
const API_TARGET = process.env.API_TARGET || 'https://einaudi-plus-test.vercel.app'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // '^/api/' e non '/api': il prefisso semplice intercetta anche
      // '/api.ts', che e' il modulo sorgente del client (api.ts alla radice
      // del progetto) servito da Vite in dev, non l'endpoint serverless.
      // Con quel bug la pagina restava bianca: api.ts tornava 404 e nessun
      // componente riusciva a importarlo.
      '^/api/': {
        target: API_TARGET,
        changeOrigin: true,
        secure: API_TARGET.startsWith('https'),
      },
    },
  },
})
