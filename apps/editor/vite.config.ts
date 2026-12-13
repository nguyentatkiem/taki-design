import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
 plugins:[react(),{name:'taki-dev-policy',apply:'serve',transformIndexHtml(html){return html.replace("script-src 'self' 'wasm-unsafe-eval';","script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline';").replace("connect-src 'self'","connect-src 'self' ws://127.0.0.1:* ws://localhost:*")}}],base:'./',publicDir:'pilot-public',
 server:{port:5181,host:'127.0.0.1'},
 worker:{format:'es'},
 build:{rolldownOptions:{input:{index:'index.html',agent:'agent.html'}},license:{fileName:'THIRD_PARTY_LICENSES.md'},target:'es2022',outDir:'../../dist/app',emptyOutDir:true,chunkSizeWarningLimit:2200},
 define:{global:'globalThis'}
})
