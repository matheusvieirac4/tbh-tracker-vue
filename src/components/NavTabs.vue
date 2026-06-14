<template>
  <nav class="app-nav">
    <RouterLink
      v-for="tab in mainTabs"
      :key="tab.route"
      :to="tab.route"
      custom
      v-slot="{ isActive, navigate }"
    >
      <button class="nav-btn" :class="{ active: isActive }" @click="navigate">
        <i :class="tab.icon"></i>
        {{ tab.label }}
      </button>
    </RouterLink>

    <div class="nav-spacer"></div>
    <div class="nav-divider"></div>

    <RouterLink to="/perfil" custom v-slot="{ isActive, navigate }">
      <button class="nav-btn" :class="{ active: isActive }" @click="navigate">
        <i class="ph ph-user"></i>
        Perfil
      </button>
    </RouterLink>
  </nav>
</template>

<script setup>
const mainTabs = [
  { route: '/farm',    label: 'Tracker', icon: 'ph ph-cube' },
  { route: '/session', label: 'Sessão',  icon: 'ph ph-chart-line' },
  { route: '/build',   label: 'Builds',  icon: 'ph ph-shield-checkered' },
  { route: '/wiki',    label: 'Wiki',    icon: 'ph ph-book-open' },
  { route: '/farming', label: 'Farming', icon: 'ph ph-map-trifold' },
  { route: '/scanner', label: 'Scanner', icon: 'ph ph-camera' },
  { route: '/cubo',    label: 'Cubo',    icon: 'ph ph-flask' },
  { route: '/bis',     label: 'BIS',     icon: 'ph ph-trophy' },
  { route: '/stage',   label: 'Stage',   icon: 'ph ph-crosshair' },
]
</script>
