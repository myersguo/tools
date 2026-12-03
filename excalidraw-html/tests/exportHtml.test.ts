import { describe, expect, it } from 'vitest'
import { createDeck, insertSlide, parseDeck, updateSlide } from '../src/core/deck'
import { buildDeckHtml, extractDeckJsonFromHtml, jsonForScript } from '../src/core/exportHtml'

describe('buildDeckHtml', () => {
  it('renders one section per slide and includes viewer chrome', () => {
    let deck = createDeck('Demo <b>')
    deck = insertSlide(deck, 1)
    const html = buildDeckHtml(deck, ['<svg id="a"></svg>', '<svg id="b"></svg>'])
    expect(html.match(/class="slide"/g)).toHaveLength(2)
    expect(html).toContain('<svg id="a"></svg>')
    expect(html).toContain('<title>Demo &lt;b&gt;</title>')
    expect(html).toContain('1 / 2')
    expect(html).toContain('@page{size:1280px 720px')
  })

  it('uses the aspect ratio of the deck', () => {
    const deck = { ...createDeck(), aspect: '4:3' as const }
    expect(buildDeckHtml(deck, ['']).includes('960 / 720')).toBe(true)
  })

  it('renders escaped notes', () => {
    let deck = createDeck()
    deck = updateSlide(deck, deck.slides[0].id, { notes: '</script><b>hi' })
    const html = buildDeckHtml(deck, [''])
    expect(html).toContain('<aside class="notes">&lt;/script&gt;&lt;b&gt;hi</aside>')
  })

  it('round-trips the editable deck through the HTML data script', () => {
    let deck = createDeck('Roundtrip')
    deck = updateSlide(deck, deck.slides[0].id, {
      elements: [{ id: 'e1', type: 'text', version: 1, text: '</script><script>alert(1)</script> & "q"' }],
      notes: 'n\u2028m',
    })
    const html = buildDeckHtml(deck, ['<svg></svg>'])
    // The payload must not be able to terminate the script element.
    const payload = html.split('id="excalidraw-html-deck-data">')[1].split('</script>')[0]
    expect(payload).not.toContain('<')
    const json = extractDeckJsonFromHtml(html)
    expect(json).toBeTruthy()
    const back = parseDeck(json!)
    expect(back.title).toBe('Roundtrip')
    expect(back.slides[0].elements[0].text).toBe('</script><script>alert(1)</script> & "q"')
    expect(back.slides[0].notes).toBe('n\u2028m')
  })

  it('omits data when embedData is false', () => {
    const html = buildDeckHtml(createDeck(), [''], { embedData: false })
    expect(extractDeckJsonFromHtml(html)).toBeNull()
  })

  it('flags embedded mode and start index', () => {
    const html = buildDeckHtml(createDeck(), [''], { embedded: true, startIndex: 3 })
    expect(html).toContain('data-start="3" data-embedded="1"')
  })
})

describe('jsonForScript', () => {
  it('escapes angle brackets and ampersands', () => {
    expect(jsonForScript({ a: '<>&' })).toBe('{"a":"\\u003c\\u003e\\u0026"}')
  })
})
