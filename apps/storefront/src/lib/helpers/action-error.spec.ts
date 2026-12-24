import { test, expect } from 'bun:test'

import { serializeActionError } from './action-error'

test('uses Error.message', () => {
  expect(serializeActionError(new Error('cart complete failed'))).toEqual({
    message: 'cart complete failed'
  })
})

test('uses nested HTTP response message', () => {
  expect(
    serializeActionError({
      response: { data: { message: 'No shipping method selected' } }
    })
  ).toEqual({ message: 'No shipping method selected' })
})

test('never returns an Error object', () => {
  const serialized = serializeActionError(new TypeError('so.seller is undefined'))
  expect(serialized).toEqual({ message: 'so.seller is undefined' })
  expect(JSON.parse(JSON.stringify(serialized))).toEqual(serialized)
})
