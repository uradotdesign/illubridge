<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue';
import { PhX, PhBookmarkSimple, PhCopy, PhDownloadSimple, PhLink, PhArrowLeft, PhArrowRight } from '@phosphor-icons/vue';
import { imageSource, saved, toggleSaved, accent, notice, notify } from '../library';
import { download, markup } from '../download';
import ColorPicker from './ColorPicker.vue';

const props = defineProps({ item: { type: Object, required: true }, index: Number, count: Number });
defineEmits(['close', 'tag', 'step']);
const modal = ref(null);
const format = ref('svg');
const width = ref(1440);
async function copy(link) {
  try {
    const url = new URL('/', location.origin);
    url.searchParams.set('art', props.item._id);
    url.searchParams.set('color', accent.value);
    await navigator.clipboard.writeText(link ? url.href : markup(props.item));
    notify(link ? 'Link copied' : 'SVG copied');
  } catch { notify('Clipboard unavailable. Try downloading instead.'); }
}
onMounted(() => modal.value.showModal());
onBeforeUnmount(() => modal.value.close());
</script>
<template>
  <dialog ref="modal" aria-labelledby="art-title" @cancel.prevent="$emit('close')" @click.self="$emit('close')">
    <div class="details">
      <button class="icon close" aria-label="Close preview" @click="$emit('close')"><PhX :size="21"/></button>
      <div class="stage">
        <img :src="imageSource(item.svg)" :alt="item.description || item.title">
        <div v-if="count > 1 && index >= 0" class="preview-nav">
          <button class="icon" aria-label="Previous illustration" :disabled="index === 0" @click="$emit('step', -1)"><PhArrowLeft/></button>
          <span>{{ index + 1 }} / {{ count }}</span>
          <button class="icon" aria-label="Next illustration" :disabled="index === count - 1" @click="$emit('step', 1)"><PhArrowRight/></button>
        </div>
      </div>
      <div class="settings">
        <small>{{ item.category || 'Illustration' }}</small>
        <h2 id="art-title">{{ item.title }}</h2>
        <p>{{ item.description }}</p>
        <div class="tags"><button v-for="tag in item.tags" :key="tag" @click="$emit('tag', tag)">#{{ tag }}</button></div>
        <template v-if="item.exportable">
          <strong v-if="item.svg.toLowerCase().includes('#ff6037')">Accent color</strong>
          <ColorPicker v-if="item.svg.toLowerCase().includes('#ff6037')"/>
          <div class="formats">
            <button v-for="type in ['svg','png']" :key="type" :aria-pressed="format === type" @click="format = type">{{ type.toUpperCase() }}</button>
            <select v-if="format === 'png'" v-model="width" aria-label="PNG width">
              <option v-for="size in [720,1440,2880]" :key="size" :value="size">{{ size }} px</option>
            </select>
          </div>
          <button class="primary" @click="download(item, format, width)"><PhDownloadSimple :size="19"/>Download {{ format.toUpperCase() }}</button>
        </template>
        <p v-else>Preview only. Contact the library editor for a static version.</p>
        <div class="actions">
          <button v-if="item.exportable" @click="copy(false)"><PhCopy/> Copy SVG</button>
          <button @click="copy(true)"><PhLink/> Copy link</button>
          <button :aria-pressed="saved.includes(item._id)" @click="toggleSaved(item._id)"><PhBookmarkSimple :weight="saved.includes(item._id)?'fill':'regular'"/> {{ saved.includes(item._id) ? 'Saved' : 'Save' }}</button>
        </div>
        <small>{{ [item.credit, item.license || 'License unspecified'].filter(Boolean).join(' · ') }}</small>
        <span role="status">{{ notice }}</span>
      </div>
    </div>
  </dialog>
</template>
