import { DB } from "https://deno.land/x/sqlite@v3.9.1/mod.ts";
const db = new DB("./data/community_analysis.db");
console.log("Posts:", db.query("SELECT count(*) FROM posts")[0][0]);
console.log("Comments:", db.query("SELECT count(*) FROM comments")[0][0]);
console.log("Mentions:", db.query("SELECT count(*) FROM mentions")[0][0]);
db.close();
