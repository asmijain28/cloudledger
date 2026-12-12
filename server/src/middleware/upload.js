const multer = require('multer');
const ApiError = require('../utils/ApiError');

/**
 * Accepts one CSV file up to 1 MB, kept in memory (req.file.buffer).
 * Memory storage is fine at this size and avoids writing temporary files to disk.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const isCsv = file.originalname.toLowerCase().endsWith('.csv');
    if (!isCsv) return cb(new ApiError(400, 'Only .csv files are allowed'));
    cb(null, true);
  },
});

module.exports = upload;
