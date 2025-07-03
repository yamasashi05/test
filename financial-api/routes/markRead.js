const express = require('express');
const router = express.Router();
const db = require('../db').promise();

// PATCH /api/line-messages/mark-read
router.patch('/mark-read', async (req, res) => {
  const { userId, messageIds } = req.body;

  if (!userId && (!messageIds || messageIds.length === 0)) {
    return res.status(400).json({ error: 'userId or messageIds is required' });
  }

  try {
    if (messageIds && messageIds.length > 0) {
      // ✅ mark เฉพาะข้อความที่ระบุ
      await db.query(
        `UPDATE line_messages SET is_read = 1 WHERE id IN (?)`,
        [messageIds]
      );
    } else if (userId) {
      // ✅ mark ทั้งหมดของ user ว่าอ่านแล้ว (เฉพาะข้อความขาเข้า)
      await db.query(
        `UPDATE line_messages SET is_read = 1 WHERE user_id = ? AND direction = 'in' AND is_read = 0`,
        [userId]
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error('❌ Error marking messages read:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
