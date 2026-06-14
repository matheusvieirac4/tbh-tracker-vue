import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/',          redirect: '/farm' },
  { path: '/farm',      component: () => import('@/views/FarmTracker.vue'),       name: 'farm' },
  { path: '/session',   component: () => import('@/views/LiveSession.vue'),       name: 'session' },
  { path: '/build',     component: () => import('@/views/BuildList.vue'),          name: 'build' },
  { path: '/build/new', component: () => import('@/views/BuildCrafter.vue'),      name: 'build-new' },
  { path: '/wiki',      component: () => import('@/views/WikiView.vue'),          name: 'wiki' },
  { path: '/farming',   component: () => import('@/views/FarmingOptimizer.vue'),  name: 'farming' },
  { path: '/scanner',   component: () => import('@/views/Scanner.vue'),           name: 'scanner' },
  { path: '/cubo',      component: () => import('@/views/CubeTracker.vue'),       name: 'cubo' },
  { path: '/mecanicas', component: () => import('@/views/Mecanicas.vue'),         name: 'mecanicas' },
  { path: '/stage',     component: () => import('@/views/StageView.vue'),         name: 'stage' },
  { path: '/perfil',    component: () => import('@/views/Profile.vue'),           name: 'perfil' },
  { path: '/bis',       component: () => import('@/views/BisView.vue'),           name: 'bis' },
  { path: '/share/:id', component: () => import('@/views/SharedBuild.vue'),       name: 'share' },
]

export default createRouter({
  history: createWebHistory(),
  routes,
})
