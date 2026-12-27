import '@testing-library/jest-dom/vitest'

// Browser APIs jsdom does not have and Radix (switches, checkboxes, selects) needs.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => undefined
Element.prototype.hasPointerCapture ??= () => false
