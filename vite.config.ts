import { defineConfig } from 'vite';
export default defineConfig({
  server: { host: '0.0.0.0', allowedHosts: true },
  build: {
    chunkSizeWarningLimit: 800,
    rolldownOptions: { output: { codeSplitting: { groups: [
      { name: 'editor', test: /node_modules\/(?:@codemirror|@lezer|@uiw|style-mod|w3c-keyname|crelt)/ },
      { name: 'markdown', test: /node_modules\/(?:marked|dompurify)/ },
      { name: 'react', test: /node_modules\/(?:react|react-dom|scheduler)\// },
    ] } } }
  }
});
