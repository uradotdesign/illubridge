<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { PhArrowLeft, PhBookmarkSimple, PhLink, PhCheck, PhStack } from '@phosphor-icons/vue';
import { accent, imageSource, saved, catalog, notify } from '../library';
import { loadSelection, shareUrl, parseSelection, personal } from '../selection';
import SavePackDialog from '../components/SavePackDialog.vue';
import PackExport from '../components/PackExport.vue';
import ColorPicker from '../components/ColorPicker.vue';
import ArtworkDialog from '../components/ArtworkDialog.vue';

const props = defineProps({ pack: Object });
const route = useRoute();
const router = useRouter();
const creating = route.name === 'Create pack';
const mine = route.name === 'Personal pack';
const current = computed(() => mine ? personal.value.find(pack => pack.id === route.hash.slice(1)) : undefined);
const title = computed(() => props.pack?.title || current.value?.name || (mine ? 'My pack' : creating ? 'Create a pack' : 'Shared pack'));
const naming = ref(false);
const description = props.pack?.description || (creating
  ? 'Choose from your saved illustrations. Only the items you select and their accent color go into the link.'
  : 'Keep the illustrations you like, or choose another color and share your own selection.');
const items = ref([]);
const status = ref('loading');
const missing = ref(0);
const selected = ref([]);
const preview = ref(-1);
const fallbackUrl = ref('');
const reload = ref(0);
const all = computed(() => items.value.map(item => item._id));
const complete = computed(() => selected.value.length === items.value.length);
const chosen = computed(() => all.value.filter(id => selected.value.includes(id)));
const additions = computed(() => chosen.value.filter(id => !saved.value.includes(id)));
const extraIds = computed(() => saved.value.filter(id => !all.value.includes(id)));
const adding = ref(false);

async function addBookmarks() {
  adding.value = true;
  try {
    const available = await loadSelection(extraIds.value);
    const room = 100 - items.value.length;
    items.value = [...items.value, ...available.slice(0, room)];
    if (!available.length) notify('Those bookmarks are unavailable.');
    else if (available.length > room) notify('A pack holds up to 100 illustrations.');
  } catch { notify('Could not load bookmarks. Try again.'); }
  finally { adding.value = false; }
}

watch([() => route.hash, reload, current], async ([hash], _, cleanup) => {
  const controller = new AbortController();
  cleanup(() => controller.abort());
  status.value = 'loading';
  preview.value = -1;
  naming.value = false;
  try {
    let records;
    let expected;
    if (props.pack) {
      const keys = props.pack.keys;
      const result = await catalog({ keys: keys.join(',') }, controller.signal);
      records = keys.map(key => result.items.find(item => item.key === key)).filter(Boolean);
      expected = keys.length;
    } else {
      const shared = mine ? current.value : creating ? null : parseSelection(hash);
      if (!creating && !shared) {
        status.value = 'invalid';
        return;
      }
      const ids = shared?.ids || [...saved.value];
      expected = ids.length;
      records = await loadSelection(ids, controller.signal);
      if (shared && records.length && !controller.signal.aborted) accent.value = shared.color;
    }
    if (controller.signal.aborted) return;
    items.value = records;
    missing.value = expected - records.length;
    selected.value = creating ? [] : all.value;
    status.value = 'ready';
  } catch {
    if (!controller.signal.aborted) status.value = 'failed';
  }
}, { immediate: true });

watch([chosen, accent], () => { fallbackUrl.value = ''; });

function saveSelection() {
  if (saved.value.length + additions.value.length > 100) {
    notify('This would exceed 100 bookmarks. Select fewer illustrations.');
    return;
  }
  saved.value = [...saved.value, ...additions.value];
  notify('Selection saved on this device');
}

async function share() {
  const url = shareUrl(chosen.value, accent.value);
  try {
    await navigator.clipboard.writeText(url);
    notify('Pack link copied');
  } catch { fallbackUrl.value = url; }
}

function openPack(id) {
  naming.value = false;
  if (!mine) router.push('/packs/mine#' + id);
}
</script>

<template>
  <RouterLink class="back" :to="mine ? '/packs?view=mine' : '/packs'"><PhArrowLeft/> {{ mine ? 'My packs' : 'All packs' }}</RouterLink>
  <section class="intro">
    <div>
      <h1>{{ title }}<span>.</span></h1>
      <p>{{ mine ? 'Stored in this browser. Copy link shares your selection and accent color without the pack name.' : description }}</p>
    </div>
    <div v-if="items.length" class="colors"><span>Accent color</span><ColorPicker precise/></div>
  </section>
  <p v-if="status === 'loading'" role="status">Loading illustrations…</p>
  <div v-else-if="status === 'failed'" class="empty" role="alert">
    <h2>Couldn’t load this pack.</h2><button class="outline" @click="reload++">Try again</button>
  </div>
  <div v-else-if="status === 'invalid'" class="empty">
    <template v-if="mine"><h2>Pack unavailable</h2><p>This pack isn’t saved in this browser. Use Copy link inside a pack to share it.</p></template>
    <template v-else><h2>Incomplete pack link</h2><p>Ask the sender to copy the full link, including the part after the # sign.</p></template>
    <RouterLink class="outline" to="/packs">Browse packs</RouterLink>
  </div>
  <div v-else-if="!items.length" class="empty">
    <PhBookmarkSimple :size="36"/>
    <h2>{{ creating ? 'Start with a bookmark' : 'No illustrations available' }}</h2>
    <p>{{ creating ? 'Save illustrations in the library, then come back here to pick a set.' : 'The artwork in this pack is unavailable.' }}</p>
    <RouterLink class="primary" to="/">Browse illustrations</RouterLink>
  </div>
  <template v-else>
    <div class="tools">
      <div class="count">
        <span role="status">{{ selected.length }} of {{ items.length }} selected</span>
        <button @click="selected = complete ? [] : all">{{ complete ? 'Clear selection' : 'Select all' }}</button>
      </div>
      <button v-if="!creating" class="outline bookmarks" :disabled="!additions.length" @click="saveSelection">
        <PhBookmarkSimple :weight="!additions.length && selected.length ? 'fill' : 'regular'"/>
        {{ !additions.length && selected.length ? 'Bookmarked' : 'Bookmark' }}
      </button>
      <button class="outline" :disabled="!selected.length" @click="naming = true"><PhStack/>{{ mine ? 'Update pack' : 'Save pack' }}</button>
      <button class="outline" :disabled="!selected.length" @click="share"><PhLink/>Copy link</button>
      <PackExport :ids="chosen" :items="items" :slug="pack?.slug"/>
    </div>
    <SavePackDialog v-if="naming" :ids="chosen" :current="current" @close="naming = false" @saved="openPack"/>
    <label v-if="fallbackUrl" class="manual">Copy this pack link
      <input type="text" readonly :value="fallbackUrl" @focus="$event.target.select()">
    </label>
    <p v-if="missing" class="unavailable">{{ missing }} {{ missing === 1 ? 'illustration is' : 'illustrations are' }} no longer available.</p>
    <div v-if="mine && extraIds.length && items.length < 100" class="extend">
      <p>Choose more illustrations from your bookmarks, then update this pack.</p>
      <button class="outline" :disabled="adding" @click="addBookmarks">{{ adding ? 'Loading…' : 'Show bookmarks' }}</button>
    </div>
    <div class="gallery">
      <article v-for="(item,i) in items" :key="item._id">
        <button class="open-art" :aria-label="'Preview ' + item.title" @click="preview = i">
          <span class="canvas"><img :src="imageSource(item.svg)" :alt="item.description" loading="lazy"></span>
          <span class="caption">{{ item.title }}</span>
        </button>
        <label class="pick">
          <input type="checkbox" :aria-label="'Include ' + item.title" :value="item._id" v-model="selected">
          <PhCheck weight="bold"/>
        </label>
        <small v-if="!item.exportable">Preview only</small>
      </article>
    </div>
    <p class="note">ZIP files include your selected format and credits. Preview-only artwork is excluded. <RouterLink to="/about">Usage and credits</RouterLink></p>
    <ArtworkDialog v-if="items[preview]" :item="items[preview]" :index="preview" :count="items.length"
      @step="preview += $event" @close="preview = -1" @tag="router.push({path:'/',query:{q:$event}})"/>
  </template>
</template>

<style scoped>
.back, .count, .tools { display:flex; align-items:center; gap:10px; }
.back { width:fit-content; margin-top:32px; color:var(--muted); }
.intro { padding-top:24px; }
.intro > div:first-child { min-width:0; overflow-wrap:anywhere; }
.intro p { max-width:58ch; }
.colors { align-items:flex-start; flex-direction:column; gap:8px; flex-shrink:0; }
.palette { flex-wrap:wrap; }
.tools { border-block:1px solid var(--line); padding:16px 0; margin-bottom:26px; flex-wrap:wrap; background:white; }
.tools button:disabled { cursor:default; }
.tools svg { font-size:19px; }
.count { margin-right:auto; font-weight:620; font-size:15px; gap:18px; }
.count button, .note a { text-decoration:underline; text-underline-offset:4px; color:var(--muted); font-weight:500; }
.pick { position:absolute; top:3px; right:3px; width:44px; height:44px; display:grid; place-items:center; cursor:pointer; }
.pick input { appearance:none; margin:0; width:25px; height:25px; background:white; border:1px solid #888; border-radius:7px; cursor:pointer; }
.pick input:checked { background:var(--ink); border-color:var(--ink); }
.pick svg { display:none; color:white; position:absolute; pointer-events:none; }
.pick input:checked + svg { display:block; }
.caption { padding-right:0; }
.manual, .unavailable { display:block; margin-bottom:20px; }
.extend { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; font-size:15px; margin-bottom:24px; }
.manual input { display:block; width:100%; margin-top:8px; padding:12px; border:1px solid var(--line); border-radius:10px; }
.note { margin-top:36px; font-size:14px; }
@media(min-width:901px) {
  .gallery { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .canvas { aspect-ratio:1.5; }
  .canvas img { width:78%; }
  .tools { position:sticky; top:0; z-index:1; }
  article { scroll-margin-top:95px; }
}
@media(max-width:1040px) {
  .count { width:100%; justify-content:space-between; }
  .tools > button { flex:auto; padding:10px 9px; font-size:14px; gap:6px; }
  .pick { top:0; right:0; }
  .canvas img { width:88%; }
}
@media(max-width:350px) { .palette { gap:7px; } .palette :deep(.hex) { width:80px; padding-inline:6px; } }
@media(forced-colors:active) { .pick input { appearance:auto; } .pick input:checked + svg { display:none; } }
</style>
