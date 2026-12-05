// Panel de resultados: tarjeta del Random Forest, tarjeta de la red neuronal
// (con el manómetro SVG de probabilidad de falla) y el banner de coincidencia.
import { ETIQUETAS, ICONOS, clasificarRF, clasificarRed } from "./riesgo.js";
import { formatearFechaHora, formatearPorcentaje } from "./ui.js";

const NS = "http://www.w3.org/2000/svg";
const CX = 170;
const CY = 170;
const R = 130;

// 0 % queda a la izquierda y 100 % a la derecha, pasando por arriba.
const ZONAS = [
  { desde: 0, hasta: 0.2, clase: "ok" },
  { desde: 0.2, hasta: 0.5, clase: "vigilar" },
  { desde: 0.5, hasta: 1, clase: "falla" },
];
const MARCAS = [
  { valor: 0, texto: "0 %" },
  { valor: 0.2, texto: "20" },
  { valor: 0.5, texto: "50" },
  { valor: 1, texto: "100 %" },
];

const banner = document.getElementById("res-banner");
const meta = document.getElementById("res-meta");
const tarjetaRF = document.getElementById("tarjeta-rf");
const tarjetaNN = document.getElementById("tarjeta-nn");
const rfIcono = document.getElementById("rf-icono");
const rfEtiqueta = document.getElementById("rf-etiqueta");
const nnPorcentaje = document.getElementById("nn-porcentaje");
const nnIcono = document.getElementById("nn-icono");
const nnEtiqueta = document.getElementById("nn-etiqueta");
const nnProbClase = document.getElementById("nn-prob-clase");

let svg = null;
let aguja = null;

// Punto del arco para una proporción 0..1 y un radio dado.
function punto(proporcion, radio) {
  const angulo = Math.PI * (1 - proporcion);
  return [CX + radio * Math.cos(angulo), CY - radio * Math.sin(angulo)];
}

function elemento(nombre, atributos) {
  const el = document.createElementNS(NS, nombre);
  for (const [clave, valor] of Object.entries(atributos)) el.setAttribute(clave, valor);
  return el;
}

// Dibuja el manómetro una sola vez (zonas, marcas y aguja).
function construir() {
  svg = elemento("svg", {
    class: "manometro",
    viewBox: "0 0 340 190",
    role: "img",
    "aria-label": "Manómetro de probabilidad de falla de la red neuronal, sin lectura",
  });

  for (const zona of ZONAS) {
    const [x0, y0] = punto(zona.desde, R);
    const [x1, y1] = punto(zona.hasta, R);
    svg.append(elemento("path", { class: `zona ${zona.clase}`, d: `M ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1}` }));
  }

  for (const marca of MARCAS) {
    const [x, y] = punto(marca.valor, R + 26);
    const texto = elemento("text", { class: "marca", x, y, "text-anchor": "middle", dy: "0.35em" });
    texto.textContent = marca.texto;
    svg.append(texto);
  }

  aguja = elemento("g", { class: "aguja" });
  aguja.append(
    elemento("line", { x1: CX, y1: CY, x2: CX, y2: CY - (R - 6) }),
    elemento("circle", { cx: CX, cy: CY, r: 10 })
  );
  svg.append(aguja);

  document.getElementById("manometro").append(svg);
}

function moverAguja(proporcion) {
  aguja.style.transform = `rotate(${-90 + 180 * proporcion}deg)`;
}

export function reiniciarDiagnostico() {
  tarjetaRF.dataset.nivel = "ninguno";
  tarjetaNN.dataset.nivel = "ninguno";
  banner.dataset.coincide = "ninguno";
  banner.textContent = "Completa las condiciones y presiona «Predecir con ambos modelos».";
  moverAguja(0);
  svg.setAttribute("aria-label", "Manómetro de probabilidad de falla de la red neuronal, sin lectura");
  rfIcono.textContent = "?";
  rfEtiqueta.textContent = "Sin predicción";
  nnPorcentaje.textContent = "Sin datos";
  nnIcono.textContent = "?";
  nnEtiqueta.textContent = "Sin predicción";
  nnProbClase.textContent = "";
  meta.textContent = "";
}

// Recibe la respuesta de POST /predicciones (forma nueva con dos modelos).
export function mostrarDiagnostico(prediccion) {
  const { random_forest: rf, red_neuronal: red } = prediccion;

  // Banner de coincidencia
  banner.dataset.coincide = prediccion.coinciden ? "si" : "no";
  banner.textContent = prediccion.coinciden ? "Ambos modelos coinciden" : "Los modelos NO coinciden";

  // Tarjeta Random Forest (solo la clase predicha)
  const nivelRF = clasificarRF(rf);
  tarjetaRF.dataset.nivel = nivelRF;
  rfIcono.textContent = ICONOS[nivelRF];
  rfEtiqueta.textContent = rf.etiqueta;

  // Tarjeta red neuronal: manómetro con la probabilidad de falla p
  const nivelRed = clasificarRed(red);
  const p = Math.min(Math.max(red.probabilidad_falla, 0), 1);
  tarjetaNN.dataset.nivel = nivelRed;
  moverAguja(p);
  svg.setAttribute("aria-label", `Manómetro de probabilidad de falla de la red neuronal: ${formatearPorcentaje(p)}`);
  nnPorcentaje.textContent = formatearPorcentaje(p);
  nnIcono.textContent = ICONOS[nivelRed];
  // "Vigilar" solo cambia el color/texto; la clase predicha sigue siendo red.etiqueta.
  nnEtiqueta.textContent = nivelRed === "vigilar" ? `${red.etiqueta} (vigilar)` : red.etiqueta;
  nnProbClase.textContent = `Probabilidad de '${red.etiqueta}': ${formatearPorcentaje(red.probabilidad_clase_predicha)}`;

  const fecha = formatearFechaHora(prediccion.creado_en);
  meta.textContent = `Predicción n.º ${prediccion.id}${fecha ? `, ${fecha}` : ""}`;
}

export function iniciarDiagnostico() {
  construir();
  reiniciarDiagnostico();
}
