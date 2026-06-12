<template>
  <div class="container">
    <AppHeader />
    <NavTabs />
    <RouterView />
  </div>
</template>

<script setup>
import AppHeader from '@/components/AppHeader.vue'
import NavTabs from '@/components/NavTabs.vue'
</script>
