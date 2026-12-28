import { defineAsyncComponent } from 'vue'

// Sortable installs a blocking document touchmove listener on import, even
// when every drag-and-drop dialog is closed. Load it on first use instead.
export default defineAsyncComponent(() => import('vuedraggable'))
