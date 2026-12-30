import { defineComponent, h, type VNodeChild } from 'vue';

const INLINE = /\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

function inline(text: string): VNodeChild[] {
  const nodes: VNodeChild[] = [];
  let from = 0;
  for (const match of text.matchAll(INLINE)) {
    nodes.push(text.slice(from, match.index));
    const [whole, strong, em, code, label, href] = match;
    if (strong) nodes.push(h('strong', inline(strong)));
    else if (em) nodes.push(h('em', inline(em)));
    else if (code) nodes.push(h('code', code));
    else nodes.push(h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, inline(label!)));
    from = match.index + whole.length;
  }
  nodes.push(text.slice(from));
  return nodes;
}

function block(text: string): VNodeChild {
  const lines = text.split('\n');
  const items = (marker: RegExp) => lines.map((line) => h('li', inline(line.replace(marker, ''))));
  if (lines.every((line) => /^\s*[-*]\s+/.test(line))) return h('ul', items(/^\s*[-*]\s+/));
  if (lines.every((line) => /^\s*\d+\.\s+/.test(line))) return h('ol', items(/^\s*\d+\.\s+/));
  if (lines.every((line) => line.startsWith('>'))) return h('blockquote', inline(lines.map((line) => line.replace(/^>\s?/, '')).join('\n')));
  const heading = /^#{1,6}\s+(.*)$/.exec(text);
  return heading ? h('p', h('strong', inline(heading[1]!))) : h('p', inline(text));
}

/** Builds elements directly, so nothing a model writes is ever treated as HTML. */
export default defineComponent({
  props: { text: { type: String, required: true } },
  setup: (props) => () => h('div', { class: 'prose' }, props.text.trim().split(/\n{2,}/).filter(Boolean).map(block)),
});
