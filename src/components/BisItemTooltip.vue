<template>
  <Teleport to="body">
    <div
      v-if="item"
      class="bit-wrap"
      :style="{ top: pos.y + 'px', left: pos.x + 'px' }"
    >
      <!-- Header -->
      <div class="bit-head">
        <img
          v-if="item.icon"
          :src="`/icons/${item.icon}`"
          class="bit-icon"
          @error="$event.target.style.display='none'"
        />
        <div class="bit-head-info">
          <div class="bit-name">{{ item.namePtBr || item.name }}</div>
          <div class="bit-grade" :style="{ color: GRADE_COLOR[item.grade] }">
            {{ GRADE_PT[item.grade] || item.grade }}
          </div>
        </div>
      </div>

      <!-- Base stats -->
      <div v-if="baseStats.length" class="bit-section">
        <div v-for="s in baseStats" :key="s.stat + s.mod" class="bit-stat-row">
          <span class="bit-stat-name">{{ statLabel(s.stat) }}</span>
          <span class="bit-stat-val">{{ fmtStat(s) }}</span>
        </div>
      </div>

      <!-- Inherent stats -->
      <div v-if="inherentStats.length" class="bit-section">
        <div class="bit-section-label">Inherent Stats</div>
        <div v-for="s in inherentStats" :key="s.stat + s.mod" class="bit-stat-row bit-inherent">
          <span class="bit-stat-name">{{ statLabel(s.stat) }}</span>
          <span class="bit-stat-val">{{ fmtStat(s) }}</span>
        </div>
      </div>

      <!-- Slots -->
      <div v-if="hasSlots" class="bit-section bit-slots">
        <span v-if="item.slots?.decoration"  class="bit-slot-tag">{{ item.slots.decoration }} Deco</span>
        <span v-if="item.slots?.engraving"   class="bit-slot-tag">{{ item.slots.engraving }} Grav</span>
        <span v-if="item.slots?.inscription" class="bit-slot-tag">{{ item.slots.inscription }} Inscr</span>
      </div>

      <!-- Footer -->
      <div class="bit-footer">
        <span class="bit-lv">Requer Nv {{ item.level ?? '—' }}</span>
        <span v-if="item.gold" class="bit-gold">{{ item.gold.toLocaleString('pt-BR') }} <i class="ph ph-coins"></i></span>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  item: { type: Object, default: null },
  pos:  { type: Object, default: () => ({ x: 0, y: 0 }) },
})

const GRADE_COLOR = {
  COMMON: '#9a9ac0', UNCOMMON: '#40c070', RARE: '#5090ff',
  LEGENDARY: '#f0a500', IMMORTAL: '#e04040', ARCANA: '#c060ff',
  BEYOND: '#ff6030', CELESTIAL: '#40d0ff', DIVINE: '#ffe060', COSMIC: '#ffffff',
}
const GRADE_PT = {
  COMMON:'Comum', UNCOMMON:'Incomum', RARE:'Raro', LEGENDARY:'Lendário',
  IMMORTAL:'Imortal', ARCANA:'Arcana', BEYOND:'Beyond',
  CELESTIAL:'Celestial', DIVINE:'Divino', COSMIC:'Cósmico',
}

const STAT_PT = {
  AttackDamage: 'Dano de Ataque', AttackSpeed: 'Velocidade de Ataque',
  CriticalChance: 'Chance Crítica', CriticalDamage: 'Dano Crítico',
  MaxHp: 'HP Máximo', HpRegenPerSec: 'Reg. HP/s',
  Armor: 'Armadura', DamageReduction: 'Redução de Dano',
  DamageAbsorption: 'Absorção de Dano', BlockChance: 'Chance de Bloqueio',
  DodgeChance: 'Chance de Esquiva', AllElementalResistance: 'Resist. Elemental',
  HpLeech: 'Roubo de HP', MpLeech: 'Roubo de MP',
  AddHpPerHit: 'HP por Golpe', AddHpPerKill: 'HP por Abate',
  MovementSpeed: 'Velocidade de Mov.', CooldownReduction: 'Redução de CD',
  CastSpeed: 'Velocidade de Cast', SkillHealIncrease: 'Cura de Skill',
  SkillDurationIncrease: 'Duração de Skill', AreaOfEffect: 'Área de Efeito',
  Multistrike: 'Multi-golpe', AddAllSkillLevel: 'Nível de Skills',
  IncreaseExpAmount: 'Ganho de EXP',
}
function statLabel(key) {
  return STAT_PT[key] || key.replace(/([A-Z])/g, ' $1').trim()
}

function fmtStat(s) {
  const val = s.value ?? s.min ?? 0
  if ((s.mod || '') === 'MULTIPLICATIVE') return `+${(val / 10).toFixed(1)}%`
  return `+${val.toLocaleString('pt-BR')}`
}

const baseStats     = computed(() => props.item?.stats     || [])
const inherentStats = computed(() => props.item?.inherent  || [])
const hasSlots      = computed(() => {
  const sl = props.item?.slots
  return sl && (sl.decoration || sl.engraving || sl.inscription)
})
</script>
