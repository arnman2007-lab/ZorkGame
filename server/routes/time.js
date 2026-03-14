'use strict';

const express = require('express');
const router = express.Router();
const timeOfDayService = require('../services/timeOfDayService');

/**
 * GET /api/time
 * Returns current in-game time, period, and effects.
 * Public endpoint - no auth required.
 */
router.get('/', (req, res) => {
  const time = timeOfDayService.getCurrentTime();
  const formatted = timeOfDayService.formatCurrentTime(false);
  res.json({
    success: true,
    data: {
      hour: time.hour,
      minute: time.minute,
      day: time.day,
      period: time.period,
      formatted,
      description: time.effects.description,
      shopOpen: time.effects.shopOpen,
      isDaytime: timeOfDayService.isDaytime()
    }
  });
});

module.exports = router;
