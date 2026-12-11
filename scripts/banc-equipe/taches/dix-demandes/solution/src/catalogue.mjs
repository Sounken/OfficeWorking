// Durée standard de chaque acte, en minutes, quand on n'a pas mieux pour la prévoir.

const DUREES_STANDARD = {
  Appendicectomie: 50,
  'Arthroscopie du genou': 45,
  Cholécystectomie: 75,
  Coloscopie: 30,
  'Hernie inguinale': 60,
  'Prothèse de hanche': 120
}

export function actesConnus() {
  return Object.keys(DUREES_STANDARD)
}

export function dureeStandard(acte) {
  if (!Object.hasOwn(DUREES_STANDARD, acte)) throw new RangeError(`Acte inconnu : « ${acte} ».`)
  return DUREES_STANDARD[acte]
}
