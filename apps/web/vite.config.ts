import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** Also in vercel.json. Films stay on the device, so there is no other address in it. */
const headers = {
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Permissions-Policy': 'camera=(self), gyroscope=(self), accelerometer=(self), geolocation=()',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

const proxy = { '/api': process.env.API_URL ?? 'http://127.0.0.1:3003' };

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  // Inlined fonts would need a weaker security policy.
  build: { assetsInlineLimit: 0 },
  server: { proxy },
  preview: { headers, proxy },
});
