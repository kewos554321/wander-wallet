"use client"

import { useSyncExternalStore } from "react"

const subscribe = () => () => {}

/**
 * Renders the current year only on the client.
 *
 * Pages are statically prerendered, so calling `new Date().getFullYear()`
 * during render bakes the build year into the HTML. Once the year changes, the
 * client renders a different value than the prerendered HTML and React reports
 * a hydration mismatch (#418). `useSyncExternalStore` keeps the server snapshot
 * empty, so hydration always matches, then reads the real year on the client.
 */
export function CopyrightYear() {
  const year = useSyncExternalStore(
    subscribe,
    () => new Date().getFullYear(),
    () => null
  )

  return <>{year}</>
}
