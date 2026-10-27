import { createApp } from 'vue'
import App from './App.vue'
import CaptureApp from './CaptureApp.vue'
import './style.css'

// Both windows share the same bundle: the URL parameter decides which of the
// two applications to mount.
const window = new URLSearchParams(location.search).get('window')

createApp(window === 'capture' ? CaptureApp : App).mount('#app')
