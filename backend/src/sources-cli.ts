import path from 'node:path';
import { loadConfig } from './config.ts';
import { SourceStore } from './database/sources.ts';
import { readDialogue } from './sources/dialogue.ts';
import { readEarthbook } from './sources/earthbook.ts';
import type { Edition } from './sources/passage.ts';

const [command, ...args] = process.argv.slice(2);
const { root, dataDir, database } = loadConfig();
const readers: Record<string, () => Promise<Edition>> = {
  earthbook: () => readEarthbook(root, path.join(dataDir, 'sources/earthbook')),
  founding: () => readDialogue(root),
};

async function withStore<T>(work: (store: SourceStore) => Promise<T>): Promise<T> {
  if (!database) throw new Error('The database is not set up yet. Run: npm run db:setup');
  const store = new SourceStore(database);
  try {
    return await work(store);
  } finally {
    await store.close();
  }
}

/** Shows what would be imported, and writes only when asked. */
async function bringIn(): Promise<void> {
  const reader = readers[args.find((arg) => !arg.startsWith('--')) ?? ''];
  if (!reader) throw new Error(`Name a source: ${Object.keys(readers).join(' or ')}.`);
  const edition = await reader();
  const { source, revision, approvedBy, passages, warnings } = edition;
  console.log(`${source.title}, by ${source.authors}. ${source.scope}. Revision ${revision}.`);
  console.log(`Approved by: ${approvedBy.join(' and ') || 'no one yet'}.\n`);
  const sections = [...new Set(passages.map((p) => p.section))];
  console.table(sections.map((section) => {
    const own = passages.filter((p) => p.section === section);
    return { section, title: own[0]!.sectionTitle, passages: own.filter((p) => p.kind !== 'note').length, notes: own.filter((p) => p.kind === 'note').length };
  }));
  if (source.kind === 'dialogue') for (const p of passages) console.log(`\n[${p.anchor}] ${p.speaker}\n${p.text}`);
  if (warnings.length) console.log(`\nTo look at:\n${warnings.map((warning) => `- ${warning}`).join('\n')}`);
  if (!args.includes('--write')) return console.log('\nNothing was imported. Add --write to import it.');
  const { imported, changes } = await withStore((store) => store.importEdition(edition));
  console.log(imported ? `\nImported ${passages.length} passages.` : '\nThis revision is already imported. Nothing changed.');
  if (changes) for (const [name, list] of Object.entries(changes)) console.log(`${name}: ${(list as string[]).join(', ') || 'none'}`);
}

async function search(): Promise<void> {
  const question = args.filter((arg) => !arg.startsWith('--')).join(' ');
  if (!question) throw new Error('Say what to look for: npm run sources:search -- "salmon and forests"');
  const results = await withStore((store) => store.search(args.includes('--private') ? 'private' : 'public', question));
  for (const p of results) console.log(`${p.sectionTitle}${p.speaker ? `, ${p.speaker}` : ''}${p.kind === 'note' ? ` (${p.anchor})` : ''}\n${p.url}\n${p.text.slice(0, 400)}\n`);
  if (!results.length) console.log('Nothing was found.');
}

try {
  if (command === 'import') await bringIn();
  else if (command === 'search') await search();
  else throw new Error('Use import or search.');
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
