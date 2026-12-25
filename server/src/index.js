import { config } from './config.js';
import { migrate } from './db.js';
import { provider } from './llm.js';
import { createApp } from './app.js';

if (config.jwtSecret.length < 16) throw new Error('Set JWT_SECRET to a random string of at least 16 characters');
await migrate();
createApp(provider, config).listen(config.port, () => console.log(`API on :${config.port}, model: ${provider.name}`));
