<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { PhArrowLeft } from '@phosphor-icons/vue';
import { accent, imageSource, normalize, validColor } from '../library';
import { setHead } from '../head';
import { artPath } from '../metadata';
import { packs, packPath } from '../packs';
import ArtworkDialog from '../components/ArtworkDialog.vue';
import NotFoundView from './NotFoundView.vue';

const route = useRoute();
const router = useRouter();
const item = ref(null);
const pack = computed(() => packs.find(group => group.keys.includes(item.value?.key)));
const related = ref([]);
const status = ref('loading');
const request = new AbortController();

async function load() {
  status.value = 'loading';
  try {
    const response = await fetch('/svgs/artwork/' + encodeURIComponent(route.params.slug), { signal: request.signal });
    if (request.signal.aborted) return;
    if (response.status === 404) {
      status.value = 'missing';
      setHead(route);
      return;
    }
    if (!response.ok) throw new Error();
    const result = await response.json();
    if (request.signal.aborted) return;
    if (validColor(route.query.color)) accent.value = route.query.color;
    item.value = normalize(result.item);
    related.value = result.related.map(normalize);
    setHead(route, item.value);
    status.value = 'ready';
  } catch {
    if (!request.signal.aborted) {
      status.value = 'failed';
      setHead(route, null, true);
    }
  }
}
onMounted(load);
onBeforeUnmount(() => request.abort());
</script>
<template>
  <RouterLink to="/" class="back"><PhArrowLeft/> All illustrations</RouterLink>
  <p v-if="status === 'loading'" role="status">Loading illustration…</p>
  <NotFoundView v-else-if="status === 'missing'"/>
  <div v-else-if="status === 'failed'" class="empty" role="alert">
    <p>Couldn’t load this illustration.</p><button class="outline" @click="load">Try again</button>
  </div>
  <template v-else>
    <ArtworkDialog standalone :item="item" @tag="router.push({path:'/',query:{q:$event}})"/>
    <RouterLink v-if="pack" class="pack-link" :style="{background:pack.paper}" :to="packPath(pack)">
      <span>Part of the <strong>{{ pack.title }}</strong> pack</span><strong>View pack →</strong>
    </RouterLink>
    <section v-if="related.length" class="related">
      <h2>More in {{ item.category }}</h2>
      <div class="gallery">
        <RouterLink v-for="other in related" :key="other._id" :to="artPath(other)" class="open-art">
          <span class="canvas"><img :src="imageSource(other.svg)" :alt="other.description || ''"></span>
          <span class="caption">{{ other.title }}</span>
        </RouterLink>
      </div>
    </section>
  </template>
</template>
<style scoped>
.back { display:inline-flex; gap:8px; align-items:center; margin:32px 0; color:var(--muted); }
.back:hover { color:var(--ink); }
.pack-link { margin-top:28px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; border-radius:14px; padding:20px 24px; }
.pack-link:hover strong:last-child { text-decoration:underline; }
.related { margin-top:50px; }
.related h2 { margin-bottom:24px; }
</style>
