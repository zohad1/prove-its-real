import { createApp } from './app.ts';
import { config, keysFrom } from './config.ts';

const app = await createApp({
  keys: await keysFrom(config.signingKey),
  requestsPerMinute: config.requestsPerMinute,
  logger: true,
});
await app.listen({ port: config.port, host: config.host });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    process.exit(0);
  });
}
