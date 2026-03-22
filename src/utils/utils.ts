export function normalizeUrl(url: string | undefined): string | undefined {
  if (!url) {
    return undefined
  }

  const trimmed = url.trim()
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`
  }

  if (trimmed.startsWith('http://')) {
    return `https://${trimmed.slice(7)}`
  }

  return trimmed
}

export function normalizeChannelUrl(channelInput: string): string {
  if (/^https?:\/\//i.test(channelInput)) {
    return channelInput
  }

  if (channelInput.startsWith('@')) {
    return `https://www.youtube.com/${channelInput}`
  }

  if (
    channelInput.startsWith('channel/') ||
    channelInput.startsWith('user/') ||
    channelInput.startsWith('c/')
  ) {
    return `https://www.youtube.com/${channelInput}`
  }

  return `https://www.youtube.com/@${channelInput}`
}

export function isChannelId(value: string): boolean {
  return /^UC[\w-]{20,}$/.test(value)
}

export function isFunction<TArgs extends unknown[], TResult>(
  value: unknown,
): value is (...args: TArgs) => TResult {
  return typeof value === 'function'
}

export function asText(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  if (typeof value === 'object') {
    const candidate = value as Record<string, unknown>
    if (typeof candidate.text === 'string') {
      const trimmed = candidate.text.trim()
      if (trimmed.length > 0) {
        return trimmed
      }
    }

    if (isFunction((value as { toString?: () => string }).toString)) {
      const rendered = (value as { toString(): string }).toString().trim()
      return rendered && rendered !== '[object Object]' ? rendered : undefined
    }
  }

  return undefined
}

export function asString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }

  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function asBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined
}

export function requireString(value: string | undefined, message: string): string {
  if (!value) {
    throw new Error(message)
  }

  return value
}

export function isEmptyObject(value: Record<string, unknown>): boolean {
  return Object.values(value).every((entry) => entry === undefined)
}

export async function ensureParentDirectoryExists(path: string): Promise<void> {
  const normalizedPath = path.replace(/\\/g, '/')
  const lastSlashIndex = normalizedPath.lastIndexOf('/')

  if (lastSlashIndex === -1) {
    return
  }

  const directory = normalizedPath.slice(0, lastSlashIndex) || '.'
  await Deno.mkdir(directory, { recursive: true })
}

export function sanitizeFilename(value: string): string {
  return value
    .replace(/[<>:"/\\|?*]/g, '_') // basic illegal chars
    .replace(/\s+/g, '_') // spaces to underscores
    .replace(/_{2,}/g, '_') // collapse underscores
    .slice(0, 128)
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  return String(error)
}

export function parseRelativeTime(relative: string, baseDate: string | Date): string {
  const date = new Date(baseDate)
  const match = relative.match(/(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago/i)
  
  if (!match) return date.toISOString()

  const amount = parseInt(match[1], 10)
  const unit = match[2].toLowerCase()

  switch (unit) {
    case 'second': date.setSeconds(date.getSeconds() - amount); break
    case 'minute': date.setMinutes(date.getMinutes() - amount); break
    case 'hour': date.setHours(date.getHours() - amount); break
    case 'day': date.setDate(date.getDate() - amount); break
    case 'week': date.setDate(date.getDate() - amount * 7); break
    case 'month': date.setMonth(date.getMonth() - amount); break
    case 'year': date.setFullYear(date.getFullYear() - amount); break
  }

  return date.toISOString()
}

export function log(message: string): void {
  console.error(`[youtube-community-scraper] ${message}`)
}
