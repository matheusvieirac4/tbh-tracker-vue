<template>
  <div class="tab-panel active">
    <div class="wiki-tab-container">

      <!-- Loading state -->
      <div v-if="wiki.loading" class="wiki-loading-state">
        <i class="fa-solid fa-circle-notch"></i>
        Loading wiki data...
      </div>

      <!-- Error state -->
      <div v-else-if="wiki.loadError" class="wiki-loading-state">
        <i class="fa-solid fa-triangle-exclamation" style="color:var(--accent);animation:none"></i>
        Failed to load wiki_data.json
      </div>

      <!-- Content -->
      <template v-else-if="wiki.loaded">
        <div class="wiki-filters">
          <!-- Search -->
          <input
            class="wiki-search"
            type="text"
            placeholder="Search items..."
            :value="wiki.search"
            @input="wiki.setSearch($event.target.value)"
          />

          <!-- Grade select -->
          <select class="wiki-select" :value="wiki.grade" @change="wiki.setGrade($event.target.value)">
            <option value="">All Grades</option>
            <option value="COMMON">Common</option>
            <option value="UNCOMMON">Uncommon</option>
            <option value="RARE">Rare</option>
            <option value="LEGENDARY">Legendary</option>
            <option value="IMMORTAL">Immortal</option>
            <option value="ARCANA">Arcana</option>
            <option value="BEYOND">Beyond</option>
            <option value="CELESTIAL">Celestial</option>
            <option value="DIVINE">Divine</option>
            <option value="COSMIC">Cosmic</option>
          </select>

          <!-- Type filter buttons -->
          <div class="wiki-filter-group">
            <button
              v-for="t in typeOptions"
              :key="t.value"
              class="wiki-filter-btn"
              :class="{ active: wiki.typeFilter === t.value }"
              @click="wiki.setType(t.value)"
            >{{ t.label }}</button>
          </div>

          <!-- Stat select -->
          <select class="wiki-select" :value="wiki.statFilter" @change="wiki.setStatFilter($event.target.value)">
            <option value="">All Stats</option>
            <option v-for="s in statOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>

          <!-- Gear type select (only for GEAR filter) -->
          <select
            v-if="wiki.typeFilter === 'GEAR'"
            class="wiki-select"
            :value="wiki.gearType"
            @change="wiki.setGearType($event.target.value)"
          >
            <option value="">All Types</option>
            <option value="SWORD">Sword</option>
            <option value="BOW">Bow</option>
            <option value="STAFF">Staff</option>
            <option value="AXE">Axe</option>
            <option value="SHIELD">Shield</option>
            <option value="HELMET">Helmet</option>
            <option value="ARMOR">Armor</option>
            <option value="GLOVES">Gloves</option>
            <option value="BOOTS">Boots</option>
            <option value="AMULET">Amulet</option>
            <option value="EARING">Earing</option>
            <option value="RING">Ring</option>
            <option value="BRACER">Bracer</option>
          </select>
        </div>

        <div class="wiki-results-count">
          {{ wiki.filtered.length }} item{{ wiki.filtered.length !== 1 ? 's' : '' }}
        </div>

        <div class="wiki-grid">
          <WikiItemCard v-for="item in wiki.currentPage" :key="item.id || item.name" :item="item" />
        </div>

        <div v-if="wiki.hasMore" class="wiki-load-more-wrap">
          <button class="btn-wiki-load-more" @click="wiki.loadMore()">
            Load more ({{ wiki.remaining }} remaining)
          </button>
        </div>
      </template>

    </div>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useWikiStore } from '@/stores/wiki.js'
import WikiItemCard from '@/components/WikiItemCard.vue'

const wiki = useWikiStore()

onMounted(() => wiki.load())

const typeOptions = [
  { value: '',         label: 'All' },
  { value: 'GEAR',     label: 'Gear' },
  { value: 'MATERIAL', label: 'Material' },
  { value: 'BOX',      label: 'Box' },
]

const statOptions = [
  { value: 'AttackDamage',            label: 'Attack Damage' },
  { value: 'AttackSpeed',             label: 'Attack Speed' },
  { value: 'CriticalChance',          label: 'Critical Chance' },
  { value: 'CriticalDamage',          label: 'Critical Damage' },
  { value: 'MaxHp',                   label: 'Max HP' },
  { value: 'HpRegenPerSec',           label: 'HP Regen per Sec' },
  { value: 'HpLeech',                 label: 'HP Leech' },
  { value: 'AddHpPerHit',             label: 'Add HP per Hit' },
  { value: 'AddHpPerKill',            label: 'Add HP per Kill' },
  { value: 'Armor',                   label: 'Armor' },
  { value: 'BlockChance',             label: 'Block Chance' },
  { value: 'DodgeChance',             label: 'Dodge Chance' },
  { value: 'DamageReduction',         label: 'Damage Reduction' },
  { value: 'DamageAbsorption',        label: 'Damage Absorption' },
  { value: 'CooldownReduction',       label: 'Cooldown Reduction' },
  { value: 'CastSpeed',               label: 'Cast Speed' },
  { value: 'MovementSpeed',           label: 'Movement Speed' },
  { value: 'FireDamagePercent',       label: 'Fire Damage' },
  { value: 'ColdDamagePercent',       label: 'Cold Damage' },
  { value: 'LightningDamagePercent',  label: 'Lightning Damage' },
  { value: 'PhysicalDamagePercent',   label: 'Physical Damage' },
  { value: 'FireResistance',          label: 'Fire Resistance' },
  { value: 'ColdResistance',          label: 'Cold Resistance' },
  { value: 'LightningResistance',     label: 'Lightning Resistance' },
  { value: 'ChaosResistance',         label: 'Chaos Resistance' },
  { value: 'AllElementalResistance',  label: 'All Elemental Resistance' },
  { value: 'IncreaseMeleeDamage',     label: 'Melee Damage' },
  { value: 'IncreaseProjectileDamage',label: 'Projectile Damage' },
  { value: 'IncreaseSummonDamage',    label: 'Summon Damage' },
  { value: 'IncreaseAreaOfEffectDamage', label: 'AoE Damage' },
  { value: 'AreaOfEffect',            label: 'Area of Effect' },
  { value: 'ProjectileCount',         label: 'Projectile Count' },
  { value: 'Multistrike',             label: 'Multistrike' },
  { value: 'SkillDurationIncrease',   label: 'Skill Duration' },
  { value: 'SkillHealIncrease',       label: 'Skill Heal' },
  { value: 'SkillRangeExpansion',     label: 'Skill Range' },
  { value: 'AddAllSkillLevel',        label: 'All Skill Level' },
  { value: 'IncreaseExpAmount',       label: 'EXP Bonus' },
  { value: 'BaseAttackCountReduction',label: 'Attack Count Reduction' },
]
</script>
