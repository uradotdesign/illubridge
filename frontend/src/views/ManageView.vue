<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { catalog, imageSource, notify, saved } from '../library';
const blank = () => ({ title: '', category: '', credit: '', license: '', description: '', tags: '', svg: '' });
const draft = ref(blank());
const original = ref(JSON.stringify(draft.value));
const dirty = computed(() => JSON.stringify(draft.value) !== original.value);
const conflict = ref(false);
const token = ref('');
const busy = ref(false);
const confirming = ref(false);
const error = ref('');
const file = ref(null);
const query = ref('');
const items = ref([]);
const page = ref(1);
const total = ref(0);
let revision = 0;

function canLeave() {
  return !busy.value && (!dirty.value || window.confirm('Discard unsaved changes to this illustration?'));
}
function beforeUnload(event) {
  if (dirty.value || busy.value) {
    event.preventDefault();
    event.returnValue = true;
  }
}
onBeforeRouteLeave(canLeave);
onMounted(() => window.addEventListener('beforeunload', beforeUnload));
onUnmounted(() => window.removeEventListener('beforeunload', beforeUnload));

async function list(next = 1) {
  const version = ++revision;
  try {
    const result = await catalog({ page: next, q: query.value });
    if (version !== revision) return;
    items.value = result.items;
    total.value = result.total;
    page.value = next;
  } catch { notify('Could not load the library.'); }
}
onMounted(() => list());
function edit(item) {
  if (canLeave()) reset(item);
}
function reset(item) {
  error.value = '';
  conflict.value = false;
  confirming.value = false;
  file.value.value = '';
  draft.value = item ? { ...blank(), ...item, tags: item.tags.join(', ') } : blank();
  original.value = JSON.stringify(draft.value);
}
async function reload() {
  busy.value = true;
  try {
    const { items: latest } = await catalog({ ids: draft.value._id });
    reset(latest[0]);
    if (!latest.length) notify('This illustration was deleted.');
    await list(page.value);
  } catch { error.value = 'Could not reload. Your edits are still here.'; }
  finally { busy.value = false; }
}
async function pickFile(event) {
  const chosen = event.target.files[0];
  if (!chosen) return;
  if (chosen.size > 250 * 1024) {
    event.target.value = '';
    error.value = 'Choose an SVG smaller than 250 KiB.';
    return;
  }
  error.value = '';
  busy.value = true;
  try {
    draft.value.svg = await chosen.text();
    if (!draft.value.title) draft.value.title = chosen.name.replace(/\.svg$/i, '').replace(/[-_]/g, ' ');
  } catch {
    event.target.value = '';
    error.value = 'Could not read this file. Please choose it again.';
  } finally { busy.value = false; }
}
async function submit(remove = false) {
  if (busy.value || conflict.value) return;
  const item = draft.value;
  if (!token.value.trim()) {
    error.value = 'Enter the library write token.';
    return;
  }
  if (!remove && !item.svg) {
    error.value = 'Select an SVG file first.';
    return;
  }
  busy.value = true;
  error.value = '';
  const path = remove ? 'delete/' + item._id : item._id ? 'update/' + item._id : 'new';
  try {
    const response = await fetch('/svgs/' + path, {
      method: remove ? 'DELETE' : item._id ? 'PUT' : 'POST',
      headers: {
        Authorization: 'Bearer ' + token.value.trim(),
        'Content-Type': 'application/json',
        ...(item.etag && { 'If-Match': item.etag }),
      },
      body: remove ? undefined : JSON.stringify({ ...item, tags: item.tags.split(',').map(t => t.trim()).filter(Boolean) }),
    });
    if (!response.ok) {
      const data = await response.json();
      conflict.value = response.status === 412;
      error.value = response.status === 401 ? 'The write token is incorrect.' : data.error;
      return;
    }
    if (remove && saved.value.includes(item._id)) saved.value = saved.value.filter(id => id !== item._id);
    notify(remove ? 'Illustration deleted' : 'Illustration saved');
    reset();
    query.value = '';
    await list();
  } catch { error.value = 'Could not reach the library. Try again.'; }
  finally { busy.value = false; }
}
</script>
<template>
  <section class="intro"><div><h1>Manage library<span>.</span></h1><p>A write token is required to publish changes.</p></div></section>
  <div class="manage">
    <section>
      <button class="primary" @click="edit()">New illustration</button>
      <form @submit.prevent="list()"><label>Find an illustration<input v-model="query" maxlength="80" type="search" placeholder="Search and press Enter"></label></form>
      <button v-for="art in items" :key="art._id" class="entry" :aria-pressed="draft._id === art._id" @click="edit(art)">
        <img :src="imageSource(art.svg)" alt="">{{ art.title }}
      </button>
      <button v-if="page > 1" class="outline" @click="list(page - 1)">Previous</button>
      <button v-if="page * 24 < total" class="outline" @click="list(page + 1)">Next</button>
    </section>
    <form @submit.prevent="submit()">
      <h2>{{ draft._id ? 'Edit illustration' : 'New illustration' }}</h2>
      <fieldset :disabled="busy">
        <img v-if="draft.svg" class="sample" :src="imageSource(draft.svg)" alt="Artwork preview">
        <label>Static SVG · up to 250 KiB<input ref="file" type="file" accept=".svg,image/svg+xml" @change="pickFile"></label>
        <small>Use #ff6037 as the editable color. Convert styles to SVG attributes before uploading.</small>
        <label>Title<input v-model="draft.title" required maxlength="80"></label>
        <label>Topic<input v-model="draft.category" required maxlength="32" placeholder="Privacy"></label>
        <label>Description<textarea v-model="draft.description" maxlength="300" rows="2"></textarea></label>
        <label>Tags, separated by commas<input v-model="draft.tags" maxlength="390"></label>
        <label>Illustrator<input v-model="draft.credit" maxlength="100"></label>
        <label>License<input v-model="draft.license" maxlength="100" placeholder="Use the rights holder’s license"></label>
        <label>Write token<input v-model="token" type="password" required autocomplete="off"></label>
        <small>Use the SVG_WRITE_TOKEN configured on the server. Leaving this page clears the token.</small>
        <p v-if="error" role="alert">{{ error }}</p>
        <button v-if="conflict" type="button" class="outline" @click="reload">Discard draft and reload</button>
        <div v-else-if="confirming" class="confirm">
          <p>Delete “{{ draft.title }}” permanently?</p>
          <button type="button" class="outline" @click="confirming = false">Cancel</button>
          <button type="button" class="danger" @click="submit(true)">Confirm deletion</button>
        </div>
        <div v-else class="actions">
          <button class="primary">{{ busy ? 'Saving…' : 'Save illustration' }}</button>
          <button v-if="draft._id" type="button" class="danger" @click="confirming = true">Delete</button>
        </div>
      </fieldset>
    </form>
  </div>
</template>
