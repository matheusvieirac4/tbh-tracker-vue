<template>
  <div class="build-guide">
    <div class="build-guide-header">
      <div class="build-guide-title">Guia da Build</div>
      <div class="build-guide-sub">Explique sua build: rotação, equipamentos, dicas. Digite @ para mencionar skills ou itens.</div>
    </div>

    <div v-if="editor" class="build-guide-editor-wrap">
      <!-- Toolbar -->
      <div class="build-guide-toolbar">
        <button class="guide-tb-btn" :class="{ active: editor.isActive('bold') }" @click="editor.chain().focus().toggleBold().run()" title="Negrito"><b>B</b></button>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('italic') }" @click="editor.chain().focus().toggleItalic().run()" title="Itálico"><i>I</i></button>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('strike') }" @click="editor.chain().focus().toggleStrike().run()" title="Tachado"><s>S</s></button>
        <div class="guide-tb-sep"></div>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('heading', { level: 2 }) }" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()" title="Título H2">H2</button>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('heading', { level: 3 }) }" @click="editor.chain().focus().toggleHeading({ level: 3 }).run()" title="Subtítulo H3">H3</button>
        <div class="guide-tb-sep"></div>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('bulletList') }" @click="editor.chain().focus().toggleBulletList().run()" title="Lista"><i class="fa-solid fa-list-ul"></i></button>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('orderedList') }" @click="editor.chain().focus().toggleOrderedList().run()" title="Lista numerada"><i class="fa-solid fa-list-ol"></i></button>
        <div class="guide-tb-sep"></div>
        <button class="guide-tb-btn" @click="editor.chain().focus().undo().run()" :disabled="!editor.can().undo()" title="Desfazer"><i class="fa-solid fa-rotate-left"></i></button>
        <button class="guide-tb-btn" @click="editor.chain().focus().redo().run()" :disabled="!editor.can().redo()" title="Refazer"><i class="fa-solid fa-rotate-right"></i></button>
      </div>

      <!-- Editor area -->
      <EditorContent class="build-guide-content" :editor="editor" />

      <!-- Footer -->
      <div class="build-guide-footer">
        <span class="build-guide-hint"><i class="fa-solid fa-at"></i> Digite @ para mencionar uma skill, passiva ou item</span>
        <span class="build-guide-count" :class="{ warn: charCount > 3800 }">{{ charCount }}/4000</span>
      </div>
    </div>

    <!-- @ Mention dropdown -->
    <Teleport to="body">
      <div
        v-if="mention.open && mention.items.length"
        class="guide-mention-dropdown"
        :style="{ left: mention.x + 'px', top: mention.y + 'px' }"
      >
        <div
          v-for="(item, i) in mention.items"
          :key="item.id"
          class="guide-mention-item"
          :class="{ active: i === mention.selectedIdx }"
          @mousedown.prevent="selectMention(item)"
        >
          <img v-if="item.img" :src="item.img" class="guide-mention-img" onerror="this.style.display='none'" />
          <i v-else :class="item.icon || 'fa-solid fa-circle-dot'" class="guide-mention-icon"></i>
          <div>
            <div class="guide-mention-name">{{ item.label }}</div>
            <div class="guide-mention-sub">{{ item.sub }}</div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount, onMounted } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Youtube from '@tiptap/extension-youtube'
import Placeholder from '@tiptap/extension-placeholder'
import { Extension } from '@tiptap/core'
import { useBuildStore } from '@/stores/build.js'
import { BUILD_CLASS_PT, BUILD_CLASS, SV_STAT_PT_NAME } from '@/utils/buildStats.js'

const props  = defineProps({ modelValue: { type: String, default: '' } })
const emit   = defineEmits(['update:modelValue'])
const bs     = useBuildStore()

// ── Mention state ─────────────────────────────────────────────────────────
const mention = ref({ open: false, query: '', items: [], x: 0, y: 0, selectedIdx: 0 })
let _mentionRange = null

function buildMentionItems(query) {
  const q = query.toLowerCase()
  const results = []

  // Heroes
  Object.entries(BUILD_CLASS).forEach(([key, name]) => {
    const label = BUILD_CLASS_PT[name] || name
    if (!q || label.toLowerCase().includes(q)) {
      results.push({ id: `hero_${key}`, label, sub: 'Herói', img: `/assets/${name.toLowerCase()}_idle.gif`, icon: 'fa-solid fa-user' })
    }
  })

  // Active skills from skill_data
  const heroTiers = bs.skillData[String(bs.activeHeroKey)] || []
  heroTiers.forEach(tier => {
    tier.nodes.forEach(node => {
      if (node.type === 'ACTIVESKILL') {
        const label = node.activeSkill.namePtBr || node.activeSkill.key
        if (!q || label.toLowerCase().includes(q)) {
          results.push({ id: `skill_${node.key}`, label, sub: 'Skill ativa', img: `/skills/${node.activeSkill.icon}.png`, icon: 'fa-solid fa-bolt' })
        }
      } else if (node.type === 'PASSIVESKILL') {
        const label = node.passive.namePtBr || node.key
        if (!q || label.toLowerCase().includes(q)) {
          results.push({ id: `passive_${node.key}`, label, sub: 'Passiva', img: `/passives/Passive_${node.passive.stat}.png`, icon: 'fa-solid fa-circle-dot' })
        }
      }
    })
  })

  // Equipped items
  Object.entries(bs.activeSlots).forEach(([slotId, itemKey]) => {
    if (!itemKey) return
    const item = bs.wikiByKey[itemKey]
    if (!item) return
    const label = item.namePtBr || item.name || String(itemKey)
    if (!q || label.toLowerCase().includes(q)) {
      results.push({ id: `item_${itemKey}`, label, sub: 'Item equipado', img: item.icon ? `/icons/${item.icon}` : null, icon: 'fa-solid fa-shield-halved' })
    }
  })

  return results.slice(0, 8)
}

// ── Tiptap @ mention extension ────────────────────────────────────────────
const MentionTrigger = Extension.create({
  name: 'mentionTrigger',
  addKeyboardShortcuts() {
    return {
      ArrowDown: () => {
        if (!mention.value.open) return false
        mention.value.selectedIdx = Math.min(mention.value.selectedIdx + 1, mention.value.items.length - 1)
        return true
      },
      ArrowUp: () => {
        if (!mention.value.open) return false
        mention.value.selectedIdx = Math.max(mention.value.selectedIdx - 1, 0)
        return true
      },
      Enter: () => {
        if (!mention.value.open || !mention.value.items.length) return false
        selectMention(mention.value.items[mention.value.selectedIdx])
        return true
      },
      Escape: () => {
        if (!mention.value.open) return false
        closeMention()
        return true
      },
    }
  },
})

// ── Editor ────────────────────────────────────────────────────────────────
const editor = useEditor({
  content: props.modelValue || '',
  extensions: [
    StarterKit,
    Youtube.configure({ width: 560, height: 315, nocookie: true }),
    Placeholder.configure({ placeholder: '## Visão geral\nPor que esta build funciona, dicas de rotação...' }),
    MentionTrigger,
  ],
  editorProps: {
    handleKeyDown(view, event) {
      if (event.key === '@') {
        setTimeout(() => openMention(view), 0)
      } else if (mention.value.open) {
        if (event.key === 'Backspace') {
          const { query } = mention.value
          if (query.length === 0) { closeMention(); return false }
          mention.value.query = query.slice(0, -1)
          mention.value.items = buildMentionItems(mention.value.query)
          mention.value.selectedIdx = 0
        } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
          setTimeout(() => {
            const q = getMentionQuery()
            if (q !== null) {
              mention.value.query = q
              mention.value.items = buildMentionItems(q)
              mention.value.selectedIdx = 0
            } else { closeMention() }
          }, 0)
        }
      }
      return false
    },
  },
  onUpdate({ editor }) {
    const html = editor.getHTML()
    emit('update:modelValue', html)
    detectYoutube(editor)
  },
  onCreate({ editor }) {
    if (props.modelValue) editor.commands.setContent(props.modelValue)
  },
})

// Update content when parent changes (e.g. load from Firebase)
watch(() => props.modelValue, val => {
  if (editor.value && editor.value.getHTML() !== val) {
    editor.value.commands.setContent(val || '')
  }
})

const charCount = computed(() => {
  if (!editor.value) return 0
  return editor.value.getText().length
})

// ── YouTube auto-embed ────────────────────────────────────────────────────
function detectYoutube(ed) {
  const text = ed.getText()
  const ytMatch = text.match(/https?:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)
  if (!ytMatch) return
  const url = ytMatch[0]
  // Replace the raw URL with an embedded video
  ed.chain().focus().setYoutubeVideo({ src: url }).run()
}

// ── Mention helpers ───────────────────────────────────────────────────────
function openMention(view) {
  const { from } = view.state.selection
  const coords = view.coordsAtPos(from)
  _mentionRange = { from, to: from }
  mention.value = {
    open: true, query: '', selectedIdx: 0,
    items: buildMentionItems(''),
    x: coords.left,
    y: coords.bottom + window.scrollY + 4,
  }
}

function getMentionQuery() {
  if (!editor.value) return null
  const { from } = editor.value.state.selection
  const text = editor.value.state.doc.textBetween(Math.max(0, from - 30), from, '')
  const atIdx = text.lastIndexOf('@')
  if (atIdx === -1) return null
  return text.slice(atIdx + 1)
}

function closeMention() {
  mention.value.open = false
  _mentionRange = null
}

function selectMention(item) {
  if (!editor.value || !_mentionRange) return
  const query = mention.value.query
  const deleteFrom = _mentionRange.from - query.length - 1  // remove @query
  const { to } = editor.value.state.selection

  editor.value.chain().focus()
    .deleteRange({ from: Math.max(0, deleteFrom), to })
    .insertContent(`<span class="mention-chip" data-type="${item.id}">@${item.label}</span>&nbsp;`)
    .run()

  closeMention()
}

// Close on click outside
function onDocClick(e) {
  if (!e.target.closest('.guide-mention-dropdown')) closeMention()
}
onMounted(() => document.addEventListener('mousedown', onDocClick))
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocClick)
  editor.value?.destroy()
})
</script>
