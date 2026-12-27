import { newUuid } from './uuid'

it('makes different v4 UUIDs, also without crypto.randomUUID', () => {
  const v4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
  expect(newUuid()).toMatch(v4)
  const original = crypto.randomUUID
  Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true, writable: true })
  try {
    const made = [newUuid(), newUuid()]
    for (const id of made) expect(id).toMatch(v4)
    expect(made[0]).not.toBe(made[1])
  } finally {
    Object.defineProperty(crypto, 'randomUUID', { value: original, configurable: true, writable: true })
  }
})
