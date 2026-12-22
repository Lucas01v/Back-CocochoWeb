const VALID_CAROUSELS = ['featured', 'seasonal', 'offer'];
const MAX_CAROUSEL_ITEMS = 8;

const parseAndValidateCarousel = (rawCarousel) => {
  if (rawCarousel === undefined) return undefined;
  if (rawCarousel === null) return [];

  let items;

  if (Array.isArray(rawCarousel)) {
    items = rawCarousel;
  } else if (typeof rawCarousel === 'string') {
    const trimmed = rawCarousel.trim();
    if (trimmed === '') return [];

    if (trimmed.startsWith('[')) {
      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        throw new Error('El campo carousel contiene un JSON inválido.');
      }
      if (!Array.isArray(parsed)) {
        throw new Error('El campo carousel debe ser un arreglo.');
      }
      items = parsed;
    } else {
      items = trimmed.split(',');
    }
  } else {
    throw new Error('Formato inválido para el campo carousel.');
  }

  const normalized = [];
  for (const item of items) {
    if (typeof item !== 'string') {
      throw new Error('Cada elemento de carousel debe ser un string válido.');
    }
    const value = item.trim();
    if (!VALID_CAROUSELS.includes(value)) {
      throw new Error(
        `Valor inválido en carousel: "${value}". Permitidos: ${VALID_CAROUSELS.join(', ')}.`
      );
    }
    normalized.push(value);
  }

  return VALID_CAROUSELS.filter((type) => normalized.includes(type));
};

module.exports = {
  VALID_CAROUSELS,
  MAX_CAROUSEL_ITEMS,
  parseAndValidateCarousel,
};
