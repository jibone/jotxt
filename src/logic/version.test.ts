import { describe, expect, test } from "bun:test"
import { APP_VERSION, versionLabel } from "./version"

describe("versionLabel", () => {
  test("prefixes the version with v", () => {
    expect(versionLabel("1.2.3")).toBe("v1.2.3")
  })

  test("defaults to the app version", () => {
    expect(versionLabel()).toBe(`v${APP_VERSION}`)
  })
})
