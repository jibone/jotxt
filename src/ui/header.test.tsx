import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { APP_VERSION } from "../logic/version"
import { Header } from "./header"

const WIDTH = 80
const BADGE = `(v${APP_VERSION})`

describe("Header", () => {
  test("renders the app badge and the right placeholder", async () => {
    const setup = await testRender(() => <Header />, {
      width: WIDTH,
      height: 4,
    })
    try {
      const frame = await setup.waitForFrame((value) => value.includes("jotxt"))
      const row = frame.split("\n")[0]
      expect(row?.startsWith(` jotxt ${BADGE}`)).toBe(true)
      expect(row?.endsWith(". ")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("renders a custom right section passed via props", async () => {
    const setup = await testRender(() => <Header right="Custom right" />, {
      width: WIDTH,
      height: 4,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Custom right"),
      )
      const row = frame.split("\n")[0]
      expect(row?.startsWith(` jotxt ${BADGE}`)).toBe(true)
      expect(row?.endsWith("Custom right ")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })
})
