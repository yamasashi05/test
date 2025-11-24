const express = require('express');
const jwt = require('jsonwebtoken');

const router = express.Router();

router.get('/public-token', (req, res) => {
    const payload = {
        role: 'intern-form',
        type: 'intern-form',
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
        expiresIn: '1h',
    });

    res.json({ token });
});

module.exports = router;
