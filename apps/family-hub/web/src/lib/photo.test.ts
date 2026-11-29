// Scaling of photos before upload.
import { describe, expect, it } from 'vitest'
import { fitWithin } from './photo.ts'

describe('fitWithin', () => {
  it('scales the longest edge down to the maximum and keeps the ratio', () => {
    expect(fitWithin(4000, 3000, 2500)).toEqual({ width: 2500, height: 1875 })
    expect(fitWithin(3024, 4032, 2500)).toEqual({ width: 1875, height: 2500 })
  })

  it('never scales up', () => {
    expect(fitWithin(800, 600, 2500)).toEqual({ width: 800, height: 600 })
  })
})
