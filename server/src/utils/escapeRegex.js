/**
 * Escapes characters that have a special meaning in regular expressions,
 * so user search text like "web (prod)" is matched literally and cannot crash the query.
 */
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = escapeRegex;
