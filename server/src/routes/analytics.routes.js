const express = require('express');
const { protect } = require('../middleware/auth');
const controller = require('../controllers/analytics.controller');

const router = express.Router();

router.get('/summary', protect, controller.summary);

module.exports = router;
