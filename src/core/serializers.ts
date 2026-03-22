import type {
  AuthorLike,
  AuthorSnapshot,
  ChannelLike,
  ChannelSnapshot,
  CommentSectionSnapshot,
  CommentSnapshot,
  CommentThreadLike,
  CommentViewLike,
  CommunityPostLike,
  JsonObject,
  JsonValue,
  NavigationEndpointLike,
  PostSnapshot,
  ThumbnailLike,
} from '../types/types.ts'
import {
  asBoolean,
  asString,
  asText,
  getErrorMessage,
  isEmptyObject,
  isFunction,
  normalizeUrl,
  requireString,
} from '../utils/utils.ts'

export async function serializeCommentThread(
  thread: CommentThreadLike,
): Promise<CommentSnapshot | undefined> {
  const comment = serializeComment(thread.comment)

  if (!comment) {
    return undefined
  }

  const replies: CommentSnapshot[] = []
  const seenReplyIds = new Set<string>()

  const addReplies = (source: CommentViewLike[] | undefined) => {
    for (const reply of source ?? []) {
      const replySnapshot = serializeComment(reply)
      if (replySnapshot?.id && !seenReplyIds.has(replySnapshot.id)) {
        seenReplyIds.add(replySnapshot.id)
        replies.push(replySnapshot)
      }
    }
  }

  // Initial replies if any (e.g. shady replies)
  addReplies(thread.replies)

  if (!thread.has_replies || !isFunction(thread.getReplies)) {
    return replies.length > 0 ? { ...comment, replies } : comment
  }

  try {
    let replyPage = await thread.getReplies()

    while (true) {
      addReplies(replyPage.replies)

      if (!replyPage.has_continuation || !isFunction(replyPage.getContinuation)) {
        break
      }

      replyPage = await replyPage.getContinuation()
    }
  } catch (error) {
    return {
      ...comment,
      replies: replies.length > 0 ? replies : undefined,
      replyLoadError: getErrorMessage(error),
    }
  }

  return replies.length > 0 ? { ...comment, replies } : comment
}

export function serializeComment(
  comment: CommentViewLike | null | undefined,
): CommentSnapshot | undefined {
  if (!comment) {
    return undefined
  }

  return {
    id: asString(comment.comment_id),
    author: serializeAuthor(comment.author),
    contentText: asText(comment.content),
    publishedText: asString(comment.published_time),
    likeCountText: asString(comment.like_count),
    replyCountText: asString(comment.reply_count),
    isPinned: asBoolean(comment.is_pinned),
    isHearted: asBoolean(comment.is_hearted),
    isMember: asBoolean(comment.is_member),
    isChannelOwner: asBoolean(comment.author_is_channel_owner),
  }
}

export function serializePost(
  post: CommunityPostLike,
  comments: CommentSectionSnapshot,
): PostSnapshot {
  const postId = requireString(post.id, 'Encountered a post without an id during serialization.')

  return {
    id: postId,
    url: normalizeUrl(extractEndpointUrl(post.endpoint)) ?? `https://www.youtube.com/post/${postId}`,
    author: serializeAuthor(post.author),
    contentText: asText(post.content),
    publishedText: asText(post.published),
    attachment: summarizeNode(post.attachment),
    originalPost: summarizeNode(post.original_post),
    comments,
  }
}

export function serializeChannel(channel: ChannelLike): ChannelSnapshot {
  return {
    id: asString(channel.metadata?.external_id),
    title: asString(channel.metadata?.title),
    url: normalizeUrl(asString(channel.metadata?.url)),
    vanityChannelUrl: normalizeUrl(asString(channel.metadata?.vanity_channel_url)),
    description: asString(channel.metadata?.description),
  }
}

export function serializeAuthor(
  author: AuthorLike | null | undefined,
): AuthorSnapshot | undefined {
  if (!author) {
    return undefined
  }

  const avatarUrl = normalizeUrl(
    asString(author.best_thumbnail?.url) ??
      extractThumbnailUrls(author.thumbnails).at(0),
  )

  return {
    id: asString(author.id),
    name: asString(author.name),
    url: normalizeUrl(asString(author.url)),
    isVerified: asBoolean(author.is_verified),
    isVerifiedArtist: asBoolean(author.is_verified_artist),
    isModerator: asBoolean(author.is_moderator),
    avatarUrl,
  }
}

export function summarizeNode(value: unknown, depth = 0): JsonValue | undefined {
  if (value === undefined || value === null || depth > 2) {
    return undefined
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value
  }

  if (Array.isArray(value)) {
    const items = value
      .slice(0, 10)
      .map((item) => summarizeNode(item, depth + 1))
      .filter((item): item is JsonValue => item !== undefined)

    return items.length > 0 ? items : undefined
  }

  if (typeof value !== 'object') {
    return undefined
  }

  const record = value as Record<string, unknown>
  const summary: JsonObject = {
    type: getNodeType(record),
    id: asString(record.id),
    title: asText(record.title),
    text: asText(record.text),
    contentText: asText(record.content),
    descriptionText: asText(record.description),
    publishedText: asText(record.published),
    url: normalizeUrl(extractEndpointUrl(record.endpoint) ?? asString(record.url)),
  }

  const author = serializeAuthor(record.author as AuthorLike | undefined)
  if (author) {
    summary.author = author as unknown as JsonValue
  }

  const thumbnailUrls = extractThumbnailUrls(
    record.thumbnails ?? record.thumbnail ?? record.image ?? record.images,
  )
  if (thumbnailUrls.length > 0) {
    summary.thumbnailUrls = thumbnailUrls
  }

  const nestedFields: Array<[string, unknown]> = [
    ['originalPost', record.original_post],
    ['items', record.items],
    ['contents', record.contents],
    ['video', record.video],
    ['playlist', record.playlist],
    ['channel', record.channel],
    ['image', record.image],
    ['images', record.images],
    ['choices', record.choices],
    ['header', record.header],
    ['totalVotes', record.total_votes],
    ['pollType', record.poll_type],
  ]

  for (const [fieldName, fieldValue] of nestedFields) {
    const nestedSummary = summarizeNode(fieldValue, depth + 1)
    if (nestedSummary !== undefined) {
      summary[fieldName] = nestedSummary
    }
  }

  if (isEmptyObject(summary as Record<string, unknown>)) {
    return undefined
  }

  return summary
}

export function extractEndpointUrl(endpoint: unknown): string | undefined {
  if (!endpoint || typeof endpoint !== 'object') {
    return undefined
  }

  const candidate = endpoint as NavigationEndpointLike
  const resolvedUrl = candidate.toURL?.()

  if (resolvedUrl) {
    return resolvedUrl
  }

  const metadataUrl = asString(candidate.metadata?.url)
  if (!metadataUrl) {
    return undefined
  }

  return metadataUrl.startsWith('http') ? metadataUrl : `https://www.youtube.com${metadataUrl}`
}

export function extractThumbnailUrls(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .map((thumbnail) => {
      if (!thumbnail || typeof thumbnail !== 'object') {
        return undefined
      }

      return normalizeUrl(asString((thumbnail as ThumbnailLike).url))
    })
    .filter((url): url is string => Boolean(url))
}

export function getNodeType(value: Record<string, unknown>): string | undefined {
  const constructorName = asString((value as { constructor?: { name?: string } }).constructor?.name)

  if (constructorName && constructorName !== 'Object') {
    return constructorName
  }

  const staticType = asString((value as { type?: string }).type)
  return staticType
}
