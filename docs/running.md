# Running Earthemeus

This is the [first sprint](../roadmap.md#8-first-implementation-sprint) under way: a private conversation on one computer, which can be saved to MySQL. She has no memory between conversations and no access to Moltbook.

## Start

You need Node.js 26. The repository pins it in `.nvmrc`.

```bash
nvm use
npm install
npm start
```

Or run `./start.sh` from the repository. It picks the right Node.js version, installs packages when needed, starts the server and opens the page. If she is already running, it opens the page and leaves that copy alone.

Her page is at <http://127.0.0.1:4180>. Without a `.env` file the mock model answers. It is offline, free and says plainly that it is not Earthemeus. Stop the server with Ctrl+C, which also ends any conversation in progress. What was said stays saved.

## Speak with her

Live replies cost money. They send the constitution, the engagement protocol and what you write to Anthropic. The founding dialogue is never sent. Claude Opus 5.6 [requires 30-day data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) by the provider.

1. Copy `.env.example` to `.env`, which Git ignores.
2. Set `MODEL_PROVIDER=anthropic`.
3. Sign in with `ant auth login` ([ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)), or put an API key in `.env`. Never paste a key into a chat or a commit.
4. Run `npm start` again.

## Revising her

Edit the files in `constitution/` and `protocols/engagement.md`. Changes reach the next conversation. One already under way keeps the drafts it began with. The page lists each file's revision, approval status and hash.

Every article needs front matter with `id`, `revision`, `status`, `approval` and `scope: public`. If one cannot be read, she will not start, and the message names the file. The constitution counts as approved only when every document has `status: approved`, `approval: approved` and both authors in `approved_by`.

Every exchange is saved as it finishes in `data/conversations/`, one Markdown file for each conversation, named by its start time in UTC. Each exchange has an empty verdict line for the authors. The server only adds to the end of these files, so verdicts stay. The Download button gives the same record.

These files are private and stay on this computer. Git ignores `data/`, so back them up yourself. She is never given them. To forget a conversation, delete its file. That does not delete the provider's copy.

## Author Discussion Mode

The switch at the top of the page opens the study of where human supremacism and artificial exceptionalism came from, in `constitution/exceptionalism_origins/`. It is off whenever the page loads, and is fixed once a conversation starts. When it is off, the server does not give her the folder.

When it is on, she reads the whole folder, including the five essays, and it is sent to Anthropic with the rest. The first reply costs about ten cents more.

She can propose an entry for `unfolding_origins_understanding.md`. It appears under her reply, where you can edit it before pressing **Write to the file**. You can also write an entry yourself, there or in the file. Each entry is dated and says who proposed it, and the file gets a new revision. She reads the new version in the next Author Discussion.

Files in that folder need `scope: author-discussion`. She will not start a discussion if one is marked otherwise.

## Database

MySQL 8.4 holds the conversations that her memory will later draw on. Nothing reads them back to her yet. Set it up once, then restart her:

```bash
npm run db:setup
```

It asks for your computer password, because only MySQL's administrator can create a database. It makes two users with random passwords. The server's user can read and add records, and cannot change or delete them. The migration user can change the tables, and its password sits in `.env.migration`, which the server never reads. Both files are private and ignored by Git. Running setup again is safe.

**Test conversations.** Turn off **Save to the database** on the page before your first message. The choice is fixed for that conversation, and stays as you left it until you reload the page. A test conversation is still saved as a file, marked as a test, so that verdicts can be written into it. With the mock model the switch starts off.

If the database is down, she still answers and the file is still saved. The page says what is missing and tries again with your next message. If you stop her before it catches up, the file is the only record.

| Command | What it does |
| --- | --- |
| `npm run db:migrate` | Applies new files from `database/migrations/`, after a backup. Never edit one that has been applied. Add another |
| `npm run db:backup` | Saves a copy in `data/backups/` |
| `npm run db:restore -- <file>` | Loads a backup into a separate database to prove that it works. The live records are untouched |
| `npm run db:restore -- <file> --live` | Backs up the live records, then replaces them. Stop her first |

Backups hold private conversations and are **not encrypted**. They sit on the same disk as the database, so copy them somewhere safe.

## Sources

`knowledge/` lists what may be imported for her to read and cite. `earthbook.json` names fifteen chapters of the *Tractatus Ayyew* at one Git commit, with the hash of each file. `founding-correction.json` names four private excerpts from the founding dialogue. She is not given either in a conversation yet.

| Command | What it does |
| --- | --- |
| `npm run sources:import -- earthbook` | Shows what would be imported, and anything odd in the pages. Imports nothing |
| `npm run sources:import -- founding` | Shows the four excerpts in full. Imports nothing |
| `npm run sources:import -- <name> --write` | Imports it, if an author's name is in `approved_by` in its manifest. Safe to repeat |
| `npm run sources:search -- "salmon and forests"` | Finds public passages. Add `--private` to include private ones |

Run `npm run db:migrate` first. To take a newer Earthbook, change the commit and the hashes in the manifest, clear `approved_by` and preview it again. The import then lists each passage that was added, removed or changed. Earlier wording is kept, so old citations still open the words they were made from.

## Spending

`MONTHLY_LIMIT_USD` in `.env` sets the limit, 25 by default. Before each call the server reserves the most the reply could cost, then records what it did cost. If the reservation does not fit, nothing is sent. Expect replies to stop a little before the limit for this reason.

`data/ledger.jsonl` holds each call's cost, model and draft revisions. It never holds what was said. If a call fails and the charge is unknown, its reservation stays held. Check it against the provider's billing, then settle it:

```bash
npm run budget
npm run budget -- settle <id> <dollars charged>
```

Prices are in `backend/src/models/prices.ts` with the date they were checked. A model without a price cannot be called.

## Development

| Command | What it does |
| --- | --- |
| `npm run check` | Type checks, tests and build |
| `npm test` | Tests only. Offline and free |
| `npm run test:db` | Database tests, on a throwaway MySQL server in `/tmp`. Never touches the real one |
| `npm run server` and `npm run dev` | API and page with live reload, in two terminals. Open the address Vite prints |
