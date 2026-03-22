import { DB } from 'https://deno.land/x/sqlite@v3.9.1/mod.ts'
import { join } from 'https://deno.land/std@0.224.0/path/mod.ts'
import type { ScrapeOutput, PostSnapshot, CommentSnapshot, AuthorSnapshot } from '../types/types.ts'
import { parseRelativeTime } from './utils.ts'

const SQLITE_PATH = './data/community_analysis.db'

export class SqliteMigrator {
  private db: DB

  constructor(path: string = SQLITE_PATH) {
    this.db = new DB(path)
    this.initSchema()
  }

  private initSchema() {
    this.db.execute(`
      CREATE TABLE IF NOT EXISTS channels (
        id TEXT PRIMARY KEY,
        title TEXT,
        url TEXT,
        vanity_url TEXT,
        description TEXT
      );

      CREATE TABLE IF NOT EXISTS authors (
        id TEXT PRIMARY KEY,
        name TEXT,
        url TEXT,
        avatar_url TEXT,
        is_verified INTEGER,
        is_moderator INTEGER
      );

      CREATE TABLE IF NOT EXISTS posts (
        id TEXT PRIMARY KEY,
        channel_id TEXT,
        author_id TEXT,
        url TEXT,
        content_text TEXT,
        published_text TEXT,
        published_at TEXT,
        scraped_at TEXT,
        attachment_json TEXT,
        original_post_json TEXT,
        FOREIGN KEY(channel_id) REFERENCES channels(id),
        FOREIGN KEY(author_id) REFERENCES authors(id)
      );

      CREATE TABLE IF NOT EXISTS comments (
        id TEXT PRIMARY KEY,
        post_id TEXT,
        parent_id TEXT,
        author_id TEXT,
        content_text TEXT,
        published_text TEXT,
        published_at TEXT,
        like_count_text TEXT,
        reply_count_text TEXT,
        is_pinned INTEGER,
        is_hearted INTEGER,
        is_member INTEGER,
        is_channel_owner INTEGER,
        FOREIGN KEY(post_id) REFERENCES posts(id),
        FOREIGN KEY(author_id) REFERENCES authors(id)
      );

      CREATE TABLE IF NOT EXISTS mentions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_type TEXT, -- 'post' or 'comment'
        source_id TEXT,
        mentioned_handle TEXT
      );
    `)
  }

  async migrateFile(filePath: string) {
    const content = await Deno.readTextFile(filePath)
    const data: ScrapeOutput = JSON.parse(content)

    this.db.query(
      `INSERT OR REPLACE INTO channels (id, title, url, vanity_url, description) VALUES (?, ?, ?, ?, ?)`,
      [
        data.channel.id,
        data.channel.title,
        data.channel.url,
        data.channel.vanityChannelUrl,
        data.channel.description,
      ],
    )

    for (const post of data.posts) {
      this.upsertAuthor(post.author)
      this.db.query(
        `INSERT OR REPLACE INTO posts (id, channel_id, author_id, url, content_text, published_text, published_at, scraped_at, attachment_json, original_post_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          post.id,
          data.channel.id,
          post.author?.id,
          post.url,
          post.contentText,
          post.publishedText,
          post.publishedText ? parseRelativeTime(post.publishedText, data.scrapedAt) : null,
          data.scrapedAt,
          post.attachment ? JSON.stringify(post.attachment) : null,
          post.originalPost ? JSON.stringify(post.originalPost) : null,
        ],
      )

      this.extractMentions('post', post.id, post.contentText)
      if (post.originalPost && typeof post.originalPost === 'object') {
        const orig = post.originalPost as any;
        if (orig.contentText) {
          this.extractMentions('post', post.id, orig.contentText);
        }
      }

      for (const comment of post.comments.items) {
        this.migrateComment(post.id, comment, data.scrapedAt)
      }
    }
  }

  private migrateComment(postId: string, comment: CommentSnapshot, scrapedAt: string, parentId: string | null = null) {
    this.upsertAuthor(comment.author)
    this.db.query(
      `INSERT OR REPLACE INTO comments (id, post_id, parent_id, author_id, content_text, published_text, published_at, like_count_text, reply_count_text, is_pinned, is_hearted, is_member, is_channel_owner) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        comment.id,
        postId,
        parentId,
        comment.author?.id,
        comment.contentText,
        comment.publishedText,
        comment.publishedText ? parseRelativeTime(comment.publishedText, scrapedAt) : null,
        comment.likeCountText,
        comment.replyCountText,
        comment.isPinned ? 1 : 0,
        comment.isHearted ? 1 : 0,
        comment.isMember ? 1 : 0,
        comment.isChannelOwner ? 1 : 0,
      ],
    )

    if (comment.replies) {
      for (const reply of comment.replies) {
        this.migrateComment(postId, reply, scrapedAt, comment.id || null)
      }
    }
  }

  private upsertAuthor(author?: AuthorSnapshot) {
    if (!author?.id) return
    this.db.query(
      `INSERT OR REPLACE INTO authors (id, name, url, avatar_url, is_verified, is_moderator) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        author.id,
        author.name,
        author.url,
        author.avatarUrl,
        author.isVerified ? 1 : 0,
        author.isModerator ? 1 : 0,
      ],
    )
  }

  private extractMentions(type: string, id: string, text?: string) {
    if (!text) return
    // Match handles like @handle or ‪@handle‬ (YouTube often wraps these in Unicode control chars)
    const matches = text.matchAll(/@([\w\.\-]+)/g)
    for (const match of matches) {
      const handle = match[1]
      this.db.query(
        `INSERT INTO mentions (source_type, source_id, mentioned_handle) VALUES (?, ?, ?)`,
        [type, id, handle],
      )
    }
  }

  close() {
    this.db.close()
  }
}
