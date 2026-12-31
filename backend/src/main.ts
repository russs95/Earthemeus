import { createApp } from './api/server.ts';
import { loadConfig } from './config.ts';
import { MysqlStore } from './database/store.ts';
import { loadFoundation } from './knowledge/drafts.ts';
import { Gateway } from './models/gateway.ts';
import { Ledger } from './models/ledger.ts';
import { mockProvider } from './models/mock.ts';
import { priceOf } from './models/prices.ts';

const config = loadConfig();
priceOf(config.model);
await loadFoundation(config.root);

const provider =
  config.provider === 'mock' ? mockProvider : (await import('./models/anthropic.ts')).anthropicProvider();
const ledger = new Ledger(config.dataDir, config.monthlyLimitUsd);
const store = config.database && new MysqlStore(config.database);
const database = { ready: 'saving to MySQL', unavailable: 'cannot be reached. Conversations are saved as files', off: 'not set up. Conversations are saved as files' }[(await store?.state()) ?? 'off'];
const { spentUsd, reservedUsd, limitUsd, month } = ledger.budget();

// Loopback only. Serving this page any wider needs accounts first.
createApp(config, new Gateway(provider, ledger), store).listen(config.port, '127.0.0.1', () => {
  console.log(`Earthemeus is at http://127.0.0.1:${config.port}`);
  console.log(`Model: ${config.model} (${config.provider}). ${month}: $${spentUsd.toFixed(2)} spent and $${reservedUsd.toFixed(2)} held, of $${limitUsd.toFixed(2)}.`);
  console.log(`Database: ${database}.`);
});
