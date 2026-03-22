import type {
  CommentSectionSnapshot,
  CommentSnapshot,
  CommunityFeedPage,
  CommunityPostLike,
  CommentSort,
  PostSnapshot,
  ScrapeOutput,
  CliOptions,
} from '../types/types.ts'
import {
  asString,
  getErrorMessage,
  log,
  requireString,
  ensureParentDirectoryExists,
  sanitizeFilename,
} from '../utils/utils.ts'
import { serializeCommentThread, serializePost, serializeChannel } from './serializers.ts'
import { YoutubeService } from './youtube_service.ts'

export class ScraperService {
  constructor(private readonly youtubeService: YoutubeService) {}

  async collectCommunityPosts(
    initialFeed: CommunityFeedPage,
    postLimit?: number,
  ): Promise<CommunityPostLike[]> {
    const collectedPosts: CommunityPostLike[] = []
    const seenPostIds = new Set<string>()
    let page: CommunityFeedPage | undefined = initialFeed

    while (page) {
      for (const rawPost of page.posts) {
        const post = rawPost as CommunityPostLike
        const postId = asString(post.id)

        if (!postId || seenPostIds.has(postId)) {
          continue
        }

        seenPostIds.add(postId)
        collectedPosts.push(post)

        if (postLimit !== undefined && collectedPosts.length >= postLimit) {
          return collectedPosts
        }
      }

      if (!page.has_continuation) {
        break
      }

      page = await page.getContinuation()
    }

    return collectedPosts
  }

  async scrapePostComments(
    postId: string,
    channelId: string,
    commentSort: CommentSort,
  ): Promise<CommentSectionSnapshot> {
    try {
      let commentsPage = await this.youtubeService.getPostComments(postId, channelId, commentSort)

      const items: CommentSnapshot[] = []

      while (true) {
        for (const thread of commentsPage.contents) {
          const snapshot = await serializeCommentThread(thread)
          if (snapshot) {
            items.push(snapshot)
          }
        }

        if (!commentsPage.has_continuation) {
          break
        }

        commentsPage = await commentsPage.getContinuation()
      }

      return {
        sort: commentSort,
        items,
      }
    } catch (error) {
      return {
        sort: commentSort,
        items: [],
        loadError: getErrorMessage(error),
      }
    }
  }

  async scrape(options: CliOptions): Promise<void> {
    const channel = await this.youtubeService.resolveChannel(options.channelInput)
    const communityFeed = await this.youtubeService.loadCommunityFeed(channel)
    const communityPosts = await this.collectCommunityPosts(communityFeed, options.postLimit)
    const channelSnapshot = serializeChannel(channel)
    const channelId = channelSnapshot.id

    if (!channelId) {
      throw new Error('Could not determine the channel id from the resolved channel.')
    }

    const posts: PostSnapshot[] = []

    for (let index = 0; index < communityPosts.length; index += 1) {
      const post = communityPosts[index]
      const postId = requireString(post.id, 'Encountered a community post without a post id.')

      log(`Scraping post ${index + 1}/${communityPosts.length}: ${postId}`)

      const comments = await this.scrapePostComments(postId, channelId, options.commentSort)
      posts.push(serializePost(post, comments))
    }

    const output: ScrapeOutput = {
      scrapedAt: new Date().toISOString(),
      input: {
        channel: options.channelInput,
        commentSort: options.commentSort,
        postLimit: options.postLimit,
      },
      channel: channelSnapshot,
      posts,
    }

    const finalOutputPath =
      options.outputPath ??
      `./data/${sanitizeFilename(channelSnapshot.title ?? 'unknown')}-community-posts.json`

    await ensureParentDirectoryExists(finalOutputPath)
    await Deno.writeTextFile(finalOutputPath, JSON.stringify(output, null, 2))

    log(`Saved ${posts.length} post(s) to ${finalOutputPath}`)
  }
}
