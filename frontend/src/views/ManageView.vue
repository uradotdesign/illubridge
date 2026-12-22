<script setup>
import { ref, onMounted } from 'vue';
import { catalog, imageSource, notify } from '../library';
const blank = () => ({ title: '', category: '', credit: '', license: '', description: '', tags: '', svg: '' });
const draft = ref(blank());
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
  if (busy.value) return;
  error.value = '';
  confirming.value = false;
  file.value.value = '';
  draft.value = item ? { ...blank(), ...item, tags: item.tags.join(', ') } : blank();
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
  draft.value.svg = await chosen.text();
  if (!draft.value.title) draft.value.title = chosen.name.replace(/\.svg$/i, '').replace(/[-_]/g, ' ');
}
async function submit(remove = false) {
  if (busy.value) return;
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
      headers: { Authorization: 'Bearer ' + token.value.trim(), 'Content-Type': 'application/json' },
      body: remove ? undefined : JSON.stringify({ ...item, tags: item.tags.split(',').map(t => t.trim()).filter(Boolean) }),
    });
    if (!response.ok) {
      const data = await response.json();
      error.value = response.status === 401 ? 'The write token is incorrect.' : data.error;
      return;
    }
    notify(remove ? 'Illustration deleted' : 'Illustration saved');
    busy.value = false;
    edit();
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
        <div v-if="confirming" class="confirm">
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
