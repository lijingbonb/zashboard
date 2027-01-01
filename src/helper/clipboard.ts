// Clipboard API with a legacy fallback for non-secure mobile webviews.
// The fallback textarea is mounted inside the open modal so Reka's focus trap
// does not pull focus back while the copy command runs.
export const copyText = async (text: string): Promise<boolean> => {
  if (!text) return false

  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Permission or focus can reject the async API; fall through to execCommand.
  }

  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const container =
    document.querySelector<HTMLElement>('[role="dialog"][data-state="open"]') ?? document.body
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.setAttribute('aria-hidden', 'true')
  area.setAttribute('data-copy-helper', '')
  area.style.position = 'fixed'
  area.style.top = '-9999px'
  area.style.left = '-9999px'
  area.style.opacity = '0'

  try {
    container.appendChild(area)
    area.focus()
    area.select()
    area.setSelectionRange(0, text.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
    // Return focus to the control that initiated the copy.
    if (previousFocus && previousFocus.isConnected) {
      try {
        previousFocus.focus({ preventScroll: true })
      } catch {
        previousFocus.focus()
      }
    }
  }
}
