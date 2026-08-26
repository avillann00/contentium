import '@testing-library/jest-dom/vitest'

// jsdom's window.location doesn't support real navigation; make it a plain,
// reassignable object so tests can assert on `window.location.href` without
// jsdom's "Not implemented: navigation" error hanging the test worker.
Object.defineProperty(window, 'location', {
  value: { href: '' },
  writable: true,
  configurable: true,
})

// jsdom does no real layout, so every element reports 0x0 — Recharts'
// ResponsiveContainer skips rendering its SVG entirely when it measures zero,
// and also expects a ResizeObserver to exist. Standard jsdom+Recharts fix.
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 400 })
Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, value: 140 })
Element.prototype.getBoundingClientRect = () => ({
  width: 400, height: 140, top: 0, left: 0, bottom: 140, right: 400, x: 0, y: 0, toJSON() {},
})
