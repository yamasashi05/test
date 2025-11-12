// middleware/bug-auto500.js
const { STATUS_CODES } = require("http");
const db = require("../db");
const pool = db?.promise ? db.promise() : db;

// ====== (ไม่บังคับ) หากมี Redis ภายหลัง ค่อยสลับใช้แทน in-memory ได้ ======
let redis = null;
try {
  // const Redis = require("ioredis");
  // redis = new Redis(process.env.REDIS_URL);
} catch (_) {}

// ---- in-memory store (fallback) ----
const mem = new Map();
const getKV = async (k) => (redis ? await redis.get(k) : mem.get(k));
const setexKV = async (k, sec, v) => {
  if (redis) return redis.set(k, v, "EX", sec);
  mem.set(k, v);
  setTimeout(() => mem.delete(k), sec * 1000).unref?.();
};
const delKV = async (k) => (redis ? redis.del(k) : mem.delete(k));

// ============ Utils ============
const URL_MODE = (process.env.BUG500_URL_MODE || "path").toLowerCase();
function safePath(originalUrl = "") {
  if (URL_MODE !== "full") {
    const q = originalUrl.indexOf("?");
    return q >= 0 ? originalUrl.slice(0, q) : originalUrl;
  }
  return originalUrl;
}

/** ใช้ url path เป็น fingerprint (ง่าย + ไม่ต้องแก้ schema) */
function fpOf(reqOrUrl) {
  if (typeof reqOrUrl === "string") return safePath(reqOrUrl);
  return safePath(reqOrUrl.originalUrl || "");
}

/** ล้างสถานะปิดเสียงของ urlPath (เรียกตอน bug ถูกปิด) */
async function clearSquelchByUrl(urlPath) {
  const fp = fpOf(urlPath);
  await delKV(`mute:${fp}`);
  await delKV(`seq:${fp}`);
  await delKV(`post:${fp}`);
}

// ============ Core logic ============

/**
 * auto500 middleware with mute/aggregation:
 * - threshold: ครบกี่ครั้งติดกัน → mute
 * - windowSec: หน้าต่างเวลาสำหรับ "ติดกัน"
 * - muteTtlSec: ระยะเวลาปิดเสียงสูงสุด (ถ้าไม่มีใครปลด)
 * - afterBatch: ระหว่าง mute ให้ "ทุกๆ N ครั้ง" สร้าง 1 แถวลง bug_reports (โชว์ FE)
 */
function bugAuto500({
  threshold = 3,
  windowSec = 300, // 5 นาที
  muteTtlSec = 1800, // 30 นาที
  afterBatch = 3, // โจทย์: “3 ครั้งหลัง → บันทึก 1 แถว”
} = {}) {
  // ตัวนับ seq มี TTL (หมดอายุจะเริ่มนับใหม่)
  const incSeq = async (fp) => {
    if (redis) {
      const n = await redis.incr(`seq:${fp}`);
      if (n === 1) await redis.expire(`seq:${fp}`, windowSec);
      return n;
    }
    const now = Date.now();
    const key = `seq:${fp}`;
    let st = mem.get(key);
    if (!st) {
      st = { n: 1, expire: now + windowSec * 1000 };
      mem.set(key, st);
      setTimeout(() => mem.delete(key), windowSec * 1000).unref?.();
      return 1;
    }
    st.n += 1;
    return st.n;
  };

  // เพิ่มตัวนับ post (จำนวน 500 ระหว่าง mute)
  const incPost = async (fp) => {
    if (redis) {
      const n = await redis.incr(`post:${fp}`);
      // ต่ออายุ mute ทุกครั้งที่เด้ง
      await redis.expire(`mute:${fp}`, muteTtlSec);
      return n;
    }
    const key = `post:${fp}`;
    const n = (mem.get(key) || 0) + 1;
    mem.set(key, n);
    // ต่ออายุ mute
    const m = mem.get(`mute:${fp}`);
    if (m) m.expire = Date.now() + muteTtlSec * 1000;
    return n;
  };

  const isMuted = async (fp) => {
    if (redis) return !!(await redis.get(`mute:${fp}`));
    return !!mem.get(`mute:${fp}`);
  };

  const enterMute = async (fp) => {
    if (redis) {
      await redis.set(`mute:${fp}`, "1", "EX", muteTtlSec);
      await redis.del(`seq:${fp}`);
      await redis.set(`post:${fp}`, "0", "EX", muteTtlSec);
      return;
    }
    mem.set(`mute:${fp}`, { expire: Date.now() + muteTtlSec * 1000 });
    mem.delete(`seq:${fp}`);
    mem.set(`post:${fp}`, 0);
    setTimeout(() => {
      mem.delete(`mute:${fp}`);
      mem.delete(`post:${fp}`);
    }, muteTtlSec * 1000).unref?.();
  };

  // insert bug (ลง DB + โชว์ FE)
  const insertBug = async ({ urlPath, statusCode, description }) => {
    await pool.query(
      `INSERT INTO bug_reports
        (status, progress, description, status_code, url, created_by, updated_by)
       VALUES ('auto', 'open', ?, ?, ?, NULL, NULL)`,
      [description, statusCode, urlPath]
    );
  };

  return function auto500(req, res, next) {
    res.on("finish", async () => {
      try {
        if (res.statusCode < 500) return;

        const urlPath = fpOf(req);
        const fp = urlPath; // ใช้ path เป็น fingerprint
        const statusText = (
          STATUS_CODES[res.statusCode] || "Internal Server Error"
        ).replace(/ Error$/, "");

        const muted = await isMuted(fp);

        if (!muted) {
          // (A) ยังไม่ถูกปิดเสียง → นับติดกัน + บันทึกตามปกติ
          const seq = await incSeq(fp);

          // บันทึก 1 แถว (โชว์ FE เหมือนเดิม)
          const description = `${req.method} ${urlPath} -> ${res.statusCode} message=${statusText}`;
          await insertBug({ urlPath, statusCode: res.statusCode, description });

          // ครบ threshold → เข้าสู่โหมด mute
          if (seq >= threshold) {
            await enterMute(fp);
          }
          return;
        }

        // (B) ระหว่าง mute → ไม่ปล่อย flood
        const n = await incPost(fp);

        // “3 ครั้งหลัง → ดึงมา 1” (บันทึก + โชว์ FE)
        if (afterBatch > 0 && n % afterBatch === 0) {
          const description = `[MUTED x${afterBatch}] ${req.method} ${urlPath} -> ${res.statusCode} (compressed group during mute)`;
          await insertBug({
            urlPath,
            statusCode: res.statusCode,
            description,
          });
        }
      } catch (e) {
        console.error("[bug-auto500] failed:", e);
      }
    });

    next();
  };
}

// export ฟังก์ชันปลดปิดเสียง เพื่อให้ routes เรียกใช้เมื่อปิดงาน
bugAuto500.clearSquelchByUrl = clearSquelchByUrl;
bugAuto500.safePath = safePath;

module.exports = bugAuto500;
