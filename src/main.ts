import { loadCookie, parseCliArgs } from './cli/cli.ts'
import { ScraperService } from './core/scraper_service.ts'
import { getErrorMessage } from './utils/utils.ts'
import { YoutubeService } from './core/youtube_service.ts'

async function main(): Promise<void> {
  const options = parseCliArgs(Deno.args)
  const cookie = await loadCookie(options.cookieFilePath)

  const youtubeService = await YoutubeService.create(cookie)
  const scraperService = new ScraperService(youtubeService)

  await scraperService.scrape(options)
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(`[youtube-community-scraper] ${getErrorMessage(error)}`)
    Deno.exit(1)
  })
}
