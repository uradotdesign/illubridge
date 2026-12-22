<script setup>
import { ref, computed } from 'vue';
import { validWidth } from '../download';

const format = defineModel('format', { required: true });
const pixels = defineModel('pixels', { required: true });
const background = defineModel('background', { required: true });
const sizes = [720, 1440, 2880];
const custom = ref(sizes.includes(pixels.value) ? 1200 : pixels.value);
const width = ref(sizes.includes(pixels.value) ? pixels.value : 'custom');
const invalid = computed(() => format.value === 'png' && !validWidth(pixels.value));
function selectWidth() {
  pixels.value = width.value === 'custom' ? custom.value : width.value;
}
</script>
<template>
  <div class="formats">
    <button v-for="type in ['svg','png']" :key="type" :aria-pressed="format === type" @click="format = type">{{ type.toUpperCase() }}</button>
    <select v-if="format === 'png'" v-model="width" @change="selectWidth" aria-label="PNG width">
      <option v-for="size in sizes" :key="size" :value="size">{{ size }} px</option>
      <option value="custom">Custom</option>
    </select>
  </div>
  <div v-if="format === 'png'" class="png-options">
    <label v-if="width === 'custom'">Width in pixels
      <input v-model.number="custom" @input="selectWidth" type="number" min="32" max="4096" :aria-invalid="invalid">
    </label>
    <label>Background
      <select v-model="background">
        <option value="">Transparent</option>
        <option value="#ffffff">White</option>
        <option value="#f9f1dc">Ivory</option>
        <option value="#e2eaf9">Ice blue</option>
      </select>
    </label>
  </div>
  <small v-if="invalid" role="alert">Enter a whole number from 32 to 4096.</small>
</template>
<style scoped>
.png-options { display:flex; gap:10px; }
.png-options label { flex:1; min-width:0; font-size:13px; color:var(--muted); }
.png-options input, .png-options select { display:block; width:100%; padding:9px; background:white; font-size:15px; color:var(--ink); border:1px solid var(--line); border-radius:8px; margin-top:4px; }
.png-options input[aria-invalid=true] { border-color:#bb4027; }
</style>
