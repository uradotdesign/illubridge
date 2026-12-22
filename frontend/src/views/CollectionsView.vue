<script setup>
import { onMounted, ref } from 'vue';
import { PhArrowUpRight } from '@phosphor-icons/vue';
import { imageSource } from '../library';

const groups = ref([]);
const failed = ref(false);
const loading = ref(true);
async function load() {
  failed.value = false;
  loading.value = true;
  try {
    const response = await fetch('/svgs/topics');
    if (!response.ok) throw new Error();
    groups.value = await response.json();
  } catch { failed.value = true; }
  finally { loading.value = false; }
}
onMounted(load);
</script>
<template>
  <section class="intro">
    <div><h1>Collections<span>.</span></h1><p>Browse illustrations grouped by security topic.</p></div>
    <RouterLink to="/packs" class="outline">Browse themed packs <PhArrowUpRight/></RouterLink>
  </section>
  <p v-if="loading" role="status">Loading collections…</p>
  <button v-else-if="failed" class="outline" @click="load">Retry collections</button>
  <p v-else-if="!groups.length">Add a topic to an illustration to create a collection.</p>
  <div v-else class="collections">
    <RouterLink v-for="group in groups" :key="group._id" :to="{path:'/',query:{topic:group._id}}">
      <div class="canvas"><img :src="imageSource(group.cover)" alt=""></div>
      <div><h2>{{ group._id }}</h2><p>{{ group.total }} {{ group.total === 1 ? 'illustration' : 'illustrations' }}</p></div>
      <PhArrowUpRight :size="22"/>
    </RouterLink>
  </div>
</template>
