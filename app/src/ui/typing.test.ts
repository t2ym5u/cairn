/**
 * @vitest-environment jsdom
 *
 * Who owns ⌘[ and ⌘← — the window, or whoever has the caret.
 */
import { describe, expect, it } from 'vitest'
import { isTyping, windowShortcutApplies } from './typing'

/** Builds a fragment from HTML and hands back the element asked for. */
function inside(html: string, selector: string): Element {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.append(root)
  return root.querySelector(selector)!
}

describe('isTyping', () => {
  it('says no outside any field', () => {
    expect(isTyping(inside('<button>go</button>', 'button'))).toBe(false)
    expect(isTyping(inside('<p>text</p>', 'p'))).toBe(false)
    expect(isTyping(null)).toBe(false)
  })

  it('says yes in a text field and a text area', () => {
    expect(isTyping(inside('<input type="text">', 'input'))).toBe(true)
    expect(isTyping(inside('<input type="search">', 'input'))).toBe(true)
    // No `type` at all is a text input, which is how most of ours are written.
    expect(isTyping(inside('<input>', 'input'))).toBe(true)
    expect(isTyping(inside('<textarea></textarea>', 'textarea'))).toBe(true)
  })

  /** A tick box takes no caret, and ⌘← there means nothing to protect. */
  it('says no for the inputs one does not type into', () => {
    for (const type of ['checkbox', 'radio', 'range', 'button', 'file', 'color']) {
      expect({ [type]: isTyping(inside(`<input type="${type}">`, 'input')) }).toEqual({
        [type]: false,
      })
    }
  })

  /**
   * The two editors. The event is raised on the node holding the caret — a
   * line, a paragraph — not on the editable host, so the answer has to come
   * from the ancestors.
   */
  it('says yes anywhere inside a rich editor', () => {
    const cm = inside(
      '<div class="cm-content" contenteditable="true"><div class="cm-line">x</div></div>',
      '.cm-line',
    )
    expect(isTyping(cm)).toBe(true)

    const prose = inside(
      '<div class="ProseMirror" contenteditable="true"><ul><li><p>x</p></li></ul></div>',
      'p',
    )
    expect(isTyping(prose)).toBe(true)
  })

  it('says no inside an editor switched off', () => {
    const read = inside('<div contenteditable="false"><p>x</p></div>', 'p')
    expect(isTyping(read)).toBe(false)
  })
})

describe('windowShortcutApplies', () => {
  const field = () => inside('<input type="text">', 'input')
  const editor = () => inside('<div contenteditable="true"><p>x</p></div>', 'p')

  /** The four that both editors and the system claim. */
  it('gives the shared keys back to whoever has the caret', () => {
    for (const key of ['[', ']', 'ArrowLeft', 'ArrowRight']) {
      expect({ [key]: windowShortcutApplies(key, field()) }).toEqual({ [key]: false })
      expect({ [key]: windowShortcutApplies(key, editor()) }).toEqual({ [key]: false })
    }
  })

  it('keeps them for the window everywhere else', () => {
    for (const key of ['[', ']', 'ArrowLeft', 'ArrowRight'])
      expect({ [key]: windowShortcutApplies(key, document.body) }).toEqual({
        [key]: true,
      })
  })

  /**
   * The palette is most wanted from inside a note, and no editor binds these
   * — so they fire wherever the caret sits.
   */
  it('keeps the panel and the palette working while one types', () => {
    for (const key of ['\\', 'k', 'o']) {
      expect({ [key]: windowShortcutApplies(key, field()) }).toEqual({ [key]: true })
      expect({ [key]: windowShortcutApplies(key, editor()) }).toEqual({ [key]: true })
    }
  })
})
