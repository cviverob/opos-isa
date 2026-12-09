/** Única configuración específica de la oposición. */
export const config = {
  title: 'Opos Isa',
  shortName: 'Opos Isa',
  description: 'Prepara las oposiciones de Celador/a (SCS Canarias) con 300 preguntas tipo test.',
  themeColor: '#0f766e',
  backgroundColor: '#f6faf9',
  logoEmoji: '🩺',
  questionsUrl: 'questions.json',
  jokesUrl: 'jokes.json',
  storageId: 'opos-isa',
  texts: {
    placeholder: 'Preparando tus oposiciones de Celador/a',
  },
} as const;
