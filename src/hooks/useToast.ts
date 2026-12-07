import { useState, useCallback } from 'react'
import type { Toast, ToastType } from '../types'
import { dispatchModalError } from '../utils/modalErrorBus'

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([])

  const show = useCallback((message: string, type: ToastType = 'success') => {
    if (type === 'error' && dispatchModalError(message)) {
      return
    }
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    let added = false
    setToasts(prev => {
      if (prev.some(t => t.message === message && t.type === type)) {
        return prev
      }
      added = true
      return [...prev, { id, message, type }]
    })
    setTimeout(() => {
      if (added) setToasts(prev => prev.filter(t => t.id !== id))
    }, 3200)
  }, [])

  const dismiss = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  return { toasts, show, dismiss }
}
