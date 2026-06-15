import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router/index.js'
import App from './App.vue'

// Icons
import '@phosphor-icons/web/src/regular/style.css'

// Design system styles
import './assets/styles/variables.css'
import './assets/styles/base.css'
import './assets/styles/components.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)
app.mount('#app')

// Inicializa Firebase Auth listener após o mount
import('@/stores/auth.js').then(({ useAuthStore }) => {
  useAuthStore().init()
})
