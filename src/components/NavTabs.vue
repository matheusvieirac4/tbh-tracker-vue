<template>
  <div class="tab-menu">
    <nav class="tab-nav">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.route"
        :to="tab.route"
        custom
        v-slot="{ isActive, navigate }"
      >
        <button
          class="tab-btn"
          :class="{ active: isActive }"
          @click="navigate"
        >
          <i :class="tab.icon"></i>
          {{ tab.label }}
        </button>
      </RouterLink>
    </nav>
  </div>
</template>

<script setup>
const tabs = [
  { route: '/farm',      label: 'Farm',      icon: 'fa-solid fa-box' },
  { route: '/session',   label: 'Sessão',    icon: 'fa-solid fa-chart-line' },
  { route: '/build',     label: 'Builds',    icon: 'fa-solid fa-shield-halved' },
  { route: '/wiki',      label: 'Wiki',      icon: 'fa-solid fa-book' },
  { route: '/farming',   label: 'Farming',   icon: 'fa-solid fa-map' },
  { route: '/scanner',   label: 'Scanner',   icon: 'fa-solid fa-camera' },
  { route: '/stage',     label: 'Stage',     icon: 'fa-solid fa-location-crosshairs' },
  { route: '/perfil',    label: 'Perfil',    icon: 'fa-solid fa-user' },
]
</script>
