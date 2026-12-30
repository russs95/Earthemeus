import { loadConfig } from './config.ts';
import { Ledger } from './models/ledger.ts';

const config = loadConfig();
const ledger = new Ledger(config.dataDir, config.monthlyLimitUsd);
const [command, id, amount] = process.argv.slice(2);

if (command === 'settle') {
  const usd = amount ? Number(amount) : NaN;
  if (!ledger.budget().open.some((call) => call.id === id) || !Number.isFinite(usd) || usd < 0) {
    console.error('Usage: npm run budget -- settle <id of a held call this month> <dollars charged>');
    process.exit(1);
  }
  ledger.settle(id!, usd, { note: 'Settled by hand against provider billing' });
}

const budget = ledger.budget();
console.log(`${budget.month}  spent $${budget.spentUsd.toFixed(4)}  held $${budget.reservedUsd.toFixed(4)}  remaining $${budget.remainingUsd.toFixed(4)} of $${budget.limitUsd.toFixed(2)}`);
for (const call of budget.open) console.log(`held  ${call.id}  ${call.at}  $${call.usd.toFixed(4)}  ${call.note}`);
