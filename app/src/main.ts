import { createApp } from 'vue'
import App from './App.vue'
import CaptureApp from './CaptureApp.vue'
import './style.css'

// Les deux fenêtres partagent le même bundle : le paramètre d'URL décide
// laquelle des deux applications monter.
const fenetre = new URLSearchParams(location.search).get('fenetre')

createApp(fenetre === 'capture' ? CaptureApp : App).mount('#app')
