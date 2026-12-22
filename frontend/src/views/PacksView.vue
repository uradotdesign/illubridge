<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { PhArrowUpRight, PhPlus, PhMagnifyingGlass, PhX, PhTrash, PhStack } from '@phosphor-icons/vue';
import { imageSource } from '../library';
import { personal } from '../selection';
import { packs, packPath } from '../packs';

const groups = ref([]);
const status = ref('loading');
const route = useRoute();
const mine = computed(() => route.query.view === 'mine');
const query = ref('');
const removing = ref('');
const results = computed(() => {
  const terms = query.value.toLowerCase().trim().split(/\s+/);
  return groups.value.filter(pack => terms.every(term => pack.search.includes(term)));
});

function remove(id) {
  personal.value = personal.value.filter(pack => pack.id !== id);
  removing.value = '';
}

async function load() {
  status.value = 'loading';
  try {
    const response = await fetch('/svgs/packs');
    if (!response.ok) throw new Error();
    const data = await response.json();
    const byKey = new Map(data.artwork.map(item => [item.key, item]));
    groups.value = packs.flatMap(pack => {
      const items = data.groups.find(group => group.slug === pack.slug)?.items;
      if (!items?.length) return [];
      const search = [pack.title, ...items.flatMap(item => [item.title, ...(item.tags || [])])].join(' ').toLowerCase();
      return [{ ...pack, search, count: items.length, covers: items.map(item => byKey.get(item.key)).filter(Boolean) }];
    });
    status.value = 'ready';
  } catch { status.value = 'failed'; }
}
watch(mine, active => {
  removing.value = '';
  if (!active && status.value !== 'ready') load();
}, { immediate: true });
</script>
<template>
  <section class="intro">
    <div>
      <h1>Illustration packs<span>.</span></h1>
      <p>Pick a set for your next workshop, article or slide deck.</p>
    </div>
    <RouterLink class="primary" to="/packs/new"><PhPlus :size="18"/>Create a pack</RouterLink>
  </section>
  <div class="shelf">
    <div class="switch">
      <RouterLink to="/packs" :aria-current="!mine ? 'page' : null">Explore</RouterLink>
      <RouterLink to="/packs?view=mine" :aria-current="mine ? 'page' : null">My packs ({{ personal.length }})</RouterLink>
    </div>
    <div v-if="!mine" class="search">
      <PhMagnifyingGlass :size="20"/>
      <input type="search" v-model="query" placeholder="Search packs and artwork…" aria-label="Search packs" maxlength="80" @keydown.esc="query = ''">
      <button v-if="query" class="icon" @click="query = ''" aria-label="Clear search"><PhX/></button>
    </div>
  </div>
  <section v-if="mine" class="personal">
    <p v-if="personal.length">These packs and their colors are stored in this browser. Removing one keeps your bookmarks intact.</p>
    <div v-else class="empty">
      <h2>Keep a selection for later</h2>
      <p>Pick illustrations from across the library and choose Save pack to keep them here.</p>
      <RouterLink class="outline" to="/packs/new">Build your first pack</RouterLink>
    </div>
    <article v-for="pack in personal" :key="pack.id">
      <RouterLink :to="'/packs/mine#' + pack.id">
        <span class="sample-color" :style="{background:pack.color}"><PhStack weight="fill" :size="28"/></span>
        <div><h2>{{ pack.name }}</h2><p>{{ pack.ids.length }} {{ pack.ids.length === 1 ? 'illustration' : 'illustrations' }} · {{ pack.color.toUpperCase() }}</p></div>
      </RouterLink>
      <button v-if="removing !== pack.id" class="icon" :aria-label="'Remove ' + pack.name" @click="removing = pack.id"><PhTrash :size="20"/></button>
      <div v-else class="confirm-remove">
        <button class="outline" @click="removing = ''">Cancel</button>
        <button class="primary" @click="remove(pack.id)">Remove pack</button>
      </div>
    </article>
  </section>
  <div v-else-if="status === 'loading'" class="packs" role="status">
    <span class="sr">Loading packs</span>
    <div v-for="pack in packs" :key="pack.slug" class="cover skeleton"></div>
  </div>
  <div v-else-if="status === 'failed'" class="empty" role="alert">
    <p>Couldn’t load the packs.</p><button class="outline" @click="load">Try again</button>
  </div>
  <div v-else-if="!groups.length" class="empty">
    <h2>No curated packs available</h2>
    <p>Choose artwork from the library to assemble your own set.</p>
    <RouterLink class="outline" to="/packs/new">Choose illustrations</RouterLink>
  </div>
  <div v-else-if="!results.length" class="empty">
    <h2>No matching packs</h2>
    <button class="outline" @click="query = ''">Show all packs</button>
  </div>
  <div v-else class="packs">
    <RouterLink v-for="pack in results" :key="pack.slug" :to="packPath(pack)">
      <div class="cover" :style="{ background:pack.paper }">
        <img v-for="item in pack.covers" :key="item._id" :src="imageSource(item.svg)" alt="">
      </div>
      <div class="line">
        <div><h2>{{ pack.title }}</h2>
          <p>{{ pack.count }} {{ pack.count === 1 ? 'illustration' : 'illustrations' }}</p>
        </div>
        <PhArrowUpRight :size="24"/>
      </div>
    </RouterLink>
  </div>
  <section class="tips">
    <h2>Make it yours</h2>
    <p>Choose a color for the whole set, then select the illustrations you need. Share a link or download a ZIP with credits.</p>
    <RouterLink to="/guide">Read the illustration guide <PhArrowUpRight/></RouterLink>
  </section>
</template>
<style scoped>
.shelf, .switch, .personal article, .personal article a, .confirm-remove { display:flex; align-items:center; gap:14px; }
.shelf { justify-content:space-between; margin-bottom:28px; flex-wrap:wrap; }
.switch { background:var(--paper); border-radius:12px; gap:3px; padding:4px; }
.switch a { border-radius:9px; padding:8px 18px; font-size:15px; font-weight:600; color:var(--muted); }
.switch a[aria-current] { color:var(--ink); background:white; box-shadow:0 1px 4px #201d1120; }
.search { height:46px; max-width:360px; }
.personal article { border-bottom:1px solid var(--line); padding:20px 0; flex-wrap:wrap; }
.personal article a { flex:1; min-width:min(230px,100%); }
.personal h2 { font-size:22px; margin-bottom:4px; }
.personal article p { font-size:14px; }
.sample-color { flex-shrink:0; width:62px; height:62px; border-radius:16px; display:grid; place-items:center; border:1px solid #0001; }
.sample-color svg { color:white; filter:drop-shadow(0 1px 2px #0006); }
@media(max-width:600px) { .search { flex-basis:100%; max-width:none; } }
.packs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:36px 26px; }
.cover { display:flex; justify-content:center; align-items:center; aspect-ratio:2.15; border-radius:18px; overflow:hidden; background:var(--paper); }
.cover img { width:31%; aspect-ratio:1.08; object-fit:contain; background:white; padding:1%; border-radius:9%; box-shadow:0 8px 20px #33291312; transition:transform .3s ease; }
.cover img:first-child:not(:only-child) { transform:translate(12%,8%) rotate(-12deg); }
.cover img:nth-child(2) { z-index:1; transform:translateY(-5%); }
.cover img:nth-child(3) { transform:translate(-12%,8%) rotate(12deg); }
.packs a:hover img:first-child:not(:only-child) { transform:translate(8%,6%) rotate(-15deg); }
.packs a:hover img:nth-child(2) { transform:translateY(-10%); }
.packs a:hover img:nth-child(3) { transform:translate(-8%,6%) rotate(15deg); }
.line { display:flex; align-items:center; justify-content:space-between; padding:18px 4px 0; }
.line h2 { font-size:clamp(22px,2vw,28px); }
.line p { font-size:15px; margin-top:4px; }
.tips { border-top:1px solid var(--line); padding-top:36px; margin-top:48px; }
.tips p { max-width:55ch; margin:10px 0 18px; }
.tips a { display:inline-flex; align-items:center; gap:6px; font-weight:620; }
@media(max-width:700px) { .packs { grid-template-columns:1fr; gap:28px; } .line { padding-top:12px; } }
</style>
