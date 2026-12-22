<script setup>
import { onMounted, ref } from 'vue';
import { PhArrowUpRight, PhPlus } from '@phosphor-icons/vue';
import { catalog, imageSource } from '../library';
import { packs, packPath } from '../packs';

const groups = ref([]);
const status = ref('loading');

async function load() {
  status.value = 'loading';
  try {
    const keys = packs.flatMap(pack => pack.keys);
    const { items } = await catalog({ keys: keys.join(',') });
    const byKey = new Map(items.map(item => [item.key, item]));
    groups.value = packs.map(pack => ({
      ...pack, items: pack.keys.map(key => byKey.get(key)).filter(Boolean),
    })).filter(pack => pack.items.length);
    status.value = 'ready';
  } catch { status.value = 'failed'; }
}
onMounted(load);
</script>
<template>
  <section class="intro">
    <div>
      <h1>Illustration packs<span>.</span></h1>
      <p>Pick a set for your next workshop, article or slide deck.</p>
    </div>
    <RouterLink class="primary" to="/packs/new"><PhPlus :size="18"/>Create a pack</RouterLink>
  </section>
  <div v-if="status === 'loading'" class="packs" role="status">
    <span class="sr">Loading packs</span>
    <div v-for="pack in packs" :key="pack.slug" class="cover skeleton"></div>
  </div>
  <div v-else-if="status === 'failed'" class="empty" role="alert">
    <p>Couldn’t load the packs.</p><button class="outline" @click="load">Try again</button>
  </div>
  <div v-else-if="!groups.length" class="empty">
    <h2>No curated packs available</h2>
    <p>Bookmark illustrations in the library to assemble your own set.</p>
    <RouterLink class="outline" to="/">Browse illustrations</RouterLink>
  </div>
  <div v-else class="packs">
    <RouterLink v-for="pack in groups" :key="pack.slug" :to="packPath(pack)">
      <div class="cover" :style="{ background:pack.paper }">
        <img v-for="item in pack.items.slice(0,3)" :key="item._id" :src="imageSource(item.svg)" alt="">
      </div>
      <div class="line">
        <div><h2>{{ pack.title }}</h2>
          <p>{{ pack.items.length }} {{ pack.items.length === 1 ? 'illustration' : 'illustrations' }}</p>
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
