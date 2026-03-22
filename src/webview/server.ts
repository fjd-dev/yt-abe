import { join } from "https://deno.land/std@0.224.0/path/mod.ts";
import { DB } from "https://deno.land/x/sqlite@v3.9.1/mod.ts";

const PORT = 8000;
const DATA_DIR = "./data";
const WEBVIEW_DIR = "./src/webview";
const SQLITE_PATH = "./data/community_analysis.db";

async function handleRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);

  // Serve the main page
  if (url.pathname === "/" || url.pathname === "/index.html") {
    const content = await Deno.readTextFile(join(WEBVIEW_DIR, "index.html"));
    return new Response(content, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }

  // API to list unique mentions from DB
  if (url.pathname === "/api/mentions") {
    try {
      const db = new DB(SQLITE_PATH);
      const data = db.query(`
        SELECT mentioned_handle, COUNT(*) as count 
        FROM mentions 
        GROUP BY mentioned_handle 
        ORDER BY count DESC
      `);
      const mentions = data.map(([handle, count]) => ({ handle, count }));
      db.close();
      return new Response(JSON.stringify(mentions), {
        headers: { "content-type": "application/json" },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
    }
  }

  // API to fetch posts for a channel from DB
  if (url.pathname === "/api/posts") {
    const channelId = url.searchParams.get("channelId");
    const search = url.searchParams.get("search");
    const mention = url.searchParams.get("mention");
    const limit = parseInt(url.searchParams.get("limit") || "20");
    const offset = parseInt(url.searchParams.get("offset") || "0");

    try {
      const db = new DB(SQLITE_PATH);
      
      let queryParams: any[] = [];
      let whereClause = " WHERE 1=1";

      if (channelId && channelId !== "all") {
        whereClause += ` AND p.channel_id = ?`;
        queryParams.push(channelId);
      }

      if (search) {
        whereClause += ` AND p.content_text LIKE ?`;
        queryParams.push(`%${search}%`);
      }

      if (mention) {
        whereClause += ` AND m.mentioned_handle = ?`;
        queryParams.push(mention);
      }

      // Get total count for these filters
      const countSql = `
        SELECT COUNT(DISTINCT p.id)
        FROM posts p
        LEFT JOIN mentions m ON m.source_id = p.id AND m.source_type = 'post'
        ${whereClause}
      `;
      const [[totalCount]] = db.query(countSql, queryParams);

      // Get paginated posts
      const sql = `
        SELECT DISTINCT p.id, p.url, p.content_text, p.published_text, a.name, a.avatar_url, a.url as author_url,
               p.attachment_json, p.original_post_json
        FROM posts p
        JOIN authors a ON p.author_id = a.id
        LEFT JOIN mentions m ON m.source_id = p.id AND m.source_type = 'post'
        ${whereClause}
        ORDER BY p.published_at DESC, p.id DESC
        LIMIT ? OFFSET ?
      `;
      
      const postsQuery = db.query(sql, [...queryParams, limit, offset]);

      const posts = [];
      for (const [id, url, contentText, publishedText, authorName, authorAvatar, authorUrl, attachmentJson, originalPostJson] of postsQuery) {
        // Get comments for each post
        const commentsQuery = db.query(`
          SELECT c.id, c.content_text, c.published_text, a.name, a.avatar_url, a.url as author_url, 
                 c.like_count_text, c.is_channel_owner, c.is_member
          FROM comments c
          JOIN authors a ON c.author_id = a.id
          WHERE c.post_id = ? AND c.parent_id IS NULL
          ORDER BY c.id ASC
        `, [id]);

        const items = commentsQuery.map(([cid, ctext, cpub, aname, aavatar, aurl, likes, owner, member]) => ({
          id: cid,
          contentText: ctext,
          publishedText: cpub,
          likeCountText: likes,
          isChannelOwner: !!owner,
          isMember: !!member,
          author: { name: aname, avatarUrl: aavatar, url: aurl }
        }));

        posts.push({
          id, url, contentText, publishedText,
          author: { name: authorName, avatarUrl: authorAvatar, url: authorUrl },
          attachment: attachmentJson ? JSON.parse(attachmentJson as string) : null,
          originalPost: originalPostJson ? JSON.parse(originalPostJson as string) : null,
          comments: { items }
        });
      }
      
      db.close();
      return new Response(JSON.stringify({ posts, totalCount, limit, offset }), {
        headers: { "content-type": "application/json" },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
    }
  }

  // API to list files in data directory (keeping for backward compatibility or raw review)
  if (url.pathname === "/api/files") {
    const files = [];
    try {
      for await (const entry of Deno.readDir(DATA_DIR)) {
        if (entry.isFile && entry.name.endsWith(".json")) {
          files.push(entry.name);
        }
      }
    } catch (err) {
      console.error("Error reading data directory:", err);
    }
    return new Response(JSON.stringify(files.sort()), {
      headers: { "content-type": "application/json" },
    });
  }

  // Serve files from data directory
  if (url.pathname.startsWith("/data/")) {
    const fileName = decodeURIComponent(url.pathname.slice(6));
    const filePath = join(DATA_DIR, fileName);
    try {
      const content = await Deno.readTextFile(filePath);
      return new Response(content, {
        headers: { "content-type": "application/json" },
      });
    } catch (_err) {
      return new Response("Not Found", { status: 404 });
    }
  }

  return new Response("Not Found", { status: 404 });
}

console.log(`Webview server running at http://localhost:${PORT}`);
Deno.serve({ port: PORT }, handleRequest);
