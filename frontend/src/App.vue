<script setup>
import { PhBookmarkSimple, PhGithubLogo, PhList, PhX } from '@phosphor-icons/vue';
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { saved, notice } from './library';
const route = useRoute();
const open = ref(false);
watch(() => route.fullPath, () => { open.value = false; });
</script>
<template>
  <a class="skip" href="#main">Skip to content</a>
  <header @keydown.esc="open = false">
    <div class="wrap masthead">
      <RouterLink class="brand" to="/" @click="open = false"><img src="/mark.svg" alt="">Illubridge</RouterLink>
      <nav :class="{open}" id="navigation" @click="open = false">
        <RouterLink to="/">Illustrations</RouterLink>
        <RouterLink to="/collections">Collections</RouterLink>
        <RouterLink to="/packs" :class="{ 'router-link-active': route.path.startsWith('/packs/') }">Packs</RouterLink>
        <RouterLink to="/guide">Guide</RouterLink>
        <RouterLink to="/about">About</RouterLink>
      </nav>
      <div class="utilities">
        <RouterLink class="saved" to="/saved" @click="open = false">
          <PhBookmarkSimple :size="19" :weight="saved.length ? 'fill' : 'regular'"/>Saved <span>{{ saved.length }}</span>
        </RouterLink>
        <a class="github icon" href="https://github.com/uradotdesign/illubridge" target="_blank" rel="noopener" aria-label="GitHub repository"><PhGithubLogo weight="fill" :size="25"/></a>
        <button class="menu icon" aria-label="Toggle navigation" aria-controls="navigation" :aria-expanded="open" @click="open = !open">
          <component :is="open ? PhX : PhList" :size="24"/>
        </button>
      </div>
    </div>
  </header>
  <main class="wrap" id="main"><RouterView :key="route.path"/></main>
  <footer class="wrap"><span>Illubridge</span><RouterLink to="/guide">Guide</RouterLink><RouterLink to="/about">Usage &amp; credits</RouterLink><RouterLink to="/manage">Manage library</RouterLink></footer>
  <div role="status" :class="{ toast: notice }">{{ notice }}</div>
</template>
