const express = require('express');
const router = express.Router();
const db = require('../db').promise();

// GET /api/line-users
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(`
     SELECT u.user_id, u.display_name, u.picture_url,
       MAX(m.timestamp) AS last_message_at,
       SUM(CASE WHEN m.is_read = 0 AND m.direction = 'in' THEN 1 ELSE 0 END) AS unread_count
FROM line_users u
LEFT JOIN line_messages m ON u.user_id = m.user_id
GROUP BY u.user_id
ORDER BY last_message_at DESC
    `);

    res.json(rows);
  } catch (err) {
    console.error('❌ Error fetching users:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
