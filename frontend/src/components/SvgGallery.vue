<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  PhArrowDown, PhBookmarkSimple, PhCaretDown, PhDownloadSimple, PhMagnifyingGlass,
  PhSquaresFour, PhGridNine, PhX, PhSortAscending, PhShuffle,
} from '@phosphor-icons/vue';
import { accent, catalog, compact, imageSource, notify, saved, toggleSaved, validColor } from '../library';
import { download, downloadSet } from '../download';
import { artPath } from '../metadata';
import ColorPicker from './ColorPicker.vue';
import ArtworkDialog from './ArtworkDialog.vue';

const route = useRoute();
const router = useRouter();
const isSaved = route.name === 'Saved';
const search = ref(null);
const readSearch = () => typeof route.query.q === 'string' ? route.query.q.slice(0, 80) : '';
const query = ref(readSearch());
const category = computed(() => typeof route.query.topic === 'string' ? route.query.topic.slice(0, 32) : '');
const sort = computed({
  get: () => ['newest', 'title'].includes(route.query.sort) ? route.query.sort : 'featured',
  set: value => router.replace({ query: { ...route.query, sort: value === 'featured' ? undefined : value } }),
});
watch(() => route.query.q, () => { query.value = readSearch(); });
const savedIds = computed(() => isSaved ? saved.value.join(',') : undefined);
const topics = ref([]);
const records = ref([]);
const total = ref(0);
const loading = ref(true);
const failed = ref(false);
const exporting = ref(false);
const unavailable = ref([]);
const selected = ref(null);
const index = computed(() => records.value.findIndex(item => item._id === selected.value?._id));
let currentPage = 0;
let controller;
let timer;

async function load(append = false) {
  controller?.abort();
  const request = new AbortController();
  controller = request;
  loading.value = true;
  failed.value = false;
  const page = append ? currentPage + 1 : 1;
  if (!append) {
    records.value = [];
    unavailable.value = [];
  }
  try {
    const params = { q: query.value.trim(), category: category.value, sort: sort.value, page };
    if (isSaved) params.ids = savedIds.value;
    const result = await catalog(params, request.signal);
    if (request.signal.aborted) return;
    records.value.push(...result.items);
    total.value = result.total;
    topics.value = result.topics;
    if (!append) unavailable.value = result.unavailable || [];
    currentPage = page;
  } catch {
    if (!request.signal.aborted) failed.value = true;
  } finally {
    if (!request.signal.aborted) loading.value = false;
  }
}

watch([category, sort, savedIds, query], (values, old) => {
  clearTimeout(timer);
  controller?.abort();
  loading.value = true;
  timer = setTimeout(() => {
    if (query.value !== readSearch()) {
      router.replace({ query: { ...route.query, q: query.value || undefined } });
    }
    load();
  }, values[3] !== old[3] ? 200 : 0);
});
watch(() => route.query.art, async (id, previous, onCleanup) => {
  selected.value = null;
  if (!id || typeof id !== 'string') return;
  if (validColor(route.query.color)) accent.value = route.query.color;
  const cached = records.value.find(item => item._id === id);
  if (cached) {
    selected.value = cached;
    return;
  }
  const request = new AbortController();
  onCleanup(() => request.abort());
  try {
    const { items } = await catalog({ ids: id }, request.signal);
    if (!items.length) throw new Error();
    selected.value = items[0];
  } catch {
    if (!request.signal.aborted) {
      close();
      notify('This illustration is unavailable.');
    }
  }
}, { immediate: true });

function close() {
  choose(category.value);
}
function choose(topic) {
  router.replace({ query: { topic: topic || undefined, q: query.value || undefined, sort: route.query.sort } });
}
function step(offset) {
  const item = records.value[index.value + offset];
  if (item) router.replace({ query: { ...route.query, art: item._id, color: undefined } });
}
function preview(item, event) {
  if (event?.ctrlKey || event?.metaKey || event?.shiftKey || event?.altKey) return;
  event?.preventDefault();
  router.push({ query: { ...route.query, art: item._id } });
}
async function shuffle() {
  if (!total.value || loading.value) return;
  const choice = Math.floor(Math.random() * total.value);
  if (records.value[choice]) return preview(records.value[choice]);
  const request = controller;
  try {
    const params = { q: query.value.trim(), category: category.value, sort: sort.value, page: 1 + Math.floor(choice / 24) };
    if (isSaved) params.ids = savedIds.value;
    const { items } = await catalog(params, request.signal);
    if (!request.signal.aborted) preview(items[choice % 24]);
  } catch {
    if (!request.signal.aborted) notify('Could not pick an illustration. Try again.');
  }
}
function reset() {
  query.value = '';
  choose('');
}
function removeUnavailable() {
  saved.value = saved.value.filter(id => !unavailable.value.includes(id));
}
function shortcut(event) {
  if (event.key === '/' && !selected.value && document.activeElement !== search.value &&
      !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    search.value?.focus();
  }
}
async function archive() {
  exporting.value = true;
  try { await downloadSet([...saved.value]); }
  catch { notify('Could not download your saved illustrations.'); }
  finally { exporting.value = false; }
}
onMounted(() => {
  load();
  window.addEventListener('keydown', shortcut);
});
onUnmounted(() => {
  clearTimeout(timer);
  controller?.abort();
  window.removeEventListener('keydown', shortcut);
});
</script>
<template>
  <section class="intro">
    <div>
      <h1>{{ isSaved ? 'Saved illustrations' : 'Illustration library' }}<span>.</span></h1>
      <p>{{ isSaved ? 'Your bookmarks are stored in this browser.' : 'Customizable SVG illustrations for digital security and privacy.' }}</p>
    </div>
    <div class="colors"><span>Accent color</span><ColorPicker/></div>
  </section>
  <div class="toolbar">
    <div class="search">
      <PhMagnifyingGlass :size="23"/>
      <input ref="search" v-model="query" type="search" placeholder="Search illustrations…" maxlength="80" aria-label="Search illustrations" @keydown.esc="query = ''">
      <button v-if="query" class="icon" aria-label="Clear search" @click="query = ''"><PhX/></button>
      <kbd v-else>/</kbd>
    </div>
    <label class="sort">
      <PhSortAscending :size="21"/>
      <select v-model="sort" aria-label="Sort illustrations">
        <option value="featured">Featured</option><option value="newest">Newest</option><option value="title">Name A–Z</option>
      </select>
      <PhCaretDown :size="15"/>
    </label>
    <button v-if="!isSaved" class="outline shuffle" aria-label="Shuffle illustrations" title="Open a random result" :disabled="loading || !total" @click="shuffle">
      <PhShuffle :size="21"/><span>Shuffle</span>
    </button>
    <RouterLink v-if="isSaved && saved.length" class="outline create-pack" to="/packs/new">Create pack</RouterLink>
    <button v-if="isSaved && saved.length" class="primary" :disabled="exporting" @click="archive">
      <PhDownloadSimple :size="19"/>{{ exporting ? 'Preparing…' : 'Download all' }}
    </button>
  </div>
  <div class="filterbar">
    <label class="mobile-topics">
      <select :value="category" aria-label="Filter by topic" @change="choose($event.target.value)">
        <option value="">All topics</option>
        <option v-for="topic in topics" :key="topic">{{ topic }}</option>
      </select>
      <PhCaretDown :size="14"/>
    </label>
    <span class="result-count" v-if="!loading && !failed">{{ total }} {{ total === 1 ? 'result' : 'results' }}</span>
    <div class="topics" role="group" aria-label="Filter by topic">
      <button :aria-pressed="!category" @click="choose('')">All<span v-if="!category && !loading && !failed">{{ total }}</span></button>
      <button v-for="topic in topics" :key="topic" :aria-pressed="category === topic" @click="choose(topic)">{{ topic }}</button>
    </div>
    <div class="density" role="group" aria-label="Grid density">
      <button class="icon" :aria-pressed="!compact" title="Comfortable grid" aria-label="Comfortable grid" @click="compact = false"><PhSquaresFour :size="21" :weight="!compact ? 'fill' : 'regular'"/></button>
      <button class="icon" :aria-pressed="compact" title="Compact grid" aria-label="Compact grid" @click="compact = true"><PhGridNine :size="21" :weight="compact ? 'fill' : 'regular'"/></button>
    </div>
  </div>
  <span class="sr" role="status">{{ loading ? 'Loading illustrations' : total + ' illustrations' }}</span>
  <p v-if="isSaved && unavailable.length" class="missing-saved">
    {{ unavailable.length }} saved {{ unavailable.length === 1 ? 'illustration is' : 'illustrations are' }} no longer available.
    <button class="outline" @click="removeUnavailable">Remove unavailable bookmarks</button>
  </p>
  <div class="gallery" :class="{compact}" :aria-busy="loading">
    <article v-for="item in records" :key="item._id">
      <a class="open-art" :href="artPath(item)" :aria-label="'Open ' + item.title" @click="preview(item, $event)">
        <span class="canvas"><img :src="imageSource(item.svg)" :alt="item.description || item.title" loading="lazy"></span>
        <span class="caption">{{ item.title }}</span>
      </a>
      <button class="icon bookmark" :aria-pressed="saved.includes(item._id)" :aria-label="'Save ' + item.title" @click="toggleSaved(item._id)">
        <PhBookmarkSimple :size="21" :weight="saved.includes(item._id) ? 'fill' : 'regular'"/>
      </button>
      <button v-if="item.exportable" class="icon direct" title="Download SVG" :aria-label="'Download ' + item.title + ' SVG'" @click="download(item)">
        <PhDownloadSimple :size="20"/>
      </button>
    </article>
    <template v-if="loading && !records.length"><div v-for="n in 8" :key="n" class="canvas skeleton"></div></template>
  </div>
  <div v-if="failed" class="empty" role="alert">
    <h2>Couldn’t load illustrations.</h2><button class="outline" @click="load(!!records.length)">Try again</button>
  </div>
  <div v-else-if="!loading && !records.length" class="empty">
    <template v-if="isSaved && !saved.length">
      <PhBookmarkSimple :size="36"/><h2>No saved illustrations yet</h2>
      <p>Use the bookmark on an illustration to save it here.</p>
      <RouterLink class="primary" to="/">Browse illustrations</RouterLink>
    </template>
    <template v-else-if="query || category">
      <h2>No matching illustrations</h2><button class="outline" @click="reset">Clear filters</button>
    </template>
    <template v-else-if="isSaved"><RouterLink class="primary" to="/">Browse illustrations</RouterLink></template>
    <template v-else><h2>No illustrations yet.</h2><RouterLink class="outline" to="/manage">Manage library</RouterLink></template>
  </div>
  <div v-else-if="records.length && (records.length < total || records.length > 24)" class="progress">
    <p>Showing {{ records.length }} of {{ total }} illustrations</p>
    <progress :value="records.length" :max="total" aria-label="Illustrations loaded"></progress>
    <button v-if="records.length < total" class="outline more" :disabled="loading" @click="load(true)">
      {{ loading ? 'Loading…' : 'Load more' }} <PhArrowDown/>
    </button>
    <button v-else class="outline more" @click="search.focus()">Back to search</button>
  </div>
  <ArtworkDialog v-if="selected" :item="selected" :index="index" :count="records.length"
    @step="step" @close="close" @tag="query = $event; choose('')"/>
</template>
