import { useEffect } from 'react'

/**
 * Adds a subtle scroll-reveal to any element carrying `data-reveal`.
 *
 * The observer is re-attached when React swaps DOM nodes (for example after
 * async catalogue updates) and a short fallback timer guarantees that content
 * is never left invisible if the observer misses an element.
 */
export function useScrollReveal() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const revealAll = () => {
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach(node => {
        node.classList.add('is-visible')
      })
    }

    if (reduced || !('IntersectionObserver' in window)) {
      revealAll()
      return
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })

    const seen = new WeakSet<Element>()
    const scan = () => {
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach(node => {
        if (node.classList.contains('is-visible') || seen.has(node)) return
        seen.add(node)
        observer.observe(node)
      })
    }

    scan()

    const mutations = new MutationObserver(scan)
    mutations.observe(document.body, { childList: true, subtree: true })

    // Failsafe: content must never stay hidden because of a missed observer event.
    const failsafe = window.setTimeout(revealAll, 2600)

    return () => {
      observer.disconnect()
      mutations.disconnect()
      window.clearTimeout(failsafe)
    }
  }, [])
}
