<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Budget, DatabaseState, Outcome, Provenance, ReplyRecord } from '../../backend/src/api/types.ts';
import { getStatus, sendTurn, startConversation } from './api.ts';
import mandalaBlack from './assets/tractatus-mandala-full-black.svg';
import mandalaWhite from './assets/tractatus-mandala-full-white.svg';
import EntryForm from './EntryForm.vue';
import ReplyText from './ReplyText.ts';
import { switchTheme, theme } from './theme.ts';
import Wordmark from './Wordmark.ts';
import { proposalsIn, withoutMarks } from '../../backend/src/api/proposal.ts';
import { noteOn, toMarkdown, type Entry as Written } from '../../backend/src/api/transcript.ts';

type Entry = Written & { reply?: ReplyRecord };

const provenance = ref<Provenance>();
const budget = ref<Budget>();
const database = ref<DatabaseState>('off');
/** The switch. It stays where it is put for the next conversation, until the page is reloaded. */
const inDatabase = ref(true);
/** Off whenever the page loads, so the study is only opened on purpose. */
const authorMode = ref(false);
const conversationId = ref('');
const entries = ref<Entry[]>([]);
const draft = ref('');
const answering = ref(false);
const problem = ref('');
const composer = ref<HTMLTextAreaElement>();
const articles = ref<HTMLElement[]>([]);

const isMock = computed(() => provenance.value?.provider === 'mock');
const speaker = computed(() => (isMock.value ? 'Mock model' : 'Earthemeus'));
const unsaved = computed(() => entries.value.some(({ reply }) => reply && !reply.savedTo));
const missing = computed(() => entries.value.findLast(({ reply }) => reply)?.reply?.savedInDatabase === false);
const dollars = (usd: number, places = 2) => `$${usd.toFixed(places)}`;
const outcomes: Record<Outcome, string> = {
  complete: '',
  cut_off: 'This reply stopped before it was finished.',
  refused: 'The model provider declined to answer this. It is not a position Earthemeus has taken.',
};

/** The page is read from disk, so it can be newer than the server that is still running. */
const OUTDATED = 'She has not been given the study. The server is running older code. Stop it with Ctrl+C in its terminal, then run ./start.sh again.';
const hasStudy = (given: Provenance) => given.documents.some(({ path }) => path.startsWith('constitution/exceptionalism_origins/'));

const explain = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function refresh() {
  try {
    const status = await getStatus(authorMode.value);
    if (!conversationId.value) provenance.value = status.provenance;
    budget.value = status.budget;
    database.value = status.database;
    problem.value = authorMode.value && !conversationId.value && !hasStudy(status.provenance) ? OUTDATED : '';
  } catch (error) {
    problem.value = explain(error);
  }
}

async function send() {
  const asked = draft.value.trim();
  if (!asked || answering.value) return;
  answering.value = true;
  problem.value = '';
  let finished = false;
  try {
    if (!conversationId.value) {
      const conversation = await startConversation(inDatabase.value, authorMode.value);
      // Checked before anything is sent, so a mistaken discussion costs nothing.
      if (authorMode.value && !hasStudy(conversation.provenance)) throw new Error(OUTDATED);
      conversationId.value = conversation.id;
      provenance.value = conversation.provenance;
    }
    entries.value.push({ asked, answer: '' });
    const entry = entries.value.at(-1)!;
    draft.value = '';
    await nextTick();
    articles.value.at(-1)?.scrollIntoView({ block: 'start' });
    for await (const event of sendTurn(conversationId.value, asked)) {
      if (event.type === 'text') entry.answer += event.text;
      else if (event.type === 'error') throw new Error(event.message);
      else {
        entry.reply = event.reply;
        budget.value = event.budget;
        finished = true;
      }
    }
    if (!finished) throw new Error('The reply stopped early.');
  } catch (error) {
    const message = explain(error);
    // An unfinished exchange is not part of the conversation, so return the question to the author.
    if (entries.value.at(-1)?.asked === asked && !entries.value.at(-1)?.reply) entries.value.pop();
    draft.value = asked;
    await refresh();
    problem.value = message;
  } finally {
    answering.value = false;
    await nextTick();
    composer.value?.focus();
  }
}

function startAgain() {
  const kept = unsaved.value ? 'Part of this conversation is not saved. Download it first to keep it.' : 'This conversation is saved, but it cannot be continued.';
  if (entries.value.length && !confirm(`Start again? ${kept}`)) return;
  conversationId.value = '';
  entries.value = [];
  void refresh();
  composer.value?.focus();
}

function download() {
  const url = URL.createObjectURL(new Blob([toMarkdown(entries.value, provenance.value!, noteOn({ test: database.value !== 'off' && !inDatabase.value, authorMode: authorMode.value }))], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `earthemeus-${new Date().toISOString().slice(0, 16).replace(':', '')}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    void send();
  }
}

const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
  if (entries.value.length) event.preventDefault();
};
watch(authorMode, () => void refresh());
onMounted(async () => {
  window.addEventListener('beforeunload', warnBeforeLeaving);
  await refresh();
  // The mock model's replies are only ever tests.
  if (isMock.value) inDatabase.value = false;
});
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeLeaving));
</script>

<template>
  <header>
    <div class="brand">
      <img :src="theme === 'dark' ? mandalaWhite : mandalaBlack" alt="" width="64" height="64" />
      <div>
        <h1><Wordmark /></h1>
        <p>Private conversation on this computer</p>
      </div>
    </div>
    <div class="actions">
      <button type="button" @click="switchTheme">{{ theme === 'dark' ? 'Light mode' : 'Dark mode' }}</button>
      <button type="button" :disabled="!entries.length || answering" @click="download">Download</button>
      <button type="button" :disabled="!entries.length || answering" @click="startAgain">Start again</button>
    </div>
    <div class="switch mode" :class="{ on: authorMode }">
      <input id="author-mode" v-model="authorMode" type="checkbox" role="switch" :disabled="!!conversationId || answering" />
      <label for="author-mode">Author Discussion Mode</label>
      <span>{{ authorMode ? 'On. She can read and question the study of where exceptionalism came from' : 'Off. She is not given the study of where exceptionalism came from' }}{{ conversationId ? '. Fixed until you start again' : '' }}</span>
    </div>
  </header>

  <main>
    <section class="notes">
      <p v-if="isMock" class="notice">The mock model is answering. This is not Earthemeus, and nothing leaves this computer.</p>
      <p v-else-if="provenance">What you write here is sent to {{ provenance.provider === 'anthropic' ? 'Anthropic' : provenance.provider }} with the constitution and protocol{{ authorMode ? ', the five essays and the shared understanding' : '' }}.</p>
      <p>She does not yet remember between conversations. Each one is saved on this computer, in <code>data/conversations</code>.</p>
      <div v-if="database !== 'off'" class="switch">
        <input id="in-database" v-model="inDatabase" type="checkbox" role="switch" :disabled="!!conversationId || answering" />
        <label for="in-database">Save to the database</label>
        <span>{{ inDatabase ? 'On' : 'Off. This is a test conversation, kept only as a file' }}{{ conversationId ? '. Fixed until you start again' : '' }}</span>
      </div>
      <p v-if="database === 'unavailable'" class="problem">The database cannot be reached. Conversations are still saved as files.</p>
      <details v-if="provenance">
        <summary>
          {{ provenance.approvedByBothAuthors ? 'Constitution approved by both authors' : 'Draft constitution, not yet approved by both authors' }}
          · {{ provenance.documents.length }} documents
        </summary>
        <div class="scroll">
          <table>
            <thead><tr><th>Document</th><th>Revision</th><th>Status</th><th>SHA-256</th></tr></thead>
            <tbody>
              <tr v-for="item in provenance.documents" :key="item.path">
                <td>{{ item.path }}</td>
                <td>{{ item.revision }}</td>
                <td>{{ item.status }}, {{ item.approval }}</td>
                <td><code :title="item.sha256">{{ item.sha256.slice(0, 12) }}</code></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>Edits to these files reach the next conversation, not this one.</p>
      </details>
    </section>

    <article v-for="(entry, i) in entries" :key="i" ref="articles">
      <div class="asked"><h2>You</h2><p>{{ entry.asked }}</p></div>
      <div class="answer">
        <h2>{{ speaker }}</h2>
        <ReplyText v-if="entry.answer" :text="withoutMarks(entry.answer)" />
        <p v-else-if="!entry.reply" class="quiet" role="status">Thinking…</p>
        <template v-if="entry.reply">
          <p v-if="outcomes[entry.reply.outcome]" class="notice">{{ outcomes[entry.reply.outcome] }}</p>
          <p class="quiet record">
            {{ entry.reply.model }} · {{ dollars(entry.reply.costUsd, 4) }} ·
            {{ provenance?.approvedByBothAuthors ? 'approved constitution' : 'draft constitution' }}
            <code :title="provenance?.contextSha256">{{ provenance?.contextSha256.slice(0, 12) }}</code>
          </p>
          <template v-if="authorMode">
            <EntryForm v-for="(proposal, n) in proposalsIn(entry.answer)" :key="n" :conversation="conversationId" :proposal="proposal" />
          </template>
        </template>
      </div>
    </article>
    <EntryForm v-if="authorMode && conversationId" :key="conversationId" :conversation="conversationId" />
  </main>

  <footer>
    <p v-if="missing" class="problem" role="alert">The database does not have all of this conversation yet. It will be tried again with your next message.</p>
    <p v-if="unsaved" class="problem" role="alert">Part of this conversation could not be saved. Download it to keep it.</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <form @submit.prevent="send">
      <label for="message" class="hidden">Message</label>
      <textarea id="message" ref="composer" v-model="draft" rows="3" maxlength="20000" autofocus
        placeholder="Write to her" @keydown="onKeydown" />
      <button type="submit" class="send" :disabled="!draft.trim() || answering || !provenance">Send</button>
    </form>
    <p v-if="budget" class="quiet" :class="{ warn: budget.nearLimit }">
      {{ dollars(budget.spentUsd) }} spent of {{ dollars(budget.limitUsd) }} this month<template v-if="budget.reservedUsd">,
      {{ dollars(budget.reservedUsd) }} held for calls whose cost is unconfirmed</template><template v-if="budget.nearLimit">. Replies stop at the limit</template>
    </p>
  </footer>
</template>
