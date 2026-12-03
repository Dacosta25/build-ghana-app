const express = require("express");
const AuditLog = require("../models/AuditLog");
const {
  protect,
  requireRole,
} = require("../middleware/authMiddleware");

const router = express.Router();
const adminOnly = [protect, requireRole("admin")];

router.get("/", ...adminOnly, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const query = {};

    if (req.query.category) {
      query.category = req.query.category;
    }

    if (req.query.action) {
      query.action = req.query.action;
    }

    if (req.query.outcome) {
      query.outcome = req.query.outcome;
    }

    if (req.query.from || req.query.to) {
      query.createdAt = {};

      if (req.query.from) {
        query.createdAt.$gte = new Date(req.query.from);
      }

      if (req.query.to) {
        const toDate = new Date(req.query.to);
        toDate.setHours(23, 59, 59, 999);
        query.createdAt.$lte = toDate;
      }
    }

    if (req.query.search?.trim()) {
      const search = req.query.search.trim();
      query.$or = [
        { action: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { "actor.name": { $regex: search, $options: "i" } },
        { "actor.email": { $regex: search, $options: "i" } },
        { "target.name": { $regex: search, $options: "i" } },
      ];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(query),
    ]);

    res.status(200).json({
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get audit logs error:", error);
    res.status(500).json({ message: "Unable to retrieve audit logs" });
  }
});

module.exports = router;
