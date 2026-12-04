import { test, expect } from 'vitest'
import { motionAllowed, pickSource, nextIndex, afterPageLoad, pauseWhenHidden, CROSSFADE_LEAD_SECONDS, MOBILE_QUERY, REDUCED_MOTION_QUERY } from '../src/lib/loop-video'

// The loops play everywhere except for visitors who asked for reduced
// motion. Phones get the lighter mobile file. The hero playlist walks the
// clips in order and wraps.

test('reduced motion is the only thing that turns the loops off', () => {
  expect(REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)')
  expect(motionAllowed({ matches: false })).toBe(true)
  expect(motionAllowed({ matches: true })).toBe(false)
})

test('phones get the mobile file when one exists, otherwise the main file', () => {
  expect(MOBILE_QUERY).toBe('(max-width: 640px)')
  const entry = { src: '/video/a.mp4', mobile: '/video/mobile/a.mp4' }
  expect(pickSource(entry, true)).toBe('/video/mobile/a.mp4')
  expect(pickSource(entry, false)).toBe('/video/a.mp4')
  expect(pickSource({ src: '/video/b.mp4' }, true)).toBe('/video/b.mp4')
})

test('the playlist advances in order and wraps to the start', () => {
  expect(nextIndex(0, 6)).toBe(1)
  expect(nextIndex(5, 6)).toBe(0)
  expect(nextIndex(0, 1)).toBe(0)
  expect(CROSSFADE_LEAD_SECONDS).toBeGreaterThan(0)
})

// PageSpeed pass, 2026-12-04: the video files are untouched. Data is saved by
// starting them after the page has loaded and stopping them out of view.

test('the loops wait for the page to finish loading', () => {
  let started = 0
  const listeners: Record<string, () => void> = {}
  const win = { addEventListener: (type: string, fn: () => void) => { listeners[type] = fn } }
  afterPageLoad(() => { started += 1 }, { readyState: 'interactive' }, win)
  expect(started).toBe(0)
  listeners.load()
  expect(started).toBe(1)
})

test('the loops start at once when the page has already loaded', () => {
  let started = 0
  afterPageLoad(() => { started += 1 }, { readyState: 'complete' }, { addEventListener: () => {} })
  expect(started).toBe(1)
})

test('the playlist pauses when scrolled out of view and resumes on return', () => {
  let report: (entries: { isIntersecting: boolean }[]) => void = () => {}
  class FakeObserver {
    constructor(callback: typeof report) { report = callback }
    observe() {}
  }
  const calls: string[] = []
  pauseWhenHidden({} as Element, () => calls.push('pause'), () => calls.push('play'), FakeObserver)
  report([{ isIntersecting: false }])
  report([{ isIntersecting: true }])
  expect(calls).toEqual(['pause', 'play'])
})

test('without observer support the playlist simply keeps playing', () => {
  const calls: string[] = []
  pauseWhenHidden({} as Element, () => calls.push('pause'), () => calls.push('play'), undefined)
  expect(calls).toEqual([])
})
