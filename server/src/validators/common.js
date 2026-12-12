const { z } = require('zod');

/** A MongoDB ObjectId: exactly 24 hexadecimal characters. */
const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

module.exports = { objectId };
