const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const ipDailyRateLimit = rateLimit({
  // windowMs: 24 * 60 * 60 * 1000, // 24 ชั่วโมง
  windowMs: 60 * 1000, // 1 นาที (สำหรับทดสอบ)
  max: 15, // 15 Times
  message: {
    ok: false,
    error: "กรุณารอ 24 ชั่วโมง",
  },
  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) => {
    const xff = req.headers["x-forwarded-for"];

    let ip =
      (xff && xff.split(",")[0].trim()) ||
      req.ip ||
      // req.connection.remoteAddress ||
      req.socket.remoteAddress ||
      "";

    ip = ip.replace(/^::ffff:/, "");

    return ipKeyGenerator(ip);
  },
});

module.exports = { ipDailyRateLimit };
