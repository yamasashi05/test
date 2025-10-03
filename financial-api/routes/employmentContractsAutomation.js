'use strict';

const express = require('express');
const router = express.Router();
const { buildAutomationPlan } = require('../services/employmentContractsAutomationService');

router.post('/employment-contracts/plan', async (req, res) => {
  try {
    const payload = {
      period: req.body?.period || {},
      companies: Array.isArray(req.body?.companies) ? req.body.companies : [],
      selectedProductCodes: Array.isArray(req.body?.selectedProductCodes) ? req.body.selectedProductCodes : [],
      summary: req.body?.summary || {},
      details: req.body?.details || {},
      user: req.user || {},
    };

    const plan = await buildAutomationPlan(payload);
    res.json(plan);
  } catch (error) {
    if (error?.code === 'GEMINI_MISSING_KEY') {
      return res.status(503).json({ error: 'Gemini AI is not configured on the server.' });
    }
    if (error?.message === 'Failed to parse Gemini JSON response') {
      return res.status(502).json({ error: 'AI response was not valid JSON.' });
    }
    console.error('[automation] Failed to build employment contracts plan:', error);
    res.status(500).json({ error: error?.message || 'Failed to build automation plan.' });
  }
});

module.exports = router;
