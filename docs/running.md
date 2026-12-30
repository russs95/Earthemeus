# Running Earthemeus

This is Part A of the [first sprint](../roadmap.md#8-first-implementation-sprint): a private conversation on one computer. She has no database, no memory between conversations and no access to Moltbook.

## Start

You need Node.js 26. The repository pins it in `.nvmrc`.

```bash
nvm use
npm install
npm start
```

Open <http://127.0.0.1:4180>. Without a `.env` file the mock model answers. It is offline, free and says plainly that it is not Earthemeus. Stop the server with Ctrl+C, which also ends any conversation in progress.

## Speak with her

Live replies cost money. They send the constitution, the engagement protocol and what you write to Anthropic. The founding dialogue is never sent. Claude Opus 5.6 [requires 30-day data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) by the provider.

1. Copy `.env.example` to `.env`, which Git ignores.
2. Set `MODEL_PROVIDER=anthropic`.
3. Sign in with `ant auth login` ([ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)), or put an API key in `.env`. Never paste a key into a chat or a commit.
4. Run `npm start` again.

## Revising her

Edit the files in `constitution/` and `protocols/engagement.md`. Changes reach the next conversation. One already under way keeps the drafts it began with. The page lists each file's revision, approval status and hash.

Every article needs front matter with `id`, `revision`, `status`, `approval` and `scope: public`. If one cannot be read, she will not start, and the message names the file. The constitution counts as approved only when every document has `status: approved`, `approval: approved` and both authors in `approved_by`.

To review a conversation, download it from the page. Each exchange has an empty verdict line for the authors.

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
| `npm run server` and `npm run dev` | API and page with live reload, in two terminals. Open the address Vite prints |
