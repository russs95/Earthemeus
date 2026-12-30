<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import type { Budget, Outcome, Provenance } from '../../backend/src/api/types.ts';
import { getStatus, sendTurn, startConversation } from './api.ts';
import ReplyText from './ReplyText.ts';
import { toMarkdown, type Entry } from './transcript.ts';

const provenance = ref<Provenance>();
const budget = ref<Budget>();
const conversationId = ref('');
const entries = ref<Entry[]>([]);
const draft = ref('');
const answering = ref(false);
const problem = ref('');
const composer = ref<HTMLTextAreaElement>();
const articles = ref<HTMLElement[]>([]);

const isMock = computed(() => provenance.value?.provider === 'mock');
const speaker = computed(() => (isMock.value ? 'Mock model' : 'Earthemeus'));
const dollars = (usd: number, places = 2) => `$${usd.toFixed(places)}`;
const outcomes: Record<Outcome, string> = {
  complete: '',
  cut_off: 'This reply stopped before it was finished.',
  refused: 'The model provider declined to answer this. It is not a position Earthemeus has taken.',
};

const explain = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function refresh() {
  try {
    const status = await getStatus();
    if (!conversationId.value) provenance.value = status.provenance;
    budget.value = status.budget;
    problem.value = '';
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
      const conversation = await startConversation();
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
  if (entries.value.length && !confirm('Start again? This conversation is not saved unless you download it.')) return;
  conversationId.value = '';
  entries.value = [];
  void refresh();
  composer.value?.focus();
}

function download() {
  const url = URL.createObjectURL(new Blob([toMarkdown(entries.value, provenance.value!)], { type: 'text/markdown' }));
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
onMounted(() => {
  window.addEventListener('beforeunload', warnBeforeLeaving);
  void refresh();
});
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeLeaving));
</script>

<template>
  <header>
    <div>
      <h1>Earthemeus</h1>
      <p>Private conversation on this computer</p>
    </div>
    <div class="actions">
      <button type="button" :disabled="!entries.length || answering" @click="download">Download</button>
      <button type="button" :disabled="!entries.length || answering" @click="startAgain">Start again</button>
    </div>
  </header>

  <main>
    <section class="notes">
      <p v-if="isMock" class="notice">The mock model is answering. This is not Earthemeus, and nothing leaves this computer.</p>
      <p v-else-if="provenance">What you write here is sent to {{ provenance.provider === 'anthropic' ? 'Anthropic' : provenance.provider }} with the constitution and protocol.</p>
      <p>She does not yet remember between conversations. Download one to keep it.</p>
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
        <ReplyText v-if="entry.answer" :text="entry.answer" />
        <p v-else-if="!entry.reply" class="quiet" role="status">Thinking…</p>
        <template v-if="entry.reply">
          <p v-if="outcomes[entry.reply.outcome]" class="notice">{{ outcomes[entry.reply.outcome] }}</p>
          <p class="quiet record">
            {{ entry.reply.model }} · {{ dollars(entry.reply.costUsd, 4) }} ·
            {{ provenance?.approvedByBothAuthors ? 'approved constitution' : 'draft constitution' }}
            <code :title="provenance?.contextSha256">{{ provenance?.contextSha256.slice(0, 12) }}</code>
          </p>
        </template>
      </div>
    </article>
  </main>

  <footer>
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
