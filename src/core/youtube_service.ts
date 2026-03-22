import { Innertube } from 'youtubei.js'
import type {
  ChannelLike,
  CommentSort,
  CommunityFeedPage,
  NavigationEndpointLike,
  CommentsPage,
} from '../types/types.ts'
import { asString, isChannelId, isFunction, normalizeChannelUrl } from '../utils/utils.ts'

export class YoutubeService {
  private constructor(private readonly yt: Awaited<ReturnType<typeof Innertube.create>>) {}

  static async create(cookie?: string): Promise<YoutubeService> {
    const yt = await Innertube.create({
      cookie,
      generate_session_locally: true,
      retrieve_player: false,
      enable_session_cache: false,
    })
    return new YoutubeService(yt)
  }

  async resolveChannel(channelInput: string): Promise<ChannelLike> {
    const trimmedInput = channelInput.trim()

    if (isChannelId(trimmedInput)) {
      return await this.yt.getChannel(trimmedInput)
    }

    const url = normalizeChannelUrl(trimmedInput)
    const endpoint = (await this.yt.resolveURL(url)) as NavigationEndpointLike
    const browseId = asString(endpoint.payload?.browseId)

    if (!browseId) {
      throw new Error(`Could not resolve a channel browse id from input: ${channelInput}`)
    }

    return await this.yt.getChannel(browseId)
  }

  async loadCommunityFeed(channel: ChannelLike): Promise<CommunityFeedPage> {
    if (!channel.has_community) {
      throw new Error('This channel does not expose a community/posts tab.')
    }

    if (!isFunction(channel.getCommunity)) {
      throw new Error('The resolved channel does not expose getCommunity().')
    }

    return (await channel.getCommunity()) as CommunityFeedPage
  }

  async getPostComments(
    postId: string,
    channelId: string,
    commentSort: CommentSort,
  ): Promise<CommentsPage> {
    return (await this.yt.getPostComments(postId, channelId, commentSort)) as unknown as CommentsPage
  }
}
