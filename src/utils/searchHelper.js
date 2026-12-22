const ACCENT_MAP = {
  a: '[aáàäâ]',
  e: '[eéèëê]',
  i: '[iíìïî]',
  o: '[oóòöô]',
  u: '[uúùüû]',
  n: '[nñ]'
};

/**
 * Escapa metacaracteres de expresiones regulares para evitar errores o ReDoS.
 * @param {string} value
 * @returns {string}
 */
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Construye una RegExp segura insensible a mayúsculas, tildes y ñ.
 * @param {string} rawTerm
 * @returns {RegExp}
 */
const buildAccentInsensitiveRegex = (rawTerm) => {
  const normalized = String(rawTerm ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const escaped = escapeRegex(normalized);
  const pattern = escaped.replace(/[aeioun]/g, (char) => ACCENT_MAP[char]);

  return new RegExp(pattern, 'i');
};

module.exports = { escapeRegex, buildAccentInsensitiveRegex };
