// Decisión de presentación, no del modelo: si la red dice "No falla" pero la
// probabilidad de falla es >= 0.2, se muestra "Vigilar". Solo se aplica a la red
// neuronal (el Random Forest no entrega probabilidad en esta app).
export const UMBRAL_VIGILAR = 0.2;

// Nivel de la red: "falla", "vigilar" u "ok".
export function clasificarRed(red) {
  if (red.prediccion === 1) return "falla";
  return red.probabilidad_falla >= UMBRAL_VIGILAR ? "vigilar" : "ok";
}

// Nivel del Random Forest: solo "falla" u "ok".
export function clasificarRF(rf) {
  return rf.prediccion === 1 ? "falla" : "ok";
}

export const ETIQUETAS = {
  ok: "No falla",
  vigilar: "Vigilar",
  falla: "Falla",
};

export const ICONOS = {
  ok: "✓",
  vigilar: "!",
  falla: "✕",
};
