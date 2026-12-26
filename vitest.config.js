import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Измислени стойности: Google, Microsoft и id са имитация в самите тестове.
const bindings = { OSNOVA: 'https://booking.test', ID_ADRES: 'https://id.test', ID_TAYNA: 'tayna', ADMINI: 'shef@example.com', GOOGLE_KLIENT: 'g-klient', GOOGLE_TAYNA: 'g-tayna' };
export default defineConfig({ plugins: [cloudflareTest({ config: true, miniflare: { bindings } })], test: { include: ['test/*.test.js'], testTimeout: 20_000 } });
