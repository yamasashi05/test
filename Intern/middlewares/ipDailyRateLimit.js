const rateLimit = require("express-rate-limit");

const ipDailyRateLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 Hours // 1 Minute 60 * 1000
  max: 15, // 15 Time
  message: {
    ok: false,
    error: "กรุณารอ 24 ชั่วโมง",
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const xff = req.headers['x-forwarded-for'];
    let ip =
      (xff && xff.split(",")[0].trim()) ||
      req.ip ||
      req.connection.remoteAddress ||
      "";
    return ip.replace(/^::ffff:/, "");
  },
});

module.exports = { ipDailyRateLimit };
