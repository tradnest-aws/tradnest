import { expect, test } from "bun:test"

import { storefrontMediaSrc } from "./media-src"

test("keeps /static filenames with spaces percent-encoded", () => {
  expect(
    storefrontMediaSrc(
      "http://13.51.107.76/static/1797945169294-images%20(1).jpg"
    )
  ).toBe("http://13.51.107.76/static/1797945169294-images%20(1).jpg")
  expect(
    storefrontMediaSrc(
      "http://13.51.107.76/static/1797945169294-images (1).jpg"
    )
  ).toBe("http://13.51.107.76/static/1797945169294-images%20(1).jpg")
})

test("falls back when the url is empty", () => {
  expect(storefrontMediaSrc("")).toBe("/images/placeholder.svg")
  expect(storefrontMediaSrc(null)).toBe("/images/placeholder.svg")
})
