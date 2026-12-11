import path from "path";
import crypto from "crypto";
import { isAdmin, getUser } from "@/lib/db";
import { remote, remoteOn } from "@/lib/remote";
import { b2On, b2SignUpload, VIDEO_LIMIT_B2 } from "@/lib/storage";

export const dynamic = "force-dynamic";

const LIMITS = { image: 5 * 1024 * 1024, video: 50 * 1024 * 1024, audio: 15 * 1024 * 1024, doc: 20 * 1024 * 1024 };
const EXT = {
  "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif",
  "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov",
  "audio/webm": ".webm", "audio/ogg": ".ogg", "audio/mpeg": ".mp3", "audio/mp4": ".m4a", "audio/wav": ".wav",
};

/* Returns a signed URL so the browser PUTs the file straight to storage.
   { provider:"b2" } for videos when B2 is configured; { local:true } when no
   remote storage exists (caller falls back to multipart). */
export async function POST(req) {
  const ok = (await isAdmin()) || (await getUser());
  if (!ok) return Response.json({ success: false }, { status: 401 });
  let b = {};
  try { b = await req.json(); } catch {}
  const kind = String(b.kind || "");
  const limit = kind === "video" && b2On ? VIDEO_LIMIT_B2 : LIMITS[kind];
  if (!limit) return Response.json({ success: false, error: "Bad kind" }, { status: 400 });
  if (Number(b.size) > limit) return Response.json({ success: false, error: "File too large" }, { status: 400 });
  const mime = String(b.mime || "") || "application/octet-stream";
  let ext = EXT[mime] || path.extname(String(b.name || "")).toLowerCase();
  if (!/^\.[a-z0-9]{1,10}$/.test(ext)) ext = ".bin";
  if (kind === "video" && b2On) {
    const signed = b2SignUpload(crypto.randomBytes(12).toString("hex") + ext, mime);
    if (!signed) return Response.json({ success: false, error: "Sign failed" }, { status: 500 });
    return Response.json({ success: true, provider: "b2", ...signed });
  }
  if (!remoteOn) return Response.json({ success: true, local: true });
  const name = crypto.randomBytes(12).toString("hex") + ext;
  const data = await remote.signUpload(name);
  if (!data?.signedUrl) return Response.json({ success: false, error: "Sign failed" }, { status: 500 });
  return Response.json({ success: true, signedUrl: data.signedUrl, name });
}
