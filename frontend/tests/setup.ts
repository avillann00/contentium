import '@testing-library/jest-dom/vitest'

// jsdom's window.location doesn't support real navigation; make it a plain,
// reassignable object so tests can assert on `window.location.href` without
// jsdom's "Not implemented: navigation" error hanging the test worker.
Object.defineProperty(window, 'location', {
  value: { href: '' },
  writable: true,
  configurable: true,
})
