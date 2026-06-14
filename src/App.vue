<template>
  <div class="container">
    <AppHeader />
    <NavTabs />
    <RouterView />
  </div>
</template>

<script setup>
import { watch } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import NavTabs from '@/components/NavTabs.vue'
import { useAuthStore }     from '@/stores/auth.js'
import { useTrackersStore } from '@/stores/trackers.js'

const auth     = useAuthStore()
const trackers = useTrackersStore()

watch(() => auth.currentUser, user => {
  if (user) {
    trackers.load()
    trackers.listenBoxDrops(user.uid)
  } else {
    trackers.stopListenBoxDrops()
  }
}, { immediate: true })
</script>
