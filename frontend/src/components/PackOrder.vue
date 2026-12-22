<script setup>
import { nextTick, onMounted, ref } from 'vue';
import { PhArrowUp, PhArrowDown, PhDotsSixVertical, PhX } from '@phosphor-icons/vue';
import { imageSource } from '../library';

const props = defineProps({ items: { type: Array, required: true } });
defineEmits(['close', 'apply']);
const order = ref([...props.items]);
const root = ref(null);
const dragged = ref(-1);
const over = ref(-1);
const message = ref('');
onMounted(() => root.value.showModal());

async function move(from, to) {
  if (from < 0 || to < 0 || to >= order.value.length || from === to) return;
  const [item] = order.value.splice(from, 1);
  order.value.splice(to, 0, item);
  message.value = item.title + ' moved to position ' + (to + 1);
  await nextTick();
  const row = root.value?.querySelectorAll('li')[to];
  row?.scrollIntoView({ block: 'nearest' });
  row?.focus({ preventScroll: true });
}

function finish() {
  dragged.value = -1;
  over.value = -1;
}
</script>
<template>
  <dialog ref="root" aria-labelledby="order-title" @cancel="$emit('close')" @click.self="$emit('close')">
    <div class="panel">
      <button class="icon close" aria-label="Close arrangement" @click="$emit('close')"><PhX/></button>
      <h2 id="order-title">Arrange pack</h2>
      <p>Drag rows or use the arrows to set the order for sharing, printing and downloads.</p>
      <span class="sr" role="status">{{ message }}</span>
      <ol>
        <li v-for="(item,i) in order" :key="item._id" tabindex="0" draggable="true"
          :class="{target: over === i && dragged !== i}" @dragstart="dragged = i" @dragend="finish"
          @dragover.prevent="over = i" @drop.prevent="move(dragged, i); finish()"
          @keydown.up.prevent="move(i,i-1)" @keydown.down.prevent="move(i,i+1)">
          <PhDotsSixVertical :size="20"/>
          <span class="number">{{ i + 1 }}</span>
          <img :src="imageSource(item.svg)" alt="" draggable="false">
          <strong>{{ item.title }}</strong>
          <button class="icon" :aria-label="'Move ' + item.title + ' up'" :disabled="!i" @click="move(i,i-1)"><PhArrowUp/></button>
          <button class="icon" :aria-label="'Move ' + item.title + ' down'" :disabled="i === order.length - 1" @click="move(i,i+1)"><PhArrowDown/></button>
        </li>
      </ol>
      <div class="controls">
        <button class="outline" @click="$emit('close')">Cancel</button>
        <button class="primary" @click="$emit('apply', order)">Apply order</button>
      </div>
    </div>
  </dialog>
</template>
<style scoped>
dialog { width:min(580px,94vw); }
.panel { display:flex; flex-direction:column; padding:26px; gap:14px; max-height:90dvh; position:relative; }
p { font-size:15px; }
ol { margin:0; padding:5px; overflow:auto; overscroll-behavior:contain; }
li, .controls { display:flex; align-items:center; gap:10px; }
li { padding:10px 0; border-top:1px solid var(--line); cursor:grab; }
.target { background:#fff1ec; }
li img { width:72px; height:56px; object-fit:contain; }
strong { flex:1; overflow-wrap:anywhere; font-weight:600; font-size:15px; }
.number { color:var(--muted); font-size:13px; min-width:2ch; }
.controls { justify-content:flex-end; }
button:disabled { cursor:default; opacity:.3; }
@media(max-width:540px) {
  .panel { padding:18px 12px; }
  h2 { font-size:23px; }
  li { gap:4px; }
  li > svg { display:none; }
  li img { width:48px; height:42px; }
  li .icon { width:32px; }
  strong { font-size:13px; }
}
</style>
