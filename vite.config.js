import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// src/scene/props.js expects .glb imports to be raw bytes (Uint8Array), not URLs.
const glbAsBytes = () => ({
  name: 'glb-as-bytes',
  enforce: 'pre',
  load(id) {
    const path = id.split('?')[0];
    if (!path.endsWith('.glb')) return null;
    const b64 = readFileSync(path).toString('base64');
    return `export default Uint8Array.from(atob("${b64}"), (c) => c.charCodeAt(0));`;
  },
});

export default defineConfig({
  plugins: [glbAsBytes(), react()],
});
