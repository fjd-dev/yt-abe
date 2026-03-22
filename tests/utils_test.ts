import { assertEquals } from '@std/assert'
import {
  asBoolean,
  asString,
  asText,
  isChannelId,
  normalizeChannelUrl,
  normalizeUrl,
} from '../src/utils/utils.ts'

Deno.test('normalizeUrl handles various inputs', () => {
  assertEquals(normalizeUrl('//example.com'), 'https://example.com')
  assertEquals(normalizeUrl('http://example.com'), 'https://example.com')
  assertEquals(normalizeUrl('https://example.com'), 'https://example.com')
  assertEquals(normalizeUrl(undefined), undefined)
  assertEquals(normalizeUrl('  https://example.com  '), 'https://example.com')
})

Deno.test('normalizeChannelUrl handles various formats', () => {
  assertEquals(normalizeChannelUrl('@handle'), 'https://www.youtube.com/@handle')
  assertEquals(normalizeChannelUrl('handle'), 'https://www.youtube.com/@handle')
  assertEquals(normalizeChannelUrl('channel/UC...'), 'https://www.youtube.com/channel/UC...')
  assertEquals(normalizeChannelUrl('https://youtube.com/c/name'), 'https://youtube.com/c/name')
})

Deno.test('isChannelId identifies channel IDs', () => {
  assertEquals(isChannelId('UC12345678901234567890'), true)
  assertEquals(isChannelId('@handle'), false)
  assertEquals(isChannelId('UC-short'), false)
})

Deno.test('asString trims and validates', () => {
  assertEquals(asString('  hello  '), 'hello')
  assertEquals(asString(''), undefined)
  assertEquals(asString(123), undefined)
})

Deno.test('asText handles various types', () => {
  assertEquals(asText('text'), 'text')
  assertEquals(asText(123), '123')
  assertEquals(asText(true), 'true')
  assertEquals(asText({ text: ' object text ' }), 'object text')
  assertEquals(asText({ toString: () => 'custom' }), 'custom')
})

Deno.test('asBoolean validates booleans', () => {
  assertEquals(asBoolean(true), true)
  assertEquals(asBoolean(false), false)
  assertEquals(asBoolean('true'), undefined)
})
