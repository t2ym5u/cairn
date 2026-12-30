/// <reference types="vite/client" />

declare module '*.md?raw' {
  const content: string
  export default content
}

declare module '*.svg?raw' {
  const content: string
  export default content
}

/** From `package.json`, at build time — see `vite.config.ts`. */
declare const __APP_VERSION__: string
