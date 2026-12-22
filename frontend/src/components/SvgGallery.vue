<script setup>
import { onMounted, onUnmounted, ref } from 'vue';

const illustrations = ref([]);
const cursor = ref('');
const loading = ref(true);
const failed = ref(false);
const controller = new AbortController();

function imageSource(svg) {
  // Older inline illustrations can omit the standalone SVG namespace.
  const xml = svg.replace(/^\s*<svg\b(?![^>]*\sxmlns\s*=)/, '<svg xmlns="http://www.w3.org/2000/svg"');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
}

async function loadPage() {
  loading.value = true;
  failed.value = false;
  try {
    const path = cursor.value ? '/svgs?after=' + encodeURIComponent(cursor.value) : '/svgs';
    const response = await fetch(path, { signal: controller.signal });
    if (!response.ok) throw new Error('Gallery request failed');
    const records = await response.json();
    // Earlier schema versions allowed records without markup.
    const page = records
      .filter(item => typeof item?.svg === 'string' && item.svg.trim())
      .map(({ _id, svg }) => ({ id: _id, src: imageSource(svg) }));
    illustrations.value.push(...page);
    cursor.value = response.headers.get('X-Next-Cursor');
  } catch {
    failed.value = !controller.signal.aborted;
  } finally {
    loading.value = false;
  }
}

onMounted(loadPage);
onUnmounted(() => controller.abort());
</script>

<template>
  <main>
    <div class="illustrations">
      <img
        v-for="(item, index) in illustrations"
        :key="item.id"
        :src="item.src"
        :alt="`Illustration ${index + 1}`"
        loading="lazy"
      >
    </div>
    <p v-if="loading" role="status">Loading illustrations…</p>
    <p v-else-if="failed" role="alert">
      Couldn’t load illustrations.
      <button type="button" @click="loadPage">Try again</button>
    </p>
    <button v-else-if="cursor" type="button" @click="loadPage">Load more</button>
    <p v-else-if="!illustrations.length">No illustrations yet.</p>
  </main>
</template>

<style scoped>
.illustrations {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  align-items: center;
  max-width: 1200px;
  gap: 25px;
  margin: 0 auto 24px;
}

img {
  width: 100%;
  max-width: 360px;
  justify-self: center;
}
</style>
