<script setup>
import { computed, ref, onMounted, onUnmounted, watch } from 'vue';
import { PhUploadSimple, PhMagnifyingGlass, PhPlus, PhEye, PhEyeSlash, PhX, PhCaretRight } from '@phosphor-icons/vue';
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
const fileName = ref('');
const dragging = ref(false);
const visible = ref(false);
const topics = ref([]);
const tagText = ref('');
const tags = computed(() => draft.value.tags.split(',').map(t => t.trim()).filter(Boolean));
function onTagKey(event) {
  if (event.key === ',' && !event.isComposing) {
    event.preventDefault();
    commitTags();
  }
}
function commitTags() {
  const entered = tagText.value.split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  const all = [...new Set([...tags.value, ...entered])];
  if (all.length > 12 || all.some(tag => tag.length > 32)) {
    error.value = 'Use up to 12 tags, each with 32 characters or fewer.';
    return false;
  }
  draft.value.tags = all.join(', ');
  tagText.value = '';
  return true;
}
function removeTag(index) {
  draft.value.tags = tags.value.filter((_, i) => i !== index).join(', ');
}
const query = ref('');
const items = ref([]);
const page = ref(1);
const total = ref(0);
let revision = 0;

function canLeave() {
  return !busy.value && ((!dirty.value && !tagText.value) || window.confirm('Discard unsaved changes to this illustration?'));
}
function beforeUnload(event) {
  if (dirty.value || busy.value || tagText.value) {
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
    topics.value = result.topics;
    total.value = result.total;
    page.value = next;
  } catch { notify('Could not load the library.'); }
}
onMounted(() => list());
watch(query, (_, __, cleanup) => {
  const timeout = setTimeout(() => list(), 200);
  cleanup(() => clearTimeout(timeout));
});
function edit(item) {
  if (canLeave()) reset(item);
}
function reset(item) {
  error.value = '';
  conflict.value = false;
  confirming.value = false;
  file.value.value = '';
  tagText.value = '';
  fileName.value = '';
  visible.value = false;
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
async function pickFile(chosen) {
  dragging.value = false;
  if (busy.value || !chosen) return;
  file.value.value = '';
  if (!/\.svg$/i.test(chosen.name)) {
    error.value = 'Choose a file with the .svg extension.';
    return;
  }
  if (chosen.size > 250 * 1024) {
    error.value = 'Choose an SVG smaller than 250 KiB.';
    return;
  }
  error.value = '';
  busy.value = true;
  try {
    const source = await chosen.text();
    const xml = new DOMParser().parseFromString(source, 'image/svg+xml');
    if (xml.documentElement.localName !== 'svg' || xml.querySelector('parsererror') || xml.doctype) {
      error.value = 'Choose a valid SVG document without a doctype.';
      return;
    }
    fileName.value = chosen.name;
    draft.value.svg = source;
    if (!draft.value.title) draft.value.title = chosen.name.replace(/\.svg$/i, '').replace(/[-_]/g, ' ');
  } catch {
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
  if (!remove && !commitTags()) return;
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
      body: remove ? undefined : JSON.stringify({ ...item, tags: tags.value }),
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
    if (query.value) query.value = '';
    else await list();
  } catch { error.value = 'Could not reach the library. Try again.'; }
  finally { busy.value = false; }
}
</script>
<template>
  <section class="intro"><div><h1>Manage library<span>.</span></h1><p>Organize your artwork and publish changes with a write token.</p></div>
    <button class="primary" @click="edit()"><PhPlus :size="18"/> New illustration</button>
  </section>
  <div class="manage">
    <section class="inventory" aria-label="Library items">
      <label class="search">
        <PhMagnifyingGlass :size="20"/>
        <input v-model="query" aria-label="Find an illustration" maxlength="80" type="search" placeholder="Find an illustration…">
        <small>{{ total }}</small>
      </label>
      <div class="entries">
        <p v-if="!items.length">No matching illustrations</p>
        <button v-for="art in items" :key="art._id" class="entry" :aria-pressed="draft._id === art._id" @click="edit(art)">
          <img :src="imageSource(art.svg)" alt="">{{ art.title }}<PhCaretRight :size="15"/>
        </button>
      </div>
      <button v-if="page > 1" class="outline" @click="list(page - 1)">Previous</button>
      <button v-if="page * 24 < total" class="outline" @click="list(page + 1)">Next</button>
    </section>
    <form class="editor" @submit.prevent="submit()">
      <h2>{{ draft._id ? 'Edit illustration' : 'New illustration' }}</h2>
      <fieldset :disabled="busy">
        <label class="drop" :class="{dragging}" @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="pickFile($event.dataTransfer.files[0])">
          <input ref="file" class="sr" type="file" aria-label="Upload SVG" accept=".svg,image/svg+xml" @change="pickFile($event.target.files[0])">
          <img v-if="draft.svg" class="sample" :src="imageSource(draft.svg)" alt="Artwork preview">
          <PhUploadSimple v-else :size="32"/>
          <span>{{ fileName || (draft.svg ? 'Choose a replacement SVG' : 'Drop an SVG here or browse files') }}</span>
          <small>Static SVG · 250 KiB maximum</small>
        </label>
        <small>Use #ff6037 for editable accents. <RouterLink to="/guide">See upload tips</RouterLink></small>
        <div class="pair">
          <label>Title<input v-model="draft.title" required maxlength="80" placeholder="Secure connection"></label>
          <label>Topic<input v-model="draft.category" list="topic-options" required maxlength="32" placeholder="Choose or add a topic"></label>
          <datalist id="topic-options"><option v-for="topic in topics" :key="topic" :value="topic"/></datalist>
        </div>
        <label>Description <small>{{ draft.description.length }} / 300</small>
          <textarea v-model="draft.description" aria-label="Description" maxlength="300" rows="2" placeholder="Describe the image for screen readers and search"></textarea>
        </label>
        <label for="tag-entry">Search tags <small>{{ tags.length }} / 12</small></label>
        <div class="tag-field">
          <button v-for="(tag,i) in tags" :key="i" type="button" :aria-label="'Remove ' + tag" @click="removeTag(i)">{{ tag }} <PhX/></button>
          <input id="tag-entry" v-model="tagText" maxlength="396" placeholder="Type a tag and press Enter"
            @keydown.enter.prevent="commitTags" @keydown="onTagKey" @blur="commitTags">
        </div>
        <div class="pair">
          <label>Illustrator<input v-model="draft.credit" maxlength="100" placeholder="Artist or studio"></label>
          <label>License<input v-model="draft.license" maxlength="100" placeholder="As specified by the creator"></label>
        </div>
        <label for="write-token">Write token</label>
        <div class="token-field">
          <input id="write-token" v-model="token" :type="visible ? 'text' : 'password'" required autocomplete="off" placeholder="Enter your write token">
          <button type="button" class="icon" :aria-label="visible ? 'Hide token' : 'Show token'" @click="visible = !visible"><component :is="visible ? PhEyeSlash : PhEye" :size="20"/></button>
        </div>
        <small>Leaving this page clears the token.</small>
        <p v-if="error" role="alert">{{ error }}</p>
        <button v-if="conflict" type="button" class="outline" @click="reload">Discard draft and reload</button>
        <div v-else-if="confirming" class="confirm">
          <p>Delete “{{ draft.title }}” permanently?</p>
          <button type="button" class="outline" @click="confirming = false">Cancel</button>
          <button type="button" class="danger" @click="submit(true)">Confirm deletion</button>
        </div>
        <div v-else class="actions">
          <button class="primary">{{ busy ? 'Working…' : 'Save illustration' }}</button>
          <button v-if="draft._id" type="button" class="danger" @click="confirming = true">Delete</button>
        </div>
      </fieldset>
    </form>
  </div>
</template>
<style scoped>
.manage { display:grid; grid-template-columns:minmax(260px, .52fr) minmax(0,1fr); gap:5vw; align-items:start; }
.inventory { position:sticky; top:20px; }
.inventory .search { height:48px; padding:0 14px; }
.entries { max-height:70dvh; overflow:auto; margin:12px 0; padding:4px; }
.entry { margin:2px 0; padding:9px; font-size:15px; font-weight:560; }
.entry[aria-pressed=true] { background:#fff0e9; }
.entry svg { margin-left:auto; }
.entries p { padding:12px; font-size:14px; }
.editor { min-width:0; }
.editor h2 { font-size:26px; }
.editor fieldset { padding:0; margin:0; border:0; min-width:0; }
.editor label { display:block; font-size:14px; font-weight:620; margin:18px 0 6px; }
.editor label small { float:right; font-size:12px; font-weight:450; }
.editor input:not([type=file]), textarea, .tag-field { display:block; background:white; margin-top:6px; border:1px solid #d9d9d3; padding:11px 13px; width:100%; font-size:15px; font-weight:420; border-radius:10px; transition:box-shadow .16s, border-color .16s; }
.editor input:not([type=file]):focus, textarea:focus, .tag-field:focus-within { outline:none; border-color:#61615c; box-shadow:0 0 0 3px #ededeb; }
.editor label.drop { cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; min-height:150px; padding:18px; border-radius:15px; border:1.5px dashed #bbbcb5; background:var(--paper); text-align:center; overflow-wrap:anywhere; }
.drop > * { pointer-events:none; max-width:100%; }
.editor label.drop:is(:hover,:focus-within,.dragging) { background:#fff5ef; border-color:#df512b; }
.drop svg { color:#dd4e28; }
.editor small a { text-decoration:underline; text-underline-offset:2px; }
textarea { resize:vertical; min-height:76px; }
.pair { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
.pair label { min-width:0; margin-bottom:0; }
.editor .tag-field { display:flex; align-items:center; gap:6px; flex-wrap:wrap; padding:7px 9px; }
.editor .tag-field input#tag-entry { flex:1; width:auto; min-width:min(190px,100%); padding:4px; margin:0; border:none; box-shadow:none; }
.tag-field button { display:flex; align-items:center; gap:6px; border-radius:6px; background:var(--paper); padding:5px 10px; font-size:13px; max-width:100%; overflow-wrap:anywhere; }
.token-field { position:relative; }
.token-field input#write-token { padding-right:48px; }
.token-field button { position:absolute; right:5px; top:5px; }
.actions { margin-top:24px; }
.editor [role=alert] { padding:12px; background:#fff2ed; font-size:14px; border-radius:10px; }
@media (max-width:850px) {
  .manage { grid-template-columns:minmax(0,1fr); gap:28px; }
  .inventory { position:static; }
  .entries { max-height:190px; }
  .intro { gap:16px; }
}
@media (max-width:560px) {
  .pair { grid-template-columns:1fr; gap:0; }
  .editor input:not([type=file]), textarea { font-size:16px; }
}
</style>
