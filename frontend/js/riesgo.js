// Nivel de cada modelo según su clase predicha: "falla" u "ok".
// Se muestra exactamente lo que dice el modelo, sin estados intermedios.
export function clasificarRed(red) {
  return red.prediccion === 1 ? "falla" : "ok";
}

export function clasificarRF(rf) {
  return rf.prediccion === 1 ? "falla" : "ok";
}

export const ICONOS = {
  ok: "✓",
  falla: "✕",
};
