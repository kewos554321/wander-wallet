"use client"

import { useEffect, useRef, useState } from "react"

// Measure a fixed footer so the scrollable body can reserve exactly enough
// space. Keeping this in one hook stops the two expense flows from guessing
// different spacer heights.
export function useMeasuredHeight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [height, setHeight] = useState(0)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const measure = () => {
      const next = element.getBoundingClientRect().height
      setHeight((previous) => (Math.abs(previous - next) > 0.5 ? next : previous))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, height }
}
