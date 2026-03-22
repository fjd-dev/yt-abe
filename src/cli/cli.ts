import type { CliOptions, CommentSort } from '../types/types.ts'
import { requireString } from '../utils/utils.ts'

export const DEFAULT_OUTPUT_PATH = './data/community-posts.json'
export const DEFAULT_COMMENT_SORT: CommentSort = 'NEWEST_FIRST'

export function parseCliArgs(args: string[]): CliOptions {
  let channelInput: string | undefined
  let outputPath: string | undefined
  let cookieFilePath: string | undefined
  let commentSort = DEFAULT_COMMENT_SORT
  let postLimit: number | undefined

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]

    if (argument === '--help' || argument === '-h') {
      printHelp()
      Deno.exit(0)
    }

    if (!argument.startsWith('--')) {
      channelInput ??= argument
      continue
    }

    const [flagName, inlineValue] = splitFlag(argument)
    const nextValue = readFlagValue(args, index, inlineValue)

    switch (flagName) {
      case '--channel': {
        channelInput = requireString(nextValue, 'Missing value for --channel.')
        if (inlineValue === undefined) {
          index += 1
        }
        break
      }
      case '--output': {
        outputPath = requireString(nextValue, 'Missing value for --output.')
        if (inlineValue === undefined) {
          index += 1
        }
        break
      }
      case '--cookie-file': {
        cookieFilePath = requireString(nextValue, 'Missing value for --cookie-file.')
        if (inlineValue === undefined) {
          index += 1
        }
        break
      }
      case '--sort': {
        commentSort = parseCommentSort(requireString(nextValue, 'Missing value for --sort.'))
        if (inlineValue === undefined) {
          index += 1
        }
        break
      }
      case '--limit-posts': {
        const rawValue = requireString(nextValue, 'Missing value for --limit-posts.')
        postLimit = parsePositiveInteger(rawValue, '--limit-posts')
        if (inlineValue === undefined) {
          index += 1
        }
        break
      }
      default:
        throw new Error(`Unknown flag: ${flagName}`)
    }
  }

  return {
    channelInput: requireString(
      channelInput,
      'Missing channel input. Pass a positional channel value or use --channel.',
    ),
    outputPath,
    cookieFilePath,
    commentSort,
    postLimit,
  }
}

export function printHelp(): void {
  const lines = [
    'Scrape all community posts of a YouTube channel, including top-level comments and replies.',
    '',
    'Usage:',
    '  deno task scrape --channel=https://www.youtube.com/@GoogleDevelopers',
    '  deno task scrape -- @GoogleDevelopers --output=./data/posts.json',
    '',
    'Flags:',
    '  --channel <value>       Channel URL, @handle, handle, or UC... channel id',
    '  --output <path>        Output JSON path (default: ./data/<channel>-posts.json)',
    '  --cookie-file <path>   Optional file containing a raw YouTube Cookie header',
    '  --sort <newest|top>    Comment sort order (default: newest)',
    '  --limit-posts <n>      Optional maximum number of posts to scrape',
    '  --help                 Show this help text',
    '',
    'Environment variables:',
    '  YOUTUBE_COOKIE         Optional raw YouTube Cookie header',
  ]

  console.log(lines.join('\n'))
}

export async function loadCookie(cookieFilePath?: string): Promise<string | undefined> {
  const cookieFromEnv = Deno.env.get('YOUTUBE_COOKIE')?.trim()

  if (cookieFromEnv) {
    return cookieFromEnv
  }

  if (!cookieFilePath) {
    return undefined
  }

  const cookie = (await Deno.readTextFile(cookieFilePath)).trim()
  return cookie.length > 0 ? cookie : undefined
}

function splitFlag(argument: string): [string, string | undefined] {
  const separatorIndex = argument.indexOf('=')

  if (separatorIndex === -1) {
    return [argument, undefined]
  }

  return [argument.slice(0, separatorIndex), argument.slice(separatorIndex + 1)]
}

function readFlagValue(
  args: string[],
  currentIndex: number,
  inlineValue?: string,
): string | undefined {
  if (inlineValue !== undefined) {
    return inlineValue
  }

  const nextValue = args[currentIndex + 1]
  if (nextValue?.startsWith('--')) {
    return undefined
  }

  return nextValue
}

function parseCommentSort(value: string): CommentSort {
  const normalized = value.trim().toLowerCase()

  if (normalized === 'newest') {
    return 'NEWEST_FIRST'
  }

  if (normalized === 'top') {
    return 'TOP_COMMENTS'
  }

  throw new Error('Invalid value for --sort. Use "newest" or "top".')
}

function parsePositiveInteger(value: string, flagName: string): number {
  const parsed = Number.parseInt(value, 10)

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${flagName} must be a positive integer.`)
  }

  return parsed
}
