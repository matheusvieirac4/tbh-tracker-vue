<template>
  <div class="tab-panel active build-crafter">
    <!-- Loading overlay -->
    <div v-if="!bs.dataLoaded" class="build-loading">
      <i class="ph ph-circle-notch ph-spin"></i>
      <span>Carregando dados da build...</span>
    </div>

    <template v-else>
      <!-- Shared build banner (read-only mode) -->
      <div v-if="isSharedView" class="build-shared-banner">
        <div class="build-shared-info">
          <i class="ph ph-eye"></i>
          <span>Você está visualizando uma build compartilhada</span>
        </div>
        <button class="build-btn-share" @click="showCreateModal = true">
          <i class="ph ph-magic-wand"></i> Criar minha build
        </button>
      </div>

      <!-- Top bar (edit mode only) -->
      <div v-else class="build-topbar">
        <button class="build-btn-back" @click="$router.push('/build')">
          <i class="ph ph-arrow-left"></i> Builds
        </button>
        <button class="build-btn-share" @click="openSaveModal" :disabled="shareLoading">
          <i v-if="shareLoading" class="ph ph-circle-notch ph-spin"></i>
          <i v-else class="ph ph-share-network"></i>
          {{ shareLoading ? 'Salvando...' : 'Salvar e compartilhar' }}
        </button>
        <button class="build-btn-clear" @click="confirmClear">
          <i class="ph ph-trash"></i> Limpar
        </button>
        <span v-if="shareToast" class="build-toast">Link copiado!</span>
      </div>

      <!-- Party hero tabs (party mode only) -->
      <div v-if="bs.buildMode === 'party' && !isSharedView" class="build-party-tabs">
        <button
          v-for="(m, i) in bs.party" :key="i"
          class="build-party-tab"
          :class="{ active: bs.activePartyIdx === i }"
          @click="bs.activePartyIdx = i"
        >
          <img
            :src="`/assets/${BUILD_CLASS_GIF[BUILD_CLASS[m.heroKey]] || ''}`"
            class="build-party-tab-gif"
            onerror="this.style.opacity=0.2"
          />
          <span>{{ BUILD_CLASS_PT[BUILD_CLASS[m.heroKey]] || 'Herói ' + (i+1) }}</span>
        </button>
      </div>

      <!-- Main layout: 2 columns -->
      <div class="build-layout">

        <!-- ── Left column: class + gear + guide ── -->
        <div class="build-left">
          <!-- Hero class selector -->
          <div class="build-section">
            <div class="build-section-title">Classe</div>
            <div class="build-class-row">
              <div
                v-for="(name, key) in BUILD_CLASS"
                :key="key"
                class="build-class-card"
                :class="{
                  active: bs.activeHeroKey === Number(key),
                  readonly: isSharedView,
                  'party-taken': bs.buildMode === 'party' && isHeroTaken(Number(key))
                }"
                @click="!isSharedView && !isHeroTaken(Number(key)) && selectHeroClass(Number(key))"
              >
                <img :src="`/assets/${BUILD_CLASS_GIF[name]}`" :alt="name" class="build-class-gif" onerror="this.style.opacity=0.3" />
                <span class="build-class-name">{{ BUILD_CLASS_PT[name] }}</span>
              </div>
            </div>
          </div>

          <!-- Gear slots -->
          <div class="build-section build-section-gear">
            <div class="build-section-title">Equipamentos</div>
            <div class="build-slots-grid">
              <div
                v-for="[slotId, label, icon] in BUILD_SLOTS"
                :key="slotId"
                class="build-slot"
                :class="{ filled: !!bs.activeSlots[slotId] }"
              >
                <div class="build-slot-header" @click="!isSharedView && openItemPicker(slotId)">
                  <div class="build-slot-icon-wrap">
                    <img v-if="bs.activeSlots[slotId] && itemIconForSlot(slotId)" :src="`/icons/${itemIconForSlot(slotId)}`" class="build-slot-item-img" onerror="this.style.opacity=0" />
                    <i v-else :class="`ph ph-${icon}`" class="build-slot-fa-icon"></i>
                  </div>
                  <div class="build-slot-info">
                    <span class="build-slot-label">{{ label }}</span>
                    <span v-if="bs.activeSlots[slotId]" class="build-slot-item-name" :style="{ color: gradeColor(slotId) }">{{ itemNameForSlot(slotId) }}</span>
                    <span v-else class="build-slot-empty">vazio</span>
                  </div>
                  <div class="build-slot-actions">
                    <button v-if="bs.activeSlots[slotId] && !isSharedView" class="build-slot-clear" @click.stop="bs.setSlot(slotId, null)"><i class="ph ph-x"></i></button>
                    <i class="ph ph-caret-right build-slot-arrow"></i>
                  </div>
                </div>
                <div v-if="bs.activeSlots[slotId]" class="build-enchant-row">
                  <template v-for="socketType in ['decoration','engraving','inscription']" :key="socketType">
                    <template v-for="n in slotSocketCount(slotId, socketType)" :key="`${socketType}_${n}`">
                      <div
                        class="build-socket"
                        :class="{ filled: !!bs.activeEnchants[`${slotId}:${socketType}:${n-1}`] }"
                        :style="{ '--sock-color': SOCKET_COLOR[socketType] }"
                        :title="SOCKET_PT[socketType]"
                        @click="!isSharedView && openEnchantPicker(slotId, socketType, n-1)"
                      >
                        <template v-if="bs.activeEnchants[`${slotId}:${socketType}:${n-1}`]">
                          <img :src="`/icons/${enchantIcon(bs.activeEnchants[`${slotId}:${socketType}:${n-1}`].key)}`" class="socket-ench-img" onerror="this.style.display='none'" />
                        </template>
                        <i v-else :class="`ph ${SOCKET_ICON[socketType]}`"></i>
                      </div>
                    </template>
                  </template>
                  <span v-if="!hasSockets(slotId)" class="build-no-sockets">Sem encantamentos</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Guide (below gear, inside left column) -->
          <BuildGuide v-if="!isSharedView" v-model="guideContent" v-model:youtubeUrl="guideYoutubeUrl" />
          <div v-else-if="guideContent" class="build-section">
            <div class="build-section-title">Guia da Build</div>
            <div class="build-guide-readonly" v-html="guideContent"></div>
          </div>
        </div>

        <!-- ── Right column: skills + stats + damage ── -->
        <div class="build-right">

          <!-- Skills -->
          <div class="build-section build-skills-section">
            <div class="build-section-title">Skills</div>
            <div v-if="skillTiers.length" class="build-skill-tree">
              <div v-for="(tier, ti) in skillTiers" :key="ti" class="build-skill-tier">
                <div class="build-skill-tier-lock" :class="{ unlocked: isTierUnlocked(ti) }">
                  <i v-if="!isTierUnlocked(ti)" class="ph ph-lock"></i>
                </div>
                <div class="build-skill-tier-nodes">
                  <div
                    v-for="node in tier.nodes" :key="node.key"
                    class="build-skill-node"
                    :class="{ active: getNodeLevel(node.key) > 0, maxed: getNodeLevel(node.key) >= node.maxLevel, locked: !isTierUnlocked(ti) }"
                    @click="isTierUnlocked(ti) && incrementNode(node)"
                    @contextmenu.prevent="isTierUnlocked(ti) && decrementNode(node)"
                    @mouseenter="showNodeTooltip(node, $event)"
                    @mousemove="moveTooltip($event)"
                    @mouseleave="hideTooltip"
                  >
                    <img v-if="node.type === 'ACTIVESKILL'" :src="`/skills/${node.activeSkill.icon}.png`" class="build-skill-icon" onerror="this.style.opacity=0.3" />
                    <template v-else>
                      <img :src="`/passives/Passive_${node.passive.stat}.png`" class="build-skill-icon passive-img" @error="onPassiveImgError($event)" />
                      <div class="build-skill-passive-icon passive-fa" style="display:none"><i :class="passiveFA(node.passive.stat)"></i></div>
                    </template>
                    <div class="build-skill-level">{{ getNodeLevel(node.key) }}/{{ node.maxLevel }}</div>
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="build-stats-empty">
              <i class="ph ph-magic-wand"></i>
              <span>Selecione uma classe</span>
            </div>
          </div>

          <!-- Attributes -->
          <div class="build-section">
            <div class="build-section-title">Atributos</div>
            <div class="build-stats-card">
              <template v-if="Object.keys(bs.heroStats).length">
                <div v-for="(val, key) in bs.heroStats" :key="key" class="build-stat-row">
                  <span class="build-stat-name">{{ SV_STAT_PT_NAME[key] || key }}</span>
                  <span class="build-stat-val">{{ svFmtStat(key, val) }}</span>
                </div>
              </template>
              <div v-else class="build-stats-empty">
                <i class="ph ph-chart-bar"></i>
                <span>Equipe itens para ver os atributos</span>
              </div>
            </div>
          </div>

          <!-- Damage -->
          <div v-if="bs.heroStats.AttackDamage" class="build-section">
            <div class="build-section-title">Dano estimado</div>
            <div class="build-damage-card">
              <div class="build-dmg-row"><span class="build-dmg-label">Normal</span><span class="build-dmg-val">{{ fmtDmg(dmgNormal) }}</span></div>
              <div class="build-dmg-row"><span class="build-dmg-label">Crítico</span><span class="build-dmg-val crit">{{ fmtDmg(dmgCrit) }}</span></div>
              <div class="build-dmg-row"><span class="build-dmg-label">Médio</span><span class="build-dmg-val avg">{{ fmtDmg(dmgAvg) }}</span></div>
              <div class="build-dmg-row"><span class="build-dmg-label">Ataques/seg</span><span class="build-dmg-val">{{ atkPerSec }}</span></div>
              <div class="build-dmg-row"><span class="build-dmg-label">DPS médio</span><span class="build-dmg-val avg">{{ fmtDmg(dps) }}</span></div>
            </div>
          </div>

        </div>
      </div>
    </template>

    <!-- ── Skill tooltip ── -->
    <Teleport to="body">
      <div v-if="tooltip.visible" class="skill-tooltip" :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }">
        <div class="skill-tooltip-header">
          <img v-if="tooltip.imgSrc" :src="tooltip.imgSrc" class="skill-tooltip-img" onerror="this.style.display='none'" />
          <div>
            <div class="skill-tooltip-name">{{ tooltip.name }}</div>
            <div class="skill-tooltip-type" :class="tooltip.typeClass">{{ tooltip.typeLabel }}</div>
          </div>
        </div>
        <div class="skill-tooltip-desc">{{ tooltip.desc }}</div>
        <div class="skill-tooltip-level">Nível <span class="skill-tooltip-level-val">{{ tooltip.cur }}/{{ tooltip.max }}</span></div>
      </div>
    </Teleport>

    <!-- ── Item Picker Modal ── -->
    <div v-if="itemPickerOpen" class="build-modal-overlay" @click.self="itemPickerOpen = false">
      <div class="build-modal">
        <div class="build-modal-header">
          <span>Selecionar item — {{ pickerSlotLabel }}</span>
          <button class="build-modal-close" @click="itemPickerOpen = false"><i class="ph ph-x"></i></button>
        </div>
        <div class="build-modal-body">
          <div class="build-modal-search">
            <i class="ph ph-magnifying-glass"></i>
            <input v-model="itemSearch" placeholder="Buscar item..." class="build-search-input" autofocus />
          </div>
          <div class="build-grade-filters">
            <button
              v-for="g in GRADES"
              :key="g"
              class="build-grade-btn"
              :class="{ active: gradeFilter === g }"
              :style="{ '--gc': BUILD_GRADE_COLOR[g] }"
              @click="gradeFilter = gradeFilter === g ? null : g"
            >{{ g }}</button>
          </div>
          <div class="build-item-list">
            <div
              v-for="item in filteredPickerItems"
              :key="item.key"
              class="build-item-row build-item-row-gear"
              :class="{ selected: bs.activeSlots[pickerSlot] === item.key }"
              @click="selectItem(item.key)"
            >
              <img v-if="item.icon" :src="`/icons/${item.icon}`" class="build-item-icon" onerror="this.style.opacity=0" />
              <div class="build-item-meta">
                <div class="build-item-row-top">
                  <span class="build-item-name" :style="{ color: BUILD_GRADE_COLOR[item.grade] }">
                    {{ item.namePtBr || item.name }}
                    <span v-if="item.level" class="build-item-lv">Lv {{ item.level }}</span>
                  </span>
                  <span class="build-grade-badge" :style="{ '--gc': BUILD_GRADE_COLOR[item.grade] }">{{ item.grade }}</span>
                </div>
                <div class="build-item-stats">
                  <span v-for="(s, i) in itemBaseStats(item.key)" :key="i" class="build-item-stat">
                    {{ s }}
                  </span>
                </div>
              </div>
            </div>
            <div v-if="!filteredPickerItems.length" class="build-item-empty">Nenhum item encontrado</div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Enchant Picker Modal ── -->
    <div v-if="enchantPickerOpen" class="build-modal-overlay" @click.self="enchantPickerOpen = false">
      <div class="build-modal build-modal-wide">
        <div class="build-modal-header">
          <div>
            <span>Selecionar {{ SOCKET_PT[enchPickerType] }}</span>
            <span class="build-modal-sub">{{ pickerSlotLabel }}</span>
          </div>
          <button class="build-modal-close" @click="enchantPickerOpen = false"><i class="ph ph-x"></i></button>
        </div>
        <div class="build-modal-body">
          <div class="build-modal-search">
            <i class="ph ph-magnifying-glass"></i>
            <input v-model="enchSearch" placeholder="Buscar por nome..." class="build-search-input" autofocus />
          </div>

          <!-- DECORATION / ENGRAVING: grid layout -->
          <template v-if="enchPickerType !== 'inscription'">
            <!-- If user clicked a multi-opt enchant, show option sub-picker -->
            <template v-if="optionPickerEnchant">
              <div class="build-ench-optpicker">
                <button class="build-ench-back" @click="optionPickerEnchant = null">
                  <i class="ph ph-arrow-left"></i> Voltar
                </button>
                <div class="build-ins-scroll-header">
                  <img :src="`/icons/${optionPickerEnchant.icon}`" class="build-item-icon" onerror="this.style.opacity=0" />
                  <span class="build-item-name">{{ optionPickerEnchant.name }}</span>
                  <span class="build-grade-badge" :style="{ '--gc': BUILD_GRADE_COLOR[optionPickerEnchant.grade] }">{{ optionPickerEnchant.grade }}</span>
                </div>
                <div
                  v-for="(opt, optIdx) in enchOptionsForSlot(optionPickerEnchant)"
                  :key="optIdx"
                  class="build-ins-option"
                  :class="{ selected: isEnchantSelected(optionPickerEnchant.key, optIdx) }"
                  @click="selectEnchant(optionPickerEnchant.key, optIdx); optionPickerEnchant = null"
                >
                  <span class="build-ins-stat-name">{{ SV_STAT_PT_NAME[opt.stat] || opt.stat }}</span>
                  <span class="build-ins-stat-val">{{ fmtEnchOption(opt) }}</span>
                </div>
              </div>
            </template>
            <template v-else>
              <div class="build-ench-grid-wrap">
                <!-- Empty slot card -->
                <div
                  class="build-ench-grid-card build-ench-empty-card"
                  :class="{ selected: !currentEnchant }"
                  @click="clearEnchant"
                >
                  <i class="ph ph-x build-ench-empty-icon"></i>
                  <span>Espaço vazio</span>
                </div>
                <div
                  v-for="enc in filteredEnchants"
                  :key="enc.key"
                  class="build-ench-grid-card"
                  :class="{ selected: isEnchantSelected(enc.key) }"
                  @click="enchOptionsForSlot(enc).length > 1 ? (optionPickerEnchant = enc) : selectEnchant(enc.key, 0)"
                >
                  <img :src="`/icons/${enc.icon}`" class="build-ench-grid-img" onerror="this.style.opacity=0.2" />
                  <span class="build-ench-grid-name">{{ enc.name }}</span>
                  <span class="build-grade-badge" :style="{ '--gc': BUILD_GRADE_COLOR[enc.grade] }">{{ enc.grade }}</span>
                  <div class="build-ench-grid-stats">
                    <span v-for="(opt, i) in enchOptionsForSlot(enc)" :key="i">{{ fmtEnchOption(opt) }}</span>
                  </div>
                  <span v-if="enchOptionsForSlot(enc).length > 1" class="build-ench-multiopt-tag">
                    <i class="ph ph-list-bullets"></i> Escolher stat
                  </span>
                </div>
                <div v-if="!filteredEnchants.length" class="build-item-empty" style="grid-column:1/-1">Nenhum encontrado</div>
              </div>
            </template>
          </template>

          <!-- INSCRIPTION: list with per-option selection -->
          <template v-else>
            <div class="build-item-list">
              <div class="build-item-row build-ench-clear" @click="clearEnchant">
                <i class="ph ph-prohibit" style="color:var(--text-muted)"></i>
                <span style="color:var(--text-muted)">Remover inscrição</span>
              </div>
              <template v-for="enc in filteredEnchants" :key="enc.key">
                <div class="build-ins-scroll-header">
                  <img :src="`/icons/${enc.icon}`" class="build-item-icon" onerror="this.style.opacity=0.2" />
                  <span class="build-item-name">{{ enc.name }}</span>
                  <span class="build-grade-badge" :style="{ '--gc': BUILD_GRADE_COLOR[enc.grade] }">{{ enc.grade }}</span>
                </div>
                <div
                  v-for="(opt, optIdx) in enchOptionsForSlot(enc)"
                  :key="optIdx"
                  class="build-ins-option"
                  :class="{ selected: isEnchantSelected(enc.key, optIdx) }"
                  @click="selectEnchant(enc.key, optIdx)"
                >
                  <span class="build-ins-stat-name">{{ SV_STAT_PT_NAME[opt.stat] || opt.stat }}</span>
                  <span class="build-ins-stat-val">+{{ fmtEnchRange(opt) }}</span>
                </div>
              </template>
              <div v-if="!filteredEnchants.length" class="build-item-empty">Nenhum encontrado</div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- ── Confirm Modal ── -->
    <div v-if="confirmOpen" class="modal-overlay" @click.self="confirmOpen = false">
      <div class="modal-box">
        <div class="modal-icon-wrap"><i class="ph ph-warning modal-icon-warn"></i></div>
        <div class="modal-title">{{ confirmMsg }}</div>
        <div class="modal-actions">
          <button class="build-btn-clear" @click="confirmOpen = false">Cancelar</button>
          <button class="build-btn-danger" @click="runConfirm">Confirmar</button>
        </div>
      </div>
    </div>

    <!-- ── Escolha de compartilhamento ── -->
    <div v-if="showShareChoiceModal" class="modal-overlay" @click.self="showShareChoiceModal = false">
      <div class="modal-box build-share-choice-modal">
        <button class="build-modal-close" style="position:absolute;top:12px;right:14px" @click="showShareChoiceModal = false">
          <i class="ph ph-x"></i>
        </button>
        <div class="build-create-icon"><i class="ph ph-share-network"></i></div>
        <div class="build-create-title">Compartilhar Build</div>
        <div class="build-create-sub">Como você quer salvar?</div>
        <div class="build-share-choice-options">
          <button class="build-share-choice-btn" @click="chooseAnonymous">
            <div class="build-share-choice-icon"><i class="ph ph-user-circle-dashed"></i></div>
            <div class="build-share-choice-label">Compartilhar anonimamente</div>
            <div class="build-share-choice-desc">Gera um link sem criar conta. O link não fica associado ao seu perfil.</div>
          </button>
          <button class="build-share-choice-btn featured" @click="chooseCreateAccount">
            <div class="build-share-choice-icon"><i class="ph ph-user-plus"></i></div>
            <div class="build-share-choice-label">Criar conta gratuita</div>
            <div class="build-share-choice-desc">Salve builds no seu perfil, edite depois e acompanhe suas criações.</div>
          </button>
        </div>
      </div>
    </div>

    <!-- ── Salvar e compartilhar modal ── -->
    <div v-if="showSaveModal" class="modal-overlay" @click.self="showSaveModal = false">
      <div class="modal-box build-create-modal">
        <button class="build-modal-close" style="position:absolute;top:12px;right:14px" @click="showSaveModal = false">
          <i class="ph ph-x"></i>
        </button>
        <div class="build-create-icon"><i class="ph ph-share-network"></i></div>
        <div class="build-create-title">Salvar e compartilhar</div>
        <div class="build-create-sub">Dê um nome para identificar sua build.</div>
        <input
          v-model="saveBuildName"
          class="build-name-input"
          placeholder="Ex: Priest Full Crit..."
          maxlength="60"
          @keyup.enter="doSaveAndShare"
        />
        <div v-if="saveError" class="build-save-error">{{ saveError }}</div>
        <div class="build-create-actions" style="margin-top:16px">
          <button v-if="!savedShareUrl" class="build-btn-share" style="width:100%;justify-content:center" :disabled="shareLoading" @click="doSaveAndShare">
            <i v-if="shareLoading" class="ph ph-circle-notch ph-spin"></i>
            <i v-else class="ph ph-share-network"></i>
            {{ shareLoading ? 'Salvando...' : 'Salvar e compartilhar' }}
          </button>
          <a v-else :href="savedShareUrl" target="_blank" class="build-btn-share" style="width:100%;justify-content:center;text-decoration:none">
            <i class="ph ph-arrow-square-out"></i>
            Ver build
          </a>
        </div>
        <!-- Result: show copied link -->
        <div v-if="savedShareUrl" class="build-save-result">
          <i class="ph ph-check"></i> Link copiado!
          <a :href="savedShareUrl" target="_blank" class="build-save-url">{{ savedShareUrl }}</a>
        </div>
      </div>
    </div>

    <!-- ── "Criar minha build" modal ── -->
    <div v-if="showCreateModal" class="modal-overlay" @click.self="showCreateModal = false">
      <div class="modal-box build-create-modal">
        <button class="build-modal-close" style="position:absolute;top:12px;right:14px" @click="showCreateModal = false">
          <i class="ph ph-x"></i>
        </button>
        <div class="build-create-icon"><i class="ph ph-magic-wand"></i></div>
        <div class="build-create-title">Monte sua própria build</div>
        <div class="build-create-sub">
          Crie uma conta gratuita para montar, salvar e compartilhar suas builds do TBH.
        </div>
        <div class="build-create-actions">
          <button class="build-btn-share" style="width:100%;justify-content:center" @click="goToAuth('signup')">
            <i class="ph ph-user-plus"></i> Criar conta
          </button>
          <button class="build-btn-clear" style="width:100%;justify-content:center" @click="goToAuth('login')">
            <i class="ph ph-sign-in"></i> Já tenho conta
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, reactive, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBuildStore } from '@/stores/build.js'
import {
  BUILD_CLASS, BUILD_CLASS_GIF, BUILD_CLASS_PT, BUILD_SLOTS,
  BUILD_GRADE_COLOR, SOCKET_COLOR, SOCKET_ICON, SOCKET_PT,
  SV_STAT_PT_NAME, SV_STAT_SCALE, svFmtStat,
} from '@/utils/buildStats.js'
import BuildGuide from '@/components/BuildGuide.vue'
import { useAuthStore }    from '@/stores/auth.js'
import { useProfileStore } from '@/stores/profile.js'

const bs     = useBuildStore()
const route  = useRoute()
const router = useRouter()
const auth    = useAuthStore()
const ps      = useProfileStore()

// Read-only mode: URL has build params but user came via shared link
const isSharedView = computed(() => !!(route.query.h && route.query.shared === '1'))

const GRADES = ['COMMON','UNCOMMON','RARE','LEGENDARY','IMMORTAL','ARCANA','BEYOND','CELESTIAL','DIVINE','COSMIC']

function selectHeroClass(key) {
  if (bs.buildMode === 'solo') {
    bs.heroKey = key
    bs.saveToLS()
  } else {
    bs.setPartyHeroKey(bs.activePartyIdx, key)
  }
}

function isHeroTaken(key) {
  if (bs.buildMode !== 'party') return false
  return bs.party.some((m, i) => i !== bs.activePartyIdx && m.heroKey === key)
}

// ── Guide content ──────────────────────────────────────────────────────────
const guideContent    = ref('')
const guideYoutubeUrl = ref('')
watch(guideContent,    val => { try { localStorage.setItem('tbh_build_guide', val) } catch {} })
watch(guideYoutubeUrl, val => { try { localStorage.setItem('tbh_build_guide_yt', val) } catch {} })

// ── Toasts / confirms ──────────────────────────────────────────────────────
const shareToast           = ref(false)
const shareLoading         = ref(false)
const showShareChoiceModal = ref(false)
const showSaveModal        = ref(false)
const showCreateModal      = ref(false)
const saveBuildName   = ref('')
const saveError       = ref('')
const savedShareUrl   = ref('')
const confirmOpen     = ref(false)
const confirmMsg      = ref('')
let   _confirmCb      = null

function askConfirm(msg, cb) { confirmMsg.value = msg; _confirmCb = cb; confirmOpen.value = true }
function runConfirm()        { confirmOpen.value = false; _confirmCb?.() }
function confirmClear()      { askConfirm('Limpar toda a build?', () => bs.clearBuild()) }

async function shareLink() {
  if (shareLoading.value) return
  shareLoading.value = true
  // Add shared=1 so recipient sees read-only view
  const longUrl = bs.buildShareURL() + '&shared=1'
  let finalUrl = longUrl
  try {
    const r = await fetch('/api/shorten?url=' + encodeURIComponent(longUrl))
    const d = await r.json()
    if (d.short) finalUrl = d.short
  } catch {}
  shareLoading.value = false
  try { await navigator.clipboard.writeText(finalUrl) } catch { prompt('Copie o link:', finalUrl) }
  shareToast.value = true
  setTimeout(() => shareToast.value = false, 2500)
}

function goToAuth(mode) {
  showCreateModal.value = false
  router.push({ path: '/perfil', query: { tab: mode } })
}

function openSaveModal() {
  if (auth.currentUser) {
    // Already logged in — go straight to save
    if (!editingBuildId.value) saveBuildName.value = ''
    saveError.value     = ''
    savedShareUrl.value = ''
    showSaveModal.value = true
  } else {
    showShareChoiceModal.value = true
  }
}

function chooseAnonymous() {
  showShareChoiceModal.value = false
  saveBuildName.value = ''
  saveError.value     = ''
  savedShareUrl.value = ''
  showSaveModal.value = true
}

function chooseCreateAccount() {
  showShareChoiceModal.value = false
  router.push({ path: '/perfil', query: { tab: 'register' } })
}

async function doSaveAndShare() {
  if (!saveBuildName.value.trim()) { saveError.value = 'Digite um nome para a build.'; return }
  if (shareLoading.value) return
  saveError.value     = ''
  savedShareUrl.value = ''
  shareLoading.value  = true
  try {
    let id
    if (editingBuildId.value) {
      id = await bs.updateSharedBuild(editingBuildId.value, saveBuildName.value.trim(), guideContent.value, guideYoutubeUrl.value, auth.currentUser)
    } else {
      id = await bs.saveSharedBuild(saveBuildName.value.trim(), guideContent.value, guideYoutubeUrl.value, auth.currentUser)
    }
    const url = `${window.location.origin}/share/${id}`
    savedShareUrl.value = url
    try { await navigator.clipboard.writeText(url) } catch {}
    if (auth.currentUser?.uid) ps.loadUserBuilds(auth.currentUser.uid)
  } catch (e) {
    saveError.value = 'Erro ao salvar. Tente novamente.'
  }
  shareLoading.value = false
}

// ── Item picker ────────────────────────────────────────────────────────────
const itemPickerOpen  = ref(false)
const pickerSlot      = ref('')
const itemSearch      = ref('')
const gradeFilter     = ref(null)

const pickerSlotLabel = computed(() => BUILD_SLOTS.find(s => s[0] === pickerSlot.value)?.[1] || '')

const filteredPickerItems = computed(() => {
  if (!pickerSlot.value) return []
  const q = itemSearch.value.toLowerCase()
  return bs.itemsForSlot(pickerSlot.value).filter(item => {
    if (gradeFilter.value && item.grade !== gradeFilter.value) return false
    if (q && !item.name?.toLowerCase().includes(q)) return false
    return true
  })
})

function openItemPicker(slotId) {
  pickerSlot.value = slotId
  itemSearch.value = ''
  gradeFilter.value = null
  itemPickerOpen.value = true
}

function selectItem(key) {
  bs.setSlot(pickerSlot.value, key)
  itemPickerOpen.value = false
}

// ── Enchant picker ────────────────────────────────────────────────────────
const enchantPickerOpen   = ref(false)
const enchPickerSlot      = ref('')
const enchPickerType      = ref('')
const enchPickerIdx       = ref(0)
const enchSearch          = ref('')
const optionPickerEnchant = ref(null)

const filteredEnchants = computed(() => {
  const q = enchSearch.value.trim().toLowerCase()
  return bs.enchantsForSlot(enchPickerSlot.value, enchPickerType.value).filter(e => {
    if (!q) return true
    if (e.name?.toLowerCase().includes(q)) return true
    // Also search by stat names from options
    const opts = enchOptionsForSlot(e)
    return opts.some(opt => (SV_STAT_PT_NAME[opt.stat] || opt.stat || '').toLowerCase().includes(q))
  })
})

const currentEnchant = computed(() => {
  const eKey = `${enchPickerSlot.value}:${enchPickerType.value}:${enchPickerIdx.value}`
  return bs.activeEnchants[eKey] || null
})

function openEnchantPicker(slotId, socketType, idx) {
  enchPickerSlot.value      = slotId
  enchPickerType.value      = socketType
  enchPickerIdx.value       = idx
  enchSearch.value          = ''
  optionPickerEnchant.value = null
  enchantPickerOpen.value   = true
}

function selectEnchant(enchKey, optIdx = 0) {
  bs.setEnchant(enchPickerSlot.value, enchPickerType.value, enchPickerIdx.value, enchKey, optIdx)
  enchantPickerOpen.value = false
}

function clearEnchant() {
  bs.setEnchant(enchPickerSlot.value, enchPickerType.value, enchPickerIdx.value, null)
  enchantPickerOpen.value = false
}

function isEnchantSelected(enchKey, optIdx = 0) {
  const eKey = `${enchPickerSlot.value}:${enchPickerType.value}:${enchPickerIdx.value}`
  const cur  = bs.activeEnchants[eKey]
  if (!cur) return false
  if (cur.key !== enchKey) return false
  // For inscription, also check optIdx
  if (enchPickerType.value === 'inscription') return (cur.optIdx ?? 0) === optIdx
  return true
}

const SLOT_TYPE_MAP = { MAIN_WEAPON:'Weapon', SUB_WEAPON:'Weapon', HELMET:'Armor', ARMOR:'Armor', GLOVES:'Armor', BOOTS:'Armor', AMULET:'Accessory', EARING:'Accessory', RING:'Accessory', BRACER:'Accessory' }

// Get the options for an enchant filtered to the current slot type
function enchOptionsForSlot(enc) {
  const slotType = SLOT_TYPE_MAP[enchPickerSlot.value]
  const group = enc.groups?.find(g => g.slot === slotType) || enc.groups?.find(g => g.slot === 'All') || enc.groups?.[0]
  return group?.options || []
}

// Format a single enchant option value correctly using the same scale as computeHeroStats
function fmtStatRaw(stat, mod, raw) {
  if (raw == null) return '0'
  if (mod === 'ADDITIVE' || mod === 'MULTIPLICATIVE') {
    // addPct or mult increment: raw/1000 → display as %
    return (raw / 10).toFixed(1) + '%'
  }
  // FLAT: base += raw / scale; then svFmtStat
  const scale = SV_STAT_SCALE[stat] || 1
  return svFmtStat(stat, raw / scale)
}

function fmtEnchOption(opt) {
  if (!opt) return ''
  const label = SV_STAT_PT_NAME[opt.stat] || opt.stat
  const minFmt = fmtStatRaw(opt.stat, opt.mod, opt.min)
  const maxFmt = fmtStatRaw(opt.stat, opt.mod, opt.max)
  return `+${minFmt}~${maxFmt} ${label}`
}

function fmtEnchRange(opt) {
  if (!opt) return ''
  const minFmt = fmtStatRaw(opt.stat, opt.mod, opt.min)
  const maxFmt = fmtStatRaw(opt.stat, opt.mod, opt.max)
  return `${minFmt}–+${maxFmt}`
}

// ── Slot helpers ───────────────────────────────────────────────────────────
function itemNameForSlot(slotId) {
  const key  = bs.activeSlots[slotId]
  const item = bs.wikiByKey[key]
  return item?.namePtBr || item?.name || String(key)
}

function itemIconForSlot(slotId) {
  const key  = bs.activeSlots[slotId]
  const item = bs.wikiByKey[key]
  return item?.icon || null
}

function itemBaseStats(itemKey) {
  const item = bs.wikiByKey[itemKey]
  if (!item?.stats?.length) return []
  return item.stats.map(s => {
    const val = s.value / (SV_STAT_SCALE[s.stat] || 1)
    const label = SV_STAT_PT_NAME[s.stat] || s.stat
    return `${label}: ${svFmtStat(s.stat, val)}`
  })
}

function itemLevel(itemKey) {
  return bs.wikiByKey[itemKey]?.level ?? null
}

function gradeColor(slotId) {
  const key  = bs.activeSlots[slotId]
  const item = bs.wikiByKey[key]
  return BUILD_GRADE_COLOR[item?.grade] || 'var(--text)'
}

function slotSocketCount(slotId, socketType) {
  const key  = bs.activeSlots[slotId]
  const item = bs.wikiByKey[key]
  if (!item?.slots) return 0
  return item.slots[socketType] || 0
}

function hasSockets(slotId) {
  return ['decoration','engraving','inscription'].some(t => slotSocketCount(slotId, t) > 0)
}

function enchantIcon(enchKey) {
  return bs.enchantByKey[enchKey]?.icon || null
}

// ── Skill tree ─────────────────────────────────────────────────────────────
const skillTiers = computed(() => bs.skillData[String(bs.activeHeroKey)] || [])

function getTierPoints(ti) {
  const tier = skillTiers.value[ti]
  if (!tier) return 0
  return tier.nodes.reduce((sum, node) => sum + getNodeLevel(node.key), 0)
}

function isTierUnlocked(ti) {
  if (ti === 0) return true
  const tier = skillTiers.value[ti]
  if (!tier) return false
  const req = tier.groupReq || 0
  if (req === 0) return true
  let prevPoints = 0
  for (let i = 0; i < ti; i++) prevPoints += getTierPoints(i)
  return prevPoints >= req
}

function getNodeLevel(nodeKey) {
  return (bs.activeMember.skillLevels || {})[nodeKey] || 0
}

function incrementNode(node) {
  const cur = getNodeLevel(node.key)
  if (cur >= node.maxLevel) return
  bs.setSkillLevel(node.key, cur + 1)
}

function decrementNode(node) {
  const cur = getNodeLevel(node.key)
  if (cur <= 0) return
  bs.setSkillLevel(node.key, cur - 1)
}

function nodeTooltip(node) {
  if (node.type === 'ACTIVESKILL') {
    const sk = node.activeSkill
    return `${sk.namePtBr || sk.key} — Clique para nível, botão direito para reduzir`
  }
  const p = node.passive
  const mod = p.mod === 'ADDITIVE' ? '%' : ''
  const cur = getNodeLevel(node.key)
  return `${p.namePtBr} +${p.valuePerLevel}${mod}/nível (atual: ${cur}/${node.maxLevel}) — Clique p/ aumentar, dir. p/ reduzir`
}

const PASSIVE_FA = {
  AttackDamage:           'ph ph-sword',
  AttackSpeed:            'ph ph-lightning',
  CriticalChance:         'ph ph-crosshair',
  CriticalDamage:         'ph ph-fire-simple',
  MaxHP:                  'ph ph-heart',
  HPRecovery:             'ph ph-heartbeat',
  Defense:                'ph ph-shield',
  MagicResistance:        'ph ph-shield-checkered',
  MoveSpeed:              'ph ph-person-simple-run',
  SkillCooldown:          'ph ph-clock-counter-clockwise',
  SkillDamage:            'ph ph-magic-wand',
  FireDamagePercent:      'ph ph-fire',
  IceDamagePercent:       'ph ph-snowflake',
  LightningDamagePercent: 'ph ph-lightning',
  DarkDamagePercent:      'ph ph-moon',
  HolyDamagePercent:      'ph ph-sun',
  PoisonDamagePercent:    'ph ph-skull',
  Dodge:                  'ph ph-wind',
  PenetrationPercent:     'ph ph-target',
  LifeSteal:              'ph ph-drop',
  GoldGain:               'ph ph-coins',
  ExpGain:                'ph ph-star',
}

function passiveFA(stat) {
  return PASSIVE_FA[stat] || 'ph ph-dot-outline'
}

function onPassiveImgError(event) {
  const img = event.target
  img.style.display = 'none'
  const fa = img.nextElementSibling
  if (fa) fa.style.display = 'flex'
}

// ── Skill tooltip ──────────────────────────────────────────────────────────
const tooltip = reactive({ visible: false, x: 0, y: 0, name: '', typeLabel: '', typeClass: '', desc: '', cur: 0, max: 0, imgSrc: '' })

function showNodeTooltip(node, event) {
  const cur = getNodeLevel(node.key)
  if (node.type === 'ACTIVESKILL') {
    const sk = node.activeSkill
    const lvlInfo = sk.levels?.[Math.max(cur - 1, 0)]
    tooltip.name      = sk.namePtBr || sk.key
    tooltip.typeLabel = 'Ativa'
    tooltip.typeClass = 'active'
    tooltip.desc      = lvlInfo?.description || sk.levels?.[0]?.description || ''
    tooltip.imgSrc    = `/skills/${sk.icon}.png`
  } else {
    const p = node.passive
    const mod = p.mod === 'ADDITIVE' ? '%' : ''
    tooltip.name      = p.namePtBr || node.key
    tooltip.typeLabel = 'Passiva'
    tooltip.typeClass = 'passive'
    tooltip.desc      = `+${p.valuePerLevel}${mod} ${SV_STAT_PT_NAME[p.stat] || p.stat} por nível`
    tooltip.imgSrc    = `/passives/Passive_${p.stat}.png`
  }
  tooltip.cur     = cur
  tooltip.max     = node.maxLevel
  tooltip.visible = true
  placeTooltip(event)
}

function moveTooltip(event) { if (tooltip.visible) placeTooltip(event) }
function hideTooltip()       { tooltip.visible = false }

function placeTooltip(event) {
  const W = window.innerWidth, H = window.innerHeight
  let x = event.clientX + 14, y = event.clientY - 10
  if (x + 220 > W) x = event.clientX - 230
  if (y + 140 > H) y = event.clientY - 150
  tooltip.x = x
  tooltip.y = y
}

// ── Damage calculations ────────────────────────────────────────────────────
// AttackSpeed base value in the data is already "attacks per second * 100"
// after computeHeroStats divides by scale=100, result is attacks/sec directly
const dmgNormal = computed(() => bs.heroStats.AttackDamage || 0)
const dmgCrit   = computed(() => {
  const ad = bs.heroStats.AttackDamage || 0
  const cd = bs.heroStats.CriticalDamage || 1.5
  return ad * cd
})
const dmgAvg = computed(() => {
  const ad   = bs.heroStats.AttackDamage || 0
  const cc   = Math.min(bs.heroStats.CriticalChance || 0, 1)
  const cd   = bs.heroStats.CriticalDamage || 1.5
  return ad * (1 - cc) + ad * cd * cc
})
const atkPerSec = computed(() => {
  const spd = bs.heroStats.AttackSpeed || 0
  return spd > 0 ? spd.toFixed(2) : '—'
})
const dps = computed(() => {
  const spd = bs.heroStats.AttackSpeed || 0
  return dmgAvg.value * spd
})

function fmtDmg(v) { return Math.round(v).toLocaleString('pt-BR') }

// ── Mount ──────────────────────────────────────────────────────────────────
const editingBuildId = ref(null)

onMounted(async () => {
  await bs.loadData()
  if (route.query.load) {
    // Edit existing build from profile
    editingBuildId.value = route.query.load
    const data = await bs.loadSharedBuild(route.query.load)
    if (data) {
      guideContent.value    = data.guide        || ''
      guideYoutubeUrl.value = data.youtubeUrl   || ''
      saveBuildName.value   = data.name         || ''
    }
  } else if (route.query.h) {
    bs.loadFromURL(window.location.search)
  } else {
    bs.loadFromLS()
    const raw = localStorage.getItem('tbh_build_guide')
    if (raw) guideContent.value = raw
    const rawYt = localStorage.getItem('tbh_build_guide_yt')
    if (rawYt) guideYoutubeUrl.value = rawYt
  }
})
</script>
