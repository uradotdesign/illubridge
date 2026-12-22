<script setup>
import { PhArrowRight } from '@phosphor-icons/vue';
import { ref, onMounted } from 'vue';
import { catalog, imageSource } from '../library';
import { artPath } from '../metadata';
import ColorPicker from '../components/ColorPicker.vue';

const example = ref(null);
onMounted(async () => {
  try {
    const { items } = await catalog();
    example.value = items.find(item => item.exportable && item.svg.includes('#ff6037'));
  } catch { /* The written guide works without the interactive example. */ }
});
</script>
<template>
  <section class="intro"><div><h1>Illustration guide<span>.</span></h1>
    <p>From a first search to a finished slide, website or handout.</p></div>
  </section>
  <div class="guide">
    <div class="prose">
      <h2>Find a starting point</h2>
      <p>Try a task like <RouterLink to="/?q=login">login</RouterLink> or a detail like <RouterLink to="/?q=phone">phone</RouterLink>. Use a topic to narrow the results. On a keyboard, press <kbd>/</kbd> to search, the arrow keys to browse previews and Esc to close.</p>
      <h2>Match your colors</h2>
      <p>Choose a swatch or enter a six-digit hex color in the preview. The accent applies across the library. Copy link shares the selected color with the illustration.</p>
      <h2>Choose a format</h2>
      <p><strong>SVG</strong> keeps paths editable and scales cleanly. Choose Copy SVG to paste the markup into your design tool or download the vector file.</p>
      <p><strong>PNG</strong> works in slide decks and documents. For a 600-pixel space on a high-density display, export at 1200 pixels wide. Choose a solid background if transparency would hide the outlines.</p>
      <h2>Collect and credit</h2>
      <p>Bookmark illustrations, then open <RouterLink to="/saved">Saved</RouterLink> to download the set with a credits file. Check the license for each item before sharing it. Bookmarks live in this browser.</p>
      <h2>Build and share a pack</h2>
      <p>Start with a <RouterLink to="/packs">themed pack</RouterLink> or <RouterLink to="/packs/new">build your own</RouterLink>. Choose from your bookmarks or search the full library with Add artwork. You can switch topics and pages without losing your picks.</p>
      <p>Use the checkboxes to choose what to include. Select Arrange to drag the illustrations into order. On a keyboard, focus a row and press the up or down arrow. Choose Apply order when you’re done.</p>
      <p>Choose Save pack to keep your selection and color in <RouterLink to="/packs?view=mine">My packs</RouterLink>. Reopen it to change its name, add bookmarks or refine the selection. Choose Update pack to keep your changes.</p>
      <p>Download ZIP exports editable SVGs. Use the arrow beside it to choose PNG, set a width and preview the background for the whole pack.</p>
      <p>Copy link includes the selected artwork IDs and accent color. Anyone with the link can see that selection. The link loads current artwork, so edits and removals affect what recipients see. Download a ZIP to keep a copy of the files as they are today.</p>
      <h2>Print a handout</h2>
      <p>Choose Print sheet for a preview with up to six illustrations per page. Edit the heading without renaming your pack. Choose Print or save PDF to open your browser’s print dialog. Each illustration keeps its credit and license information.</p>
      <h2>Prepare a new SVG</h2>
      <p>Editors can <RouterLink to="/manage">upload artwork</RouterLink> with a write token. Outline text, remove scripts and external images, and apply fills and strokes directly to paths. Use <code>#ff6037</code> in the source for editable color.</p>
    </div>
    <aside v-if="example">
      <div class="canvas"><img :src="imageSource(example.svg)" :alt="example.description"></div>
      <h2>Try an accent color</h2>
      <ColorPicker/>
      <RouterLink class="primary" :to="artPath(example)">Open illustration <PhArrowRight/></RouterLink>
    </aside>
  </div>
</template>
<style scoped>
.guide { display:grid; grid-template-columns:1.3fr 1fr; gap:8vw; align-items:start; }
.prose a { text-decoration:underline; text-underline-offset:4px; color:var(--ink); }
.prose h2:first-child { margin-top:0; }
aside { position:sticky; top:20px; padding:0 28px 32px; border-radius:20px; background:var(--paper); }
aside .canvas { max-height:330px; margin:auto; }
aside h2 { font-size:22px; }
aside .palette { margin:20px 0 28px; }
@media(max-width:800px) { .guide { grid-template-columns:1fr; } aside { grid-row:1; position:static; padding-inline:20px; } }
</style>
