
const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/authenticateToken');

// Bug tracking routes
router.get('/', (req, res) => {
  res.json({ ok: true, message: 'Hello from bug tracking' });
});

router.post('/', (req, res) => {
  // Create a new bug
  res.json({ ok: true, message: 'Hello from bug tracking' });
});

router.put('/:id', (req, res) => {
  // Update a bug
  res.json({ ok: true, message: 'Hello from bug tracking' });       
});

router.delete('/:id', (req, res) => {
  // Delete a bug
  res.json({ ok: true, message: 'Hello from bug tracking' });
});

module.exports = router;