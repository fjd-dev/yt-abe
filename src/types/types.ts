export type CommentSort = 'TOP_COMMENTS' | 'NEWEST_FIRST'

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonObject
  | JsonValue[]

export type JsonObject = {
  [key: string]: JsonValue | undefined
}

export interface CliOptions {
  readonly channelInput: string
  readonly outputPath?: string
  readonly cookieFilePath?: string
  readonly commentSort: CommentSort
  readonly postLimit?: number
}

export interface AuthorSnapshot {
  readonly id?: string
  readonly name?: string
  readonly url?: string
  readonly isVerified?: boolean
  readonly isVerifiedArtist?: boolean
  readonly isModerator?: boolean
  readonly avatarUrl?: string
}

export interface CommentSnapshot {
  readonly id?: string
  readonly author?: AuthorSnapshot
  readonly contentText?: string
  readonly publishedText?: string
  readonly likeCountText?: string
  readonly replyCountText?: string
  readonly isPinned?: boolean
  readonly isHearted?: boolean
  readonly isMember?: boolean
  readonly isChannelOwner?: boolean
  readonly replies?: CommentSnapshot[]
  readonly replyLoadError?: string
}

export interface CommentSectionSnapshot {
  readonly sort: CommentSort
  readonly items: CommentSnapshot[]
  readonly loadError?: string
}

export interface PostSnapshot {
  readonly id: string
  readonly url?: string
  readonly author?: AuthorSnapshot
  readonly contentText?: string
  readonly publishedText?: string
  readonly attachment?: JsonValue
  readonly originalPost?: JsonValue
  readonly comments: CommentSectionSnapshot
}

export interface ChannelSnapshot {
  readonly id?: string
  readonly title?: string
  readonly url?: string
  readonly vanityChannelUrl?: string
  readonly description?: string
}

export interface ScrapeOutput {
  readonly scrapedAt: string
  readonly input: {
    readonly channel: string
    readonly commentSort: CommentSort
    readonly postLimit?: number
  }
  readonly channel: ChannelSnapshot
  readonly posts: PostSnapshot[]
}

export interface CommunityFeedPage {
  readonly posts: unknown[]
  readonly has_continuation: boolean
  getContinuation(): Promise<CommunityFeedPage>
}

export interface CommentsPage {
  readonly contents: CommentThreadLike[]
  readonly has_continuation: boolean
  getContinuation(): Promise<CommentsPage>
}

export interface NavigationEndpointLike {
  readonly payload?: {
    readonly browseId?: unknown
  }
  readonly metadata?: {
    readonly url?: string
  }
  toURL?: () => string | undefined
}

export interface ThumbnailLike {
  readonly url?: string
}

export interface AuthorLike {
  readonly id?: string
  readonly name?: string
  readonly url?: string
  readonly is_verified?: boolean
  readonly is_verified_artist?: boolean
  readonly is_moderator?: boolean
  readonly best_thumbnail?: ThumbnailLike
  readonly thumbnails?: ThumbnailLike[]
}

export interface ChannelMetadataLike {
  readonly external_id?: string
  readonly title?: string
  readonly url?: string
  readonly vanity_channel_url?: string
  readonly description?: string
}

export interface ChannelLike {
  readonly metadata?: ChannelMetadataLike
  readonly has_community?: boolean
  getCommunity?: () => Promise<CommunityFeedPage>
}

export interface CommunityPostLike {
  readonly id?: string
  readonly author?: AuthorLike
  readonly content?: unknown
  readonly published?: unknown
  readonly attachment?: unknown
  readonly original_post?: unknown
  readonly endpoint?: NavigationEndpointLike
}

export interface CommentViewLike {
  readonly comment_id?: string
  readonly author?: AuthorLike
  readonly content?: unknown
  readonly published_time?: string
  readonly like_count?: string
  readonly reply_count?: string
  readonly is_pinned?: boolean
  readonly is_hearted?: boolean
  readonly is_member?: boolean
  readonly author_is_channel_owner?: boolean
}

export interface CommentThreadLike {
  readonly comment?: CommentViewLike | null
  readonly has_replies?: boolean
  readonly replies?: CommentViewLike[]
  readonly has_continuation?: boolean
  getReplies?: () => Promise<CommentThreadLike>
  getContinuation?: () => Promise<CommentThreadLike>
}
