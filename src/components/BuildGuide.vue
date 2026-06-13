<template>
  <div class="build-guide">
    <div class="build-guide-header">
      <div class="build-guide-title">Guia da Build</div>
      <div class="build-guide-sub">Explique sua build: rotação, equipamentos, dicas. Digite @ para mencionar skills, itens ou encantamentos.</div>
    </div>

    <div v-if="editor" class="build-guide-editor-wrap">
      <!-- Toolbar -->
      <div class="build-guide-toolbar">
        <button class="guide-tb-btn" :class="{ active: editor.isActive('bold') }"         @click="editor.chain().focus().toggleBold().run()"          title="Negrito"><b>B</b></button>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('italic') }"       @click="editor.chain().focus().toggleItalic().run()"        title="Itálico"><i>I</i></button>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('strike') }"       @click="editor.chain().focus().toggleStrike().run()"        title="Tachado"><s>S</s></button>
        <div class="guide-tb-sep"></div>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('heading', { level: 2 }) }" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()">H2</button>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('heading', { level: 3 }) }" @click="editor.chain().focus().toggleHeading({ level: 3 }).run()">H3</button>
        <div class="guide-tb-sep"></div>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('bulletList') }"  @click="editor.chain().focus().toggleBulletList().run()"><i class="fa-solid fa-list-ul"></i></button>
        <button class="guide-tb-btn" :class="{ active: editor.isActive('orderedList') }" @click="editor.chain().focus().toggleOrderedList().run()"><i class="fa-solid fa-list-ol"></i></button>
        <div class="guide-tb-sep"></div>
        <button class="guide-tb-btn" @click="editor.chain().focus().undo().run()" :disabled="!editor.can().undo()"><i class="fa-solid fa-rotate-left"></i></button>
        <button class="guide-tb-btn" @click="editor.chain().focus().redo().run()" :disabled="!editor.can().redo()"><i class="fa-solid fa-rotate-right"></i></button>
      </div>

      <EditorContent class="build-guide-content" :editor="editor" />

      <div class="build-guide-footer">
        <span class="build-guide-hint"><i class="fa-solid fa-at"></i> Digite @ para mencionar uma skill, item ou encantamento</span>
        <span class="build-guide-count" :class="{ warn: charCount > 3800 }">{{ charCount }}/4000</span>
      </div>
    </div>

    <!-- YouTube section -->
    <div class="build-guide-yt-section">
      <div class="build-guide-yt-label"><i class="fa-brands fa-youtube"></i> Vídeo da Build</div>
      <div class="build-guide-yt-input-row">
        <input
          v-model="ytInput"
          class="build-guide-yt-input"
          placeholder="Cole o link do YouTube aqui..."
          @input="onYtInput"
        />
        <button v-if="ytInput" class="build-guide-yt-clear" @click="clearYt" title="Remover vídeo">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div v-if="ytEmbedId" class="build-guide-yt-embed">
        <iframe
          :src="`https://www.youtube-nocookie.com/embed/${ytEmbedId}`"
          frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        ></iframe>
      </div>
      <div v-else-if="ytInput && !ytEmbedId" class="build-guide-yt-invalid">
        <i class="fa-solid fa-circle-exclamation"></i> Link inválido
      </div>
    </div>

    <!-- Mention dropdown -->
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
          @mousedown.prevent="commitMention(item)"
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
import { ref, computed, reactive, watch, onBeforeUnmount } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import { mergeAttributes, Node } from '@tiptap/core'
import { Suggestion } from '@tiptap/suggestion'
import StarterKit from '@tiptap/starter-kit'
import Youtube from '@tiptap/extension-youtube'
import Placeholder from '@tiptap/extension-placeholder'
import { useBuildStore } from '@/stores/build.js'
import { BUILD_CLASS_PT, BUILD_CLASS, BUILD_CLASS_GIF, SV_STAT_PT_NAME } from '@/utils/buildStats.js'

const props = defineProps({
  modelValue:  { type: String, default: '' },
  youtubeUrl:  { type: String, default: '' },
})
const emit  = defineEmits(['update:modelValue', 'update:youtubeUrl'])
const bs    = useBuildStore()

// ── YouTube ───────────────────────────────────────────────────────────────
const ytInput   = ref(props.youtubeUrl || '')
const ytEmbedId = ref(extractYtId(props.youtubeUrl || ''))

function extractYtId(url) {
  if (!url) return ''
  try {
    const u = new URL(url)
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('?')[0]
    if (u.hostname.includes('youtube.com')) return u.searchParams.get('v') || ''
  } catch {}
  // bare ID (11 chars alphanumeric+_-)
  const m = url.match(/^[A-Za-z0-9_-]{11}$/)
  return m ? m[0] : ''
}

function onYtInput() {
  const id = extractYtId(ytInput.value.trim())
  ytEmbedId.value = id
  emit('update:youtubeUrl', id ? ytInput.value.trim() : '')
}

function clearYt() {
  ytInput.value   = ''
  ytEmbedId.value = ''
  emit('update:youtubeUrl', '')
}

watch(() => props.youtubeUrl, val => {
  if (val !== ytInput.value) {
    ytInput.value   = val || ''
    ytEmbedId.value = extractYtId(val || '')
  }
})

// ── Mention dropdown state ────────────────────────────────────────────────
const mention = reactive({ open: false, items: [], x: 0, y: 0, selectedIdx: 0 })
let _suggestionProps = null

function buildMentionItems(query) {
  const q = (query || '').toLowerCase()
  const results = []

  // Heroes
  Object.entries(BUILD_CLASS).forEach(([key, name]) => {
    const label = BUILD_CLASS_PT[name] || name
    if (!q || label.toLowerCase().includes(q))
      results.push({ id: `hero_${key}`, label, sub: 'Herói',
        img: `/assets/${BUILD_CLASS_GIF[name]}`, icon: 'fa-solid fa-user' })
  })

  // Skills (active + passive) from current hero
  const heroTiers = bs.skillData[String(bs.activeHeroKey)] || []
  heroTiers.forEach(tier => {
    tier.nodes.forEach(node => {
      if (node.type === 'ACTIVESKILL') {
        const label = node.activeSkill.namePtBr || node.activeSkill.key
        if (!q || label.toLowerCase().includes(q))
          results.push({ id: `skill_${node.key}`, label, sub: 'Skill ativa',
            img: `/skills/${node.activeSkill.icon}.png`, icon: 'fa-solid fa-bolt' })
      } else {
        const label = node.passive.namePtBr || node.key
        if (!q || label.toLowerCase().includes(q))
          results.push({ id: `passive_${node.key}`, label, sub: 'Passiva',
            img: `/passives/Passive_${node.passive.stat}.png`, icon: 'fa-solid fa-circle-dot' })
      }
    })
  })

  // Equipped items
  Object.values(bs.activeSlots).forEach(itemKey => {
    if (!itemKey) return
    const item = bs.wikiByKey[itemKey]
    if (!item) return
    const label = item.namePtBr || item.name || String(itemKey)
    if (!q || label.toLowerCase().includes(q))
      results.push({ id: `item_${itemKey}`, label, sub: 'Item equipado',
        img: item.icon ? `/icons/${item.icon}` : null, icon: 'fa-solid fa-shield-halved' })
  })

  // Enchants: decorations, engravings, inscriptions
  const subLabels = { DECORATION: 'Decoração', ENGRAVING: 'Gravação', INSCRIPTION: 'Inscrição' }
  bs.enchantData.forEach(enc => {
    if (!enc.key || !enc.name) return
    if (q && !enc.name.toLowerCase().includes(q)) return
    results.push({ id: `enc_${enc.key}`, label: enc.name,
      sub: subLabels[enc.category] || 'Encantamento',
      img: enc.icon ? `/icons/${enc.icon}` : null, icon: 'fa-solid fa-gem' })
  })

  return results.slice(0, 10)
}

// ── Custom Mention node with img attribute ────────────────────────────────
const MentionNode = Node.create({
  name: 'mention',
  group: 'inline',
  inline: true,
  selectable: false,
  atom: true,

  addAttributes() {
    return {
      id:    { default: null },
      label: { default: null },
      img:   { default: null },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-mention]' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    const attrs = mergeAttributes(HTMLAttributes, {
      'data-mention': '',
      class: 'mention-chip',
    })
    const children = []
    if (node.attrs.img) {
      children.push(['img', { src: node.attrs.img, class: 'mention-chip-img', onerror: "this.style.display='none'" }])
    }
    children.push(node.attrs.label || node.attrs.id)
    return ['span', attrs, ...children]
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        char: '@',
        items: ({ query }) => buildMentionItems(query),
        command: ({ editor, range, props: item }) => {
          editor.chain().focus().deleteRange(range)
            .insertContent([
              { type: 'mention', attrs: { id: item.id, label: item.label, img: item.img || null } },
              { type: 'text', text: ' ' },
            ])
            .run()
          mention.open = false
          _suggestionProps = null
        },
        render: () => ({
          onStart(sprops) {
            _suggestionProps = sprops
            updateDropdown(sprops)
          },
          onUpdate(sprops) {
            _suggestionProps = sprops
            updateDropdown(sprops)
          },
          onKeyDown({ event }) {
            if (event.key === 'Escape') { mention.open = false; return true }
            if (event.key === 'ArrowDown') { mention.selectedIdx = Math.min(mention.selectedIdx + 1, mention.items.length - 1); return true }
            if (event.key === 'ArrowUp')   { mention.selectedIdx = Math.max(mention.selectedIdx - 1, 0); return true }
            if (event.key === 'Enter') {
              const item = mention.items[mention.selectedIdx]
              if (item) { commitMention(item); return true }
            }
            return false
          },
          onExit() { mention.open = false; _suggestionProps = null },
        }),
      }),
    ]
  },
})

function updateDropdown(sprops) {
  const rect = sprops.clientRect?.()
  if (rect) {
    const W = window.innerWidth
    let x = rect.left + window.scrollX
    if (x + 240 > W) x = W - 250
    mention.x = x
    mention.y = rect.bottom + window.scrollY + 4
  }
  mention.items       = sprops.items || []
  mention.selectedIdx = 0
  mention.open        = true
}

function commitMention(item) {
  if (!_suggestionProps) return
  _suggestionProps.command(item)
}

// ── Editor ────────────────────────────────────────────────────────────────
const editor = useEditor({
  content: props.modelValue || '',
  extensions: [
    StarterKit,
    Youtube.configure({ width: '100%', height: 280, nocookie: true }),
    Placeholder.configure({ placeholder: '## Visão geral\nExplique por que esta build funciona, dicas de rotação, prioridade de itens...' }),
    MentionNode,
  ],
  onUpdate({ editor }) {
    emit('update:modelValue', editor.getHTML())
  },
})

watch(() => props.modelValue, val => {
  if (editor.value && editor.value.getHTML() !== val)
    editor.value.commands.setContent(val || '')
})

const charCount = computed(() => editor.value?.getText().length ?? 0)

onBeforeUnmount(() => editor.value?.destroy())
</script>
