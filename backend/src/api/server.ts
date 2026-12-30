import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import type { Config } from '../config.ts';
import type { Gateway } from '../models/gateway.ts';
import { Conversations, RequestError } from './conversations.ts';
import type { ReplyEvent } from './types.ts';

const MAX_BODY_BYTES = 100_000;
const MAX_MESSAGE_CHARACTERS = 20_000;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

/** Loopback alone does not stop another website from calling this page's API through the browser. */
function checkCaller(request: IncomingMessage, port: number): void {
  const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  if (!hosts.includes(request.headers.host ?? '')) throw new RequestError(403, 'Unknown host.');
  if (request.method === 'GET') return;
  const { origin } = request.headers;
  if (origin !== undefined && !hosts.some((host) => origin === `http://${host}`)) {
    throw new RequestError(403, 'Requests from other sites are not accepted.');
  }
  if (!request.headers['content-type']?.startsWith('application/json')) {
    throw new RequestError(415, 'Send JSON.');
  }
}

async function readMessage(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new RequestError(413, 'That message is too long.');
    chunks.push(chunk);
  }
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'That request could not be read.');
  }
  const text = typeof body === 'object' && body !== null && 'text' in body ? body.text : undefined;
  if (typeof text !== 'string' || !text.trim()) throw new RequestError(400, 'Write something first.');
  if (text.length > MAX_MESSAGE_CHARACTERS) {
    throw new RequestError(413, `Keep a message under ${MAX_MESSAGE_CHARACTERS.toLocaleString('en')} characters.`);
  }
  return text.trim();
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export function createApp(config: Config, gateway: Gateway): Server {
  const conversations = new Conversations(config, gateway);
  const pages = path.join(config.root, 'frontend/dist');

  const json = (response: ServerResponse, status: number, body: unknown): void => {
    response.writeHead(status, { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(body));
  };

  async function page(pathname: string, response: ServerResponse): Promise<void> {
    const file = path.resolve(pages, `.${pathname === '/' ? '/index.html' : decodeURIComponent(pathname)}`);
    if (!file.startsWith(pages + path.sep)) throw new RequestError(404, 'Not found.');
    let content: Buffer;
    try {
      content = await readFile(file);
    } catch {
      throw new RequestError(404, pathname === '/' ? 'The page is not built yet. Run npm start.' : 'Not found.');
    }
    response.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    response.end(content);
  }

  async function converse(id: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
    const text = await readMessage(request);
    const send = (event: ReplyEvent): void => {
      if (!response.headersSent) {
        response.writeHead(200, { ...HEADERS, 'Content-Type': 'application/x-ndjson; charset=utf-8' });
      }
      // If the page has closed, let the reply finish anyway so that its cost is known.
      if (!response.destroyed) response.write(`${JSON.stringify(event)}\n`);
    };
    try {
      const reply = await conversations.reply(id, text, (part) => send({ type: 'text', text: part }));
      send({ type: 'done', reply, budget: gateway.ledger.budget() });
    } catch (error) {
      if (error instanceof RequestError) throw error;
      send({ type: 'error', message: messageOf(error) });
    }
    response.end();
  }

  async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    checkCaller(request, (server.address() as AddressInfo).port);
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const call = `${request.method} ${pathname}`;
    if (call === 'GET /api/v1/status') return json(response, 200, await conversations.status());
    if (call === 'POST /api/v1/conversations') return json(response, 201, await conversations.start());
    const turn = /^POST \/api\/v1\/conversations\/([0-9a-f-]{36})\/turns$/.exec(call);
    if (turn) return converse(turn[1]!, request, response);
    if (request.method === 'GET' && !pathname.startsWith('/api/')) return page(pathname, response);
    throw new RequestError(404, 'Not found.');
  }

  const server = createServer((request, response) => {
    route(request, response).catch((error: unknown) => {
      if (response.headersSent) return void response.end();
      json(response, error instanceof RequestError ? error.status : 500, { error: messageOf(error) });
    });
  });
  return server;
}
