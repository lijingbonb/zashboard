import { activeUuid } from '@/store/setup'
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

type RowKey = string | number
type Anchor = { key: RowKey; offset: number }
export type ReadingPosition = { top: number; anchors: Anchor[] }
export type ReadingList = {
  getVirtualRows: () => readonly { key: RowKey; start: number; end: number }[]
  getItemStartByKey: (key: RowKey) => number | undefined
}

export const createReadingPosition = (): ReadingPosition => ({ top: 0, anchors: [] })
const keys = () => reactive(new Set<string>())
export const CONNECTION_PAGE_SIZE = 24

// Keep only UI values and row identifiers for this app session, never the rows themselves.
const createState = () => ({
  dashboard: { position: createReadingPosition() },
  logs: {
    view: ref<'raw' | 'process'>('raw'),
    query: ref(''),
    expandedProcesses: keys(),
    collapsedMatches: keys(),
    manuallyUnfollowed: ref(false),
    pastLatest: ref(false),
    position: createReadingPosition(),
    session: -1,
  },
  connections: {
    view: ref<'raw' | 'policy'>('policy'),
    query: ref(''),
    expandedPolicies: keys(),
    collapsedMatches: keys(),
    rawLimit: ref(CONNECTION_PAGE_SIZE),
    policyLimits: reactive(new Map<string, number>()),
    position: createReadingPosition(),
  },
  rules: { query: ref(''), expanded: keys(), position: createReadingPosition() },
  settings: { position: createReadingPosition() },
  proxies: {
    view: ref<'groups' | 'providers'>('groups'),
    providerQuery: ref(''),
    expandedProviders: keys(),
    expandedGroup: ref<string | null>(null),
    // Reserved for the node grid inside the expanded group panel; not wired yet.
    nodes: createReadingPosition(),
    position: createReadingPosition(),
  },
})

const sessions = new Map<string, ReturnType<typeof createState>>()

export const useMobileReadingState = () => {
  const id = activeUuid.value
  let state = sessions.get(id)
  if (!state) {
    state = createState()
    sessions.set(id, state)
  }
  return state
}

type ReadingOptions = {
  // Resolves the shared page scroller exposed by MobileAppPage.
  root: () => HTMLElement | null
  lists: (root: HTMLElement) => (ReadingList | null)[]
  ready?: () => boolean
  followTarget?: (top: number) => number | undefined
  preferRow?: (key: RowKey) => boolean
  restored?: () => void
}

// Layout offsets ignore the page and panel entrance transforms.
const layoutTop = (element: HTMLElement | null) => {
  let top = 0
  while (element) {
    top += element.offsetTop
    element = element.offsetParent as HTMLElement | null
  }
  return top
}

export const elementReadingList = (root: HTMLElement, attribute: string): ReadingList => {
  const elements = () => Array.from(root.querySelectorAll<HTMLElement>(`[${attribute}]`))
  const origin = layoutTop(root)
  return {
    getVirtualRows: () =>
      elements().map((el) => {
        const start = layoutTop(el) - origin
        return { key: el.getAttribute(attribute)!, start, end: start + el.offsetHeight }
      }),
    getItemStartByKey: (key) => {
      const element = elements().find((el) => el.getAttribute(attribute) === key)
      return element ? layoutTop(element) - origin : undefined
    },
  }
}

export const useMobileReadingPosition = (saved: ReadingPosition, options: ReadingOptions) => {
  const restoring = ref(saved.top > 0 || saved.anchors.length > 0 || !!options.restored)
  let scroller: HTMLElement | null = null
  let frame = 0
  let stopWaiting: (() => void) | undefined
  let events: AbortController | undefined

  const cancel = () => {
    restoring.value = false
    cancelAnimationFrame(frame)
    stopWaiting?.()
    events?.abort()
  }

  const target = (root: HTMLElement) => {
    const following = options.followTarget?.(saved.top)
    if (following !== undefined) return following
    const lists = options.lists(root)
    for (const anchor of saved.anchors) {
      for (const list of lists) {
        const start = list?.getItemStartByKey(anchor.key)
        if (start !== undefined) return start - anchor.offset
      }
    }
    return saved.top
  }

  onMounted(() => {
    scroller = options.root()
    if (!scroller || !restoring.value) return
    const root = scroller
    events = new AbortController()
    for (const event of ['pointerdown', 'touchstart', 'wheel', 'keydown']) {
      root.addEventListener(event, cancel, { passive: true, capture: true, signal: events.signal })
    }

    // Virtual rows may be measured several frames after the initial estimated scroll.
    let frames = 0
    let stable = 0
    const restore = () => {
      if (!restoring.value) return
      const top = Math.max(0, Math.min(target(root), root.scrollHeight - root.clientHeight))
      if (Math.abs(root.scrollTop - top) > 1) {
        root.scrollTop = top
        stable = 0
      } else {
        stable++
      }
      if (++frames < 16 && stable < 4) {
        frame = requestAnimationFrame(restore)
      } else {
        cancel()
        options.restored?.()
      }
    }
    stopWaiting = watch(
      options.ready ?? (() => options.lists(root).some(Boolean)),
      (available) => {
        cancelAnimationFrame(frame)
        if (available) frame = requestAnimationFrame(restore)
      },
      { immediate: true, flush: 'post' },
    )
  })

  onBeforeUnmount(() => {
    // A second tab switch may interrupt the first restore before data even arrives.
    if (scroller && !restoring.value) {
      const top = scroller.scrollTop
      const bottom = top + scroller.clientHeight
      saved.top = top
      saved.anchors = []
      const prefer = options.preferRow
      // At top 0 the newest raw logs are pinned by the list itself; anchors there
      // would compensate for prepended rows and push a following reader down.
      if (top > 0 && options.followTarget?.(top) === undefined) {
        for (const list of options.lists(scroller)) {
          if (!list) continue
          for (const row of list.getVirtualRows()) {
            if (row.end <= top || row.start >= bottom) continue
            saved.anchors.push({ key: row.key, offset: row.start - top })
          }
        }
        // A process header may stay put while new logs push its children down.
        if (prefer) saved.anchors.sort((a, b) => Number(prefer(b.key)) - Number(prefer(a.key)))
        saved.anchors.length = Math.min(4, saved.anchors.length)
      }
    }
    cancel()
    scroller = null
  })
  return { restoring, cancel }
}
