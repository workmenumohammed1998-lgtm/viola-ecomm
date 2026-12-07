type ModalErrorListener = (message: string) => void

const activeModalIds: string[] = []
const modalListeners = new Map<string, ModalErrorListener>()

/**
 * Registers an active modal instance so error notifications can be routed
 * directly inside the topmost open modal instead of a bottom-of-page toast.
 */
export function registerModal(id: string, onError: ModalErrorListener): () => void {
  activeModalIds.push(id)
  modalListeners.set(id, onError)

  return () => {
    modalListeners.delete(id)
    const idx = activeModalIds.lastIndexOf(id)
    if (idx !== -1) {
      activeModalIds.splice(idx, 1)
    }
  }
}

/**
 * Dispatches an error message to the topmost active modal if one is open.
 * Returns true if handled by an active modal, false otherwise.
 */
export function dispatchModalError(message: string): boolean {
  for (let i = activeModalIds.length - 1; i >= 0; i--) {
    const id = activeModalIds[i]
    const listener = modalListeners.get(id)
    if (listener) {
      listener(message)
      return true
    }
  }
  return false
}
