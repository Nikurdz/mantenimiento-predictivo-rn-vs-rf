// Formatos en español, creados una vez y reutilizados.
const formatoPorcentaje = new Intl.NumberFormat("es", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const formatoNumero = new Intl.NumberFormat("es", { maximumFractionDigits: 2 });

// Muestra un mensaje de error en el elemento dado.
export function mostrarError(elemento, mensaje) {
  elemento.textContent = mensaje;
  elemento.classList.remove("oculto");
}

// Oculta un elemento (clase "oculto").
export function ocultar(elemento) {
  elemento.classList.add("oculto");
}

// 0.123 -> "12,3 %" (con espacio antes del %).
export function formatearPorcentaje(proporcion) {
  return formatoPorcentaje.format(proporcion).replace(/\s?%/, " %");
}

// Número con hasta 2 decimales, formato español.
export function formatearNumero(valor) {
  return formatoNumero.format(valor);
}

// Fecha y hora cortas, para el historial y el resultado.
export function formatearFechaHora(iso) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return fecha.toLocaleString("es", { dateStyle: "short", timeStyle: "short" });
}
