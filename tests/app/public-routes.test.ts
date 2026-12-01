import { describe, it, expect, vi } from "vitest"

vi.mock("@/lib/liff", () => ({
  initLiff: vi.fn(),
  getProfile: vi.fn(),
  isLoggedIn: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  getAccessToken: vi.fn(),
  isSendMessagesAvailable: vi.fn(),
}))

import { PUBLIC_PREFIXES } from "@/components/auth/liff-provider"
import { NO_INDEX_METADATA } from "@/lib/seo/metadata"

it("treats the guide area as public so crawlers see content instead of a login screen", () => {
  expect(PUBLIC_PREFIXES).toContain("/guide")
})

it("marks design previews as noindex", () => {
  expect(NO_INDEX_METADATA.robots).toEqual({ index: false, follow: false })
})
