<script setup>
import { computed, onMounted, ref } from 'vue';
import { personal } from '../selection';
import { accent } from '../library';

const props = defineProps({ ids: { type: Array, required: true }, current: Object });
const emit = defineEmits(['close', 'saved']);
const dialog = ref(null);
const name = ref(props.current?.name || '');
const error = computed(() => {
  if (!props.current && personal.value.length >= 50) return 'Remove a pack before saving another. This browser can keep up to 50.';
  if (personal.value.some(pack => pack.id !== props.current?.id && pack.name.toLowerCase() === name.value.trim().toLowerCase())) {
    return 'You already have a pack with this name.';
  }
  return '';
});

function save() {
  if (!name.value.trim() || error.value || !props.ids.length) return;
  const id = props.current?.id || crypto.randomUUID();
  const pack = { id, name: name.value.trim(), ids: [...props.ids], color: accent.value };
  personal.value = [pack, ...personal.value.filter(other => other.id !== id)];
  dialog.value.close();
  emit('saved', id);
}
onMounted(() => dialog.value.showModal());
</script>
<template>
  <dialog ref="dialog" aria-labelledby="save-heading" @cancel="$emit('close')" @click.self="$emit('close')">
    <form @submit.prevent="save">
      <h2 id="save-heading">{{ current ? 'Update pack' : 'Save pack' }}</h2>
      <p>Keep {{ ids.length }} {{ ids.length === 1 ? 'illustration' : 'illustrations' }} and the current accent in My packs on this browser.</p>
      <label>Pack name
        <input v-model="name" maxlength="64" autofocus required placeholder="Workshop slides" autocomplete="off">
      </label>
      <small v-if="error" role="alert">{{ error }}</small>
      <div>
        <button type="button" class="outline" @click="$emit('close')">Cancel</button>
        <button class="primary" :disabled="!!error || !name.trim()">{{ current ? 'Update pack' : 'Save pack' }}</button>
      </div>
    </form>
  </dialog>
</template>
<style scoped>
dialog { width:min(92vw,430px); }
form { padding:28px; display:grid; gap:16px; }
label { font-weight:600; font-size:14px; min-width:0; }
input { display:block; margin-top:6px; font-size:16px; font-weight:440; width:100%; padding:12px; border:1px solid var(--line); border-radius:10px; }
small { color:#ab3214; }
form div { display:flex; justify-content:flex-end; gap:10px; }
</style>
