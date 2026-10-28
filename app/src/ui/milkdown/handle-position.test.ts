import { describe, expect, it } from 'vitest'
import { handleOffset } from './handle-position'

describe('handleOffset', () => {
  it('steps over the list padding so the handle clears the bullet', () => {
    const { mainAxis } = handleOffset({
      gutter: 20,
      lineHeight: 23,
      handleHeight: 20,
    })
    expect(mainAxis).toBeGreaterThan(20)
  })

  it('leaves only the gap outside a list', () => {
    expect(handleOffset({ gutter: 0, lineHeight: 23, handleHeight: 20 }).mainAxis).toBe(4)
  })

  it('centres the handle on the first line, not on the block', () => {
    expect(handleOffset({ gutter: 0, lineHeight: 30, handleHeight: 20 }).crossAxis).toBe(
      5,
    )
  })

  it('drops the centring rather than the position when a measure is missing', () => {
    // `line-height: normal` reads back as NaN.
    const { mainAxis, crossAxis } = handleOffset({
      gutter: 20,
      lineHeight: Number.NaN,
      handleHeight: 20,
    })
    expect(mainAxis).toBe(24)
    expect(crossAxis).toBe(0)
  })
})
