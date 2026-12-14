const express = require('express');
const Category = require('../models/Category');

const router = express.Router();

// GET /api/categories
router.get('/', async (req, res, next) => {
  try {
    const filter = req.query.all === 'true' ? {} : { isActive: true };
    const categories = await Category.find(filter).sort({ name: 1 });
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
