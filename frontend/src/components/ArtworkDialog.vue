<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue';
import { PhX, PhBookmarkSimple, PhCopy, PhDownloadSimple, PhLink, PhArrowLeft, PhArrowRight, PhArrowUpRight } from '@phosphor-icons/vue';
import { imageSource, saved, toggleSaved, accent, notice, notify } from '../library';
import ExportFields from './ExportFields.vue';
import { download, markup, validWidth } from '../download';
import { artPath } from '../metadata';
import ColorPicker from './ColorPicker.vue';

const props = defineProps({ item: { type: Object, required: true }, index: Number, count: Number, standalone: Boolean });
const emit = defineEmits(['close', 'tag', 'step']);
function navigate(event) {
  if (props.standalone || props.index < 0 || event.altKey || event.ctrlKey || event.metaKey ||
    event.target.matches('input, select')) return;
  if (event.key === 'ArrowLeft' && props.index > 0) emit('step', -1);
  if (event.key === 'ArrowRight' && props.index < props.count - 1) emit('step', 1);
}
const modal = ref(null);
const format = ref('svg');
const pixels = ref(1440);
const background = ref('');
const invalid = computed(() => format.value === 'png' && !validWidth(pixels.value));
const adjustable = computed(() => props.item.svg.toLowerCase().includes('#ff6037'));
async function copy(link) {
  try {
    const url = new URL(artPath(props.item), location.origin);
    url.searchParams.set('color', accent.value);
    await navigator.clipboard.writeText(link ? url.href : markup(props.item));
    notify(link ? 'Link copied' : 'SVG copied');
  } catch { notify('Clipboard unavailable. Try downloading instead.'); }
}
onMounted(() => modal.value.showModal?.());
onBeforeUnmount(() => modal.value.close?.());
</script>
<template>
  <component :is="standalone ? 'section' : 'dialog'" ref="modal" :class="{standalone}" aria-labelledby="art-title" @keydown="navigate" @cancel.prevent="$emit('close')" @click.self="$emit('close')">
    <div class="details">
      <button v-if="!standalone" class="icon close" aria-label="Close preview" @click="$emit('close')"><PhX :size="21"/></button>
      <div class="stage" :style="{backgroundColor: format === 'png' && background || undefined}">
        <img :src="imageSource(item.svg)" :alt="item.description || item.title">
        <div v-if="count > 1 && index >= 0" class="preview-nav">
          <button class="icon" aria-label="Previous illustration" :disabled="index === 0" @click="$emit('step', -1)"><PhArrowLeft/></button>
          <span>{{ index + 1 }} / {{ count }}</span>
          <button class="icon" aria-label="Next illustration" :disabled="index === count - 1" @click="$emit('step', 1)"><PhArrowRight/></button>
        </div>
      </div>
      <div class="settings">
        <div class="art-topic">
          <RouterLink :to="{path:'/', query:{topic:item.category}}">{{ item.category || 'Illustration' }}</RouterLink>
          <RouterLink v-if="!standalone" :to="artPath(item)">Full page <PhArrowUpRight/></RouterLink>
        </div>
        <component :is="standalone ? 'h1' : 'h2'" id="art-title">{{ item.title }}</component>
        <p>{{ item.description }}</p>
        <div class="tags"><button v-for="tag in item.tags" :key="tag" @click="$emit('tag', tag)">#{{ tag }}</button></div>
        <template v-if="item.exportable">
          <strong v-if="adjustable">Accent color</strong>
          <ColorPicker v-if="adjustable" precise/>
          <ExportFields v-model:format="format" v-model:pixels="pixels" v-model:background="background"/>
          <button class="primary" :disabled="invalid" @click="download(item, format, pixels, background)"><PhDownloadSimple :size="19"/>Download {{ format.toUpperCase() }}</button>
        </template>
        <p v-else>Preview only. Contact the library editor for a static version.</p>
        <div class="actions">
          <button v-if="item.exportable" @click="copy(false)"><PhCopy/> Copy SVG</button>
          <button @click="copy(true)"><PhLink/> Copy link</button>
          <button :aria-pressed="saved.includes(item._id)" @click="toggleSaved(item._id)"><PhBookmarkSimple :weight="saved.includes(item._id)?'fill':'regular'"/> {{ saved.includes(item._id) ? 'Saved' : 'Save' }}</button>
        </div>
        <small>{{ [item.credit, item.license || 'License unspecified'].filter(Boolean).join(' · ') }}</small>
        <span v-if="!standalone" role="status">{{ notice }}</span>
      </div>
    </div>
  </component>
</template>
<style scoped>
.art-topic { display:flex; justify-content:space-between; align-items:center; gap:10px; color:var(--muted); font-size:14px; padding-right:26px; }
.art-topic a { display:flex; align-items:center; gap:4px; }
.art-topic a:hover { color:var(--ink); }
.standalone .details { grid-template-columns:minmax(0,1.45fr) minmax(395px,1fr); gap:5%; }
.standalone .stage { border-radius:20px; align-self:start; min-height:470px; }
.standalone .settings { padding:16px 0; align-self:center; }
.standalone h1 { font-size:clamp(34px,3.3vw,52px); }
@media(max-width:850px) {
  .standalone .details { grid-template-columns:1fr; gap:18px; }
  .standalone .stage { min-height:0; padding:24px; }
  .standalone .stage img { max-height:40dvh; }
}
</style>
