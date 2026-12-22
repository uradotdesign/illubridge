<script setup>
import { computed, nextTick, ref, onBeforeUnmount } from 'vue';
import { PhDownloadSimple, PhCaretDown, PhX } from '@phosphor-icons/vue';
import { downloadSet, validWidth } from '../download';
import { imageSource, notify } from '../library';
import ExportFields from './ExportFields.vue';

const props = defineProps({ ids: { type: Array, required: true }, items: { type: Array, required: true }, slug: String });
const eligible = computed(() => props.items.filter(item => props.ids.includes(item._id) && item.exportable));
const format = ref('png');
const pixels = ref(1440);
const background = ref('');
const dialog = ref(null);
const open = ref(false);
const busy = ref(false);
const progress = ref(0);
const failure = ref('');
let controller;

async function show() {
  open.value = true;
  await nextTick();
  dialog.value?.showModal();
}

function close() {
  controller?.abort();
  dialog.value?.close();
  open.value = false;
  failure.value = '';
}
onBeforeUnmount(() => controller?.abort());

async function archive(type) {
  if (busy.value || !eligible.value.length) return;
  const request = new AbortController();
  controller = request;
  progress.value = 0;
  failure.value = '';
  busy.value = true;
  try {
    await downloadSet(props.ids, {
      items: props.items, name: 'illubridge-' + (props.slug || 'pack'), format: type,
      width: pixels.value, background: background.value, signal: request.signal,
      onProgress: count => { progress.value = count; },
    });
    if (!request.signal.aborted && open.value) close();
  } catch {
    if (request.signal.aborted) return;
    if (open.value) failure.value = 'Couldn’t prepare the ZIP. Try a smaller size or another format.';
    else notify('Could not prepare the ZIP. Try again.');
  } finally { busy.value = false; }
}
</script>
<template>
  <div class="split">
    <button class="primary" title="Download SVG files with credits" :disabled="busy || !eligible.length" @click="archive('svg')">
      <PhDownloadSimple/>Download ZIP
    </button>
    <button class="primary" aria-label="ZIP export options" title="Choose PNG or SVG" aria-haspopup="dialog"
      :disabled="busy || !eligible.length" @click="show"><PhCaretDown weight="bold"/></button>
  </div>
  <dialog v-if="open" ref="dialog" aria-labelledby="zip-title" @cancel.prevent="close" @click.self="close">
    <div class="panel">
      <button class="icon close" aria-label="Close export options" @click="close"><PhX/></button>
      <h2 id="zip-title">Export pack</h2>
      <div v-if="eligible.length" class="sample-row" :style="{backgroundColor:format === 'png' && background || undefined}">
        <img v-for="item in eligible.slice(0,3)" :key="item._id" :src="imageSource(item.svg)" alt="">
      </div>
      <p>{{ eligible.length }} {{ eligible.length === 1 ? 'illustration' : 'illustrations' }} and a credits file
        <span v-if="eligible.length < ids.length"> · {{ ids.length - eligible.length }} preview only</span>
      </p>
      <template v-if="busy">
        <progress :value="progress" :max="eligible.length" aria-label="Export progress"></progress>
        <span role="status">Preparing {{ progress }} of {{ eligible.length }}…</span>
        <button class="outline" @click="close">Cancel export</button>
      </template>
      <template v-else>
        <ExportFields v-model:format="format" v-model:pixels="pixels" v-model:background="background"/>
        <small v-if="failure" role="alert">{{ failure }}</small>
        <button class="primary" :disabled="!eligible.length || (format === 'png' && !validWidth(pixels))" @click="archive(format)">
          <PhDownloadSimple/>Download {{ format.toUpperCase() }} ZIP
        </button>
      </template>
    </div>
  </dialog>
</template>
<style scoped>
.split { display:flex; }
.split button:first-child { flex:1; border-radius:10px 0 0 10px; padding-right:14px; }
.split button:last-child { border-radius:0 10px 10px 0; padding-inline:12px; border-left:1px solid #ffffff45; }
.split button:disabled { cursor:default; }
.split button:focus-visible { z-index:1; }
dialog { width:min(94vw,448px); }
.panel { padding:28px; display:grid; gap:15px; position:relative; }
.panel h2 { margin-right:30px; }
.sample-row { display:flex; justify-content:center; background:var(--paper); padding:14px 0; border-radius:12px; }
.sample-row img { width:33%; aspect-ratio:1.15; object-fit:contain; }
.panel progress { accent-color:var(--orange); width:100%; }
.panel p { font-size:15px; }
.panel small { color:#ab3214; }
@media(max-width:1040px) { .split { flex:auto; } }
@media(max-width:540px) { .split { flex-basis:100%; } .panel { padding:20px; } }
</style>
