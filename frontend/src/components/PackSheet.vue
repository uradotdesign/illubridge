<script setup>
import { computed, onMounted, ref } from 'vue';
import { PhArrowLeft, PhPrinter } from '@phosphor-icons/vue';
import { imageSource } from '../library';

const props = defineProps({
  items: { type: Array, required: true }, title: { type: String, required: true },
});
defineEmits(['close']);
const name = ref(props.title);
const root = ref(null);
const error = ref(false);
const preparing = ref(false);
const pages = computed(() => Array.from({ length: Math.ceil(props.items.length / 6) },
  (_, i) => props.items.slice(i * 6, i * 6 + 6)));
onMounted(() => {
  root.value.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});
async function print() {
  preparing.value = true;
  error.value = false;
  try {
    await document.fonts.ready;
    await Promise.all([...root.value.querySelectorAll('img')].map(img => img.decode()));
    if (root.value) window.print();
  } catch { error.value = true; }
  finally { preparing.value = false; }
}
</script>
<template>
  <section ref="root" class="sheets" tabindex="-1" aria-label="Print preview" @keydown.esc="$emit('close')">
    <div class="controls">
      <button class="back" @click="$emit('close')"><PhArrowLeft/>Back to pack</button>
      <label>Sheet title<input v-model="name" maxlength="64" placeholder="Optional title"></label>
      <button class="primary" :disabled="preparing" @click="print"><PhPrinter :size="20"/>{{ preparing ? 'Preparing…' : 'Print or save PDF' }}</button>
    </div>
    <p v-if="error" role="alert">Couldn’t load all images. Please try again.</p>
    <p class="hint">Use your browser’s print dialog to choose a printer or save a PDF. Only downloadable artwork is included.</p>
    <div v-for="(page, i) in pages" :key="i" class="sheet">
      <div class="heading">
        <h2>{{ name.trim() || 'Illubridge' }}</h2>
        <span>{{ i + 1 }} / {{ pages.length }}</span>
      </div>
      <div class="cells">
        <figure v-for="item in page" :key="item._id">
          <img :src="imageSource(item.svg)" :alt="item.description || ''">
          <figcaption>
            <strong>{{ item.title }}</strong>
            <small>{{ [item.credit, item.license || 'License unspecified'].filter(Boolean).join(' · ') }}</small>
          </figcaption>
        </figure>
      </div>
      <div class="signature">Illubridge</div>
    </div>
  </section>
</template>
<style scoped>
.sheets { outline:0; }
.controls, .back, .heading, label { display:flex; align-items:center; gap:12px; }
.controls { margin:28px 0 16px; justify-content:space-between; flex-wrap:wrap; }
label { font-size:14px; font-weight:600; }
input { border:1px solid var(--line); border-radius:10px; padding:11px; font-weight:450; font-size:16px; width:min(300px,55vw); }
.hint { font-size:14px; }
.sheet { width:min(100%,780px); padding:4%; border:1px solid var(--line); margin:36px auto; box-shadow:0 6px 24px #1f1f1a0a; }
.heading { justify-content:space-between; padding-bottom:14px; border-bottom:2px solid var(--ink); }
.heading span { flex-shrink:0; }
.cells { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:24px; margin:20px 0; }
figure { text-align:center; margin:0; overflow-wrap:anywhere; }
figure img { width:100%; height:clamp(95px,22vw,200px); object-fit:contain; }
small { display:block; }
.signature { border-top:1px solid var(--line); padding-top:14px; font-size:14px; font-weight:700; }
@media screen and (max-width:600px) {
  .sheet { font-size:12px; }
  .heading h2 { font-size:20px; }
  .cells { gap:16px; }
}
@media print {
  @page { margin:12mm; size:portrait; }
  :global(body:has(.sheets) #app > :not(main)) { display:none; }
  :global(body:has(.sheets) main) { width:auto; min-height:0; }
  .controls, .hint, [role=alert] { display:none; }
  .sheet { width:auto; padding:0; border:none; margin:0; box-shadow:none; break-after:page; }
  .sheet:last-child { break-after:auto; }
  .heading h2 { font-size:15pt; }
  .heading { padding-bottom:3mm; font-size:10pt; }
  .cells { gap:5mm 6mm; margin:5mm 0; }
  figure { break-inside:avoid; font-size:10pt; line-height:1.2; }
  figure img { height:43mm; }
  small { font-size:8pt; }
  .signature { padding-top:3mm; font-size:10pt; }
}
</style>
