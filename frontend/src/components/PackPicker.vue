<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { PhCheck, PhMagnifyingGlass, PhX, PhCaretLeft, PhCaretRight, PhPlus } from '@phosphor-icons/vue';
import { catalog, imageSource } from '../library';

const props = defineProps({ selected: { type: Array, required: true }, inline: Boolean });
defineEmits(['add', 'close']);
const root = ref(null);
const grid = ref(null);
const query = ref('');
const category = ref('');
const page = ref(1);
const topics = ref([]);
const records = ref([]);
const retry = ref(0);
const status = ref('loading');
const total = ref(0);
const picks = ref([]);
const pages = computed(() => Math.ceil(total.value / 24));
const full = computed(() => props.selected.length + picks.value.length >= 100);

function picked(item) {
  return picks.value.some(pick => pick._id === item._id);
}
function toggle(item) {
  if (picked(item)) picks.value = picks.value.filter(pick => pick._id !== item._id);
  else if (!full.value) picks.value.push(item);
}

watch([query, category], () => { page.value = 1; });
watch(page, () => {
  if (props.inline && root.value?.getBoundingClientRect().top < 0) root.value.scrollIntoView();
});
watch([query, category, page, retry], ([q, topic, number], previous, cleanup) => {
  const controller = new AbortController();
  status.value = 'loading';
  const timeout = setTimeout(async () => {
    try {
      const data = await catalog({ q: q.trim(), category: topic, sort: 'newest', page: number }, controller.signal);
      if (controller.signal.aborted) return;
      records.value = data.items;
      total.value = data.total;
      topics.value = data.topics;
      status.value = 'ready';
      if (grid.value) grid.value.scrollTop = 0;
    } catch {
      if (!controller.signal.aborted) status.value = 'failed';
    }
  }, previous.length && previous[0] !== q ? 200 : 0);
  cleanup(() => { clearTimeout(timeout); controller.abort(); });
}, { immediate: true });
onMounted(() => root.value.showModal?.());
</script>

<template>
  <component :is="inline ? 'section' : 'dialog'" ref="root" class="picker" aria-labelledby="pick-title"
    @cancel="$emit('close')" @click.self="$emit('close')">
    <div class="inside">
      <div class="top">
        <h2 id="pick-title">{{ inline ? 'Choose illustrations' : 'Add illustrations' }}</h2>
        <button v-if="!inline" class="icon" aria-label="Close library" @click="$emit('close')"><PhX :size="20"/></button>
      </div>
      <div class="filters">
        <div class="search">
          <PhMagnifyingGlass :size="20"/>
          <input v-model="query" type="search" aria-label="Search library" placeholder="Search…" maxlength="80">
          <button v-if="query" class="icon" aria-label="Clear library search" @click="query = ''"><PhX/></button>
        </div>
        <select v-model="category" aria-label="Library topic">
          <option value="">All topics</option>
          <option v-for="topic in topics" :key="topic">{{ topic }}</option>
        </select>
      </div>
      <div ref="grid" class="results" :aria-busy="status === 'loading'">
        <div v-if="status === 'failed'" class="empty" role="alert">
          <p>Couldn’t load the library.</p><button class="outline" @click="retry++">Try again</button>
        </div>
        <div v-else-if="status === 'ready' && !records.length" class="empty">
          <p>{{ query || category ? 'No matching illustrations' : 'No illustrations available' }}</p>
          <button v-if="query || category" class="outline" @click="query = ''; category = ''">Clear filters</button>
        </div>
        <div v-else class="choices">
          <template v-if="status === 'loading'"><div class="canvas skeleton" v-for="i in 8" :key="i"></div></template>
          <button v-for="item in status === 'ready' ? records : []" :key="item._id"
            :aria-label="'Pick ' + item.title" :aria-pressed="selected.includes(item._id) || picked(item)"
            :disabled="selected.includes(item._id) || (full && !picked(item))" @click="toggle(item)">
            <span class="canvas"><img :src="imageSource(item.svg)" alt="" loading="lazy"></span>
            <span class="name">{{ item.title }}</span>
            <span class="mark"><PhCheck v-if="selected.includes(item._id) || picked(item)" weight="bold"/><PhPlus v-else/></span>
          </button>
        </div>
      </div>
      <div class="bottom">
        <div class="pager">
          <button class="icon" aria-label="Previous library page" :disabled="page <= 1 || status !== 'ready'" @click="page--"><PhCaretLeft/></button>
          <span>{{ page }} / {{ pages || 1 }}</span>
          <button class="icon" aria-label="Next library page" :disabled="page >= pages || status !== 'ready'" @click="page++"><PhCaretRight/></button>
        </div>
        <div v-if="picks.length" class="tray" aria-label="Recent picks">
          <button v-for="item in picks.slice(-5)" :key="item._id" :aria-label="'Remove ' + item.title + ' from picks'" :title="'Remove ' + item.title" @click="toggle(item)">
            <img :src="imageSource(item.svg)" alt=""><PhX weight="bold"/>
          </button>
        </div>
        <span role="status">{{ full ? '100 item limit' : picks.length + ' chosen' }}</span>
        <button class="primary" :disabled="!picks.length" @click="$emit('add', picks)">Add to pack</button>
      </div>
    </div>
  </component>
</template>

<style scoped>
.picker { width:min(94vw,980px); scroll-margin-top:15px; }
section.picker { width:100%; }
.inside { display:flex; flex-direction:column; gap:18px; }
dialog .inside { padding:22px 26px 0; max-height:90dvh; }
.top, .filters, .bottom, .pager { display:flex; align-items:center; gap:14px; }
.top { justify-content:space-between; }
.top h2 { font-size:24px; }
.filters select, .search { height:46px; }
.filters select { border:1px solid var(--line); border-radius:12px; background:white; padding:0 10px; max-width:40%; }
.results { overflow-y:auto; overscroll-behavior:contain; padding:5px; margin:-5px; min-height:90px; }
section .choices button { scroll-margin-bottom:90px; }
section .results { overflow:visible; }
.choices { display:grid; gap:20px 16px; grid-template-columns:repeat(4,minmax(0,1fr)); }
.choices button { position:relative; text-align:left; border-radius:14px; }
.canvas { aspect-ratio:1.42; border:2px solid transparent; }
.canvas img { width:80%; }
.name { display:block; padding:8px 2px 0; font-size:14px; font-weight:600; overflow-wrap:anywhere; }
.mark { position:absolute; top:7px; right:7px; display:grid; place-items:center; width:25px; height:25px; background:white; border:1px solid var(--line); border-radius:50%; }
[aria-pressed=true] .canvas { border-color:var(--ink); }
[aria-pressed=true] .mark { color:white; background:var(--ink); }
button:not(:disabled):hover .canvas { background:#eeeee9; }
button:disabled { cursor:default; }
.bottom { padding:14px 0; font-size:14px; font-weight:600; border-top:1px solid var(--line); background:white; }
section .bottom { position:sticky; bottom:0; }
.pager { gap:4px; margin-right:auto; }
.tray { display:flex; gap:8px; }
.tray button { position:relative; background:var(--paper); padding:3px; border-radius:7px; }
.tray img { width:48px; height:36px; object-fit:contain; }
.tray svg { position:absolute; top:-5px; right:-5px; width:15px; height:15px; padding:3px; background:var(--ink); border-radius:50%; color:white; }
@media(max-width:770px) { .tray { display:none; } }
@media(max-width:800px) { .choices { grid-template-columns:repeat(3,minmax(0,1fr)); } }
@media(max-width:600px) {
  dialog .inside { padding:16px 16px 0; }
  .choices { grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px 10px; }
  .canvas { aspect-ratio:1.12; }
  .filters { flex-wrap:wrap; gap:8px; }
  .filters select { font-size:14px; padding:0 4px; }
  .bottom { gap:5px; font-size:12px; }
  .bottom .primary { padding:10px 9px; font-size:13px; }
  .pager .icon { width:28px; }
  .mark { width:22px; height:22px; top:4px; right:4px; }
}
</style>
