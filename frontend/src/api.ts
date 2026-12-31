import type { Conversation, EntryRecord, ReplyEvent, Status } from '../../backend/src/api/types.ts';

async function call(path: string, body?: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, body === undefined ? {} : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('The server is not answering. Check that npm start is still running.');
  }
  if (!response.ok) {
    const detail = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(detail.error ?? `The server returned ${response.status}.`);
  }
  return response;
}

export const getStatus = async (authorMode: boolean): Promise<Status> => (await call(`/status?authorMode=${authorMode}`)).json();
export const startConversation = async (inDatabase: boolean, authorMode: boolean): Promise<Conversation> =>
  (await call('/conversations', { inDatabase, authorMode })).json();
export const addEntry = async (id: string, text: string, proposal?: string): Promise<EntryRecord> =>
  (await call(`/conversations/${id}/understanding`, { text, proposal })).json();

export async function* sendTurn(id: string, text: string): AsyncGenerator<ReplyEvent> {
  const response = await call(`/conversations/${id}/turns`, { text });
  const decoder = new TextDecoder();
  const reader = response.body!.getReader();
  let waiting = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    waiting += decoder.decode(value, { stream: true });
    const lines = waiting.split('\n');
    waiting = lines.pop()!;
    for (const line of lines) yield JSON.parse(line) as ReplyEvent;
  }
}
