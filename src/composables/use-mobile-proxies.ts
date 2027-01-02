import { fetchProxies, proxyMap } from '@/assembly/proxies'
import { notifyRequestError } from '@/helper/request-error'
import { disableProxiesPageTextSelect } from '@/store/settings'
import { activeBackend } from '@/store/setup'
import { computed, onMounted, ref, watch } from 'vue'

type ProviderOperation = {
  action: 'update' | 'check' | 'test'
  providers: Set<string>
  node?: string
  batch: boolean
}

// A drag across a label can end with a click on the card or node button.
const guardTextSelection = (event: MouseEvent) => {
  if (disableProxiesPageTextSelect.value || !event.detail || !(event.target instanceof Node)) return
  const selection = window.getSelection()
  if (selection && !selection.isCollapsed && selection.containsNode(event.target, true)) {
    event.stopPropagation()
  }
}

export const useMobileProxies = () => {
  const proxySettingsOpen = ref(false)
  const selectionClass = computed(() =>
    disableProxiesPageTextSelect.value ? 'select-none' : 'zd-proxies-selectable',
  )
  const refreshing = ref(false)
  const loadError = ref(false)
  // Keep the operation alive when the provider panel slides out and unmounts.
  const pendingProvider = ref<ProviderOperation>()
  const busy = computed(() => refreshing.value || !!pendingProvider.value)

  const refreshProxies = async () => {
    if (refreshing.value || !activeBackend.value) return
    refreshing.value = true
    try {
      await fetchProxies()
      loadError.value = false
    } catch (error) {
      loadError.value = true
      notifyRequestError(error)
    } finally {
      refreshing.value = false
    }
  }

  // A background sync also replaces both the groups and the providers.
  watch(proxyMap, () => {
    loadError.value = false
  })
  onMounted(refreshProxies)

  return {
    refreshProxies,
    refreshing,
    pendingProvider,
    busy,
    loadError,
    proxySettingsOpen,
    selectionClass,
    guardTextSelection,
  }
}
