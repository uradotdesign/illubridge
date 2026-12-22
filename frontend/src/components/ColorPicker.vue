<script setup>
import { PhCheck, PhPlus } from '@phosphor-icons/vue';
import { accent, colors } from '../library';
const labels = ['Orange', 'Blue', 'Green', 'Purple', 'Yellow'];
</script>
<template>
  <div class="palette" role="group" aria-label="Illustration accent color">
    <button v-for="(color, i) in colors" :key="color" class="swatch" :title="labels[i]"
      :aria-label="labels[i]" :aria-pressed="accent === color" :style="{background:color}" @click="accent = color">
      <PhCheck v-if="accent === color" weight="bold" :size="16"/>
    </button>
    <label class="swatch custom" title="Custom color" :class="{picked: !colors.includes(accent)}"
      :style="!colors.includes(accent) ? {background: accent} : {}">
      <PhPlus v-if="colors.includes(accent)" :size="15" weight="bold"/>
      <input v-model="accent" aria-label="Custom color" type="color">
    </label>
  </div>
</template>
