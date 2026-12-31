<script setup lang="ts">
import { ref, useId } from 'vue';
import type { EntryRecord } from '../../backend/src/api/types.ts';
import { addEntry } from './api.ts';

/** With a proposal, her words to accept or edit. Without one, a place for the author's own. */
const { conversation, proposal } = defineProps<{ conversation: string; proposal?: string }>();
const field = useId();
const open = ref(proposal !== undefined);
const text = ref(proposal ?? '');
const written = ref<EntryRecord>();
const writing = ref(false);
const problem = ref('');

async function write() {
  writing.value = true;
  problem.value = '';
  try {
    written.value = await addEntry(conversation, text.value.trim(), proposal);
  } catch (error) {
    problem.value = error instanceof Error ? error.message : String(error);
  } finally {
    writing.value = false;
  }
}

function another() {
  written.value = undefined;
  text.value = '';
}
</script>

<template>
  <div class="entry quiet">
    <template v-if="written">
      <p role="status">Written to <code>{{ written.file }}</code> as {{ written.revision }}. She will read it in your next Author Discussion.</p>
      <button v-if="!proposal" type="button" @click="another">Write another</button>
    </template>
    <button v-else-if="!open" type="button" @click="open = true">Write an entry yourself</button>
    <template v-else>
      <label :for="field">{{ proposal ? 'She proposes this for our shared understanding. Edit it if you wish.' : 'Your entry for our shared understanding' }}</label>
      <textarea :id="field" v-model="text" rows="6" maxlength="20000" :disabled="writing" />
      <button type="button" :disabled="!text.trim() || writing" @click="write">Write to the file</button>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    </template>
  </div>
</template>
