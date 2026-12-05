// Tabla de métricas de prueba. Los números vienen de GET /api/v1/metricas
// (archivo metricas.json exportado por el notebook); aquí no se escribe ninguno.
import { obtenerMetricas } from "./api.js";
import { mostrarError, ocultar } from "./ui.js";

// Filas de la tabla: clave en el JSON y nombre visible.
const FILAS = [
  { clave: "accuracy", nombre: "Accuracy" },
  { clave: "precision", nombre: "Precision" },
  { clave: "recall", nombre: "Recall" },
  { clave: "f1", nombre: "F1" },
  { clave: "auc", nombre: "AUC" },
];

const cuerpo = document.querySelector("#tabla-metricas tbody");
const contenedor = document.getElementById("met-contenedor");
const nota = document.getElementById("met-nota");
const datos = document.getElementById("met-datos");
const errorMet = document.getElementById("met-error");

const formato3 = (v) => Number(v).toFixed(3);

function celda(texto, clase) {
  const td = document.createElement("td");
  td.textContent = texto;
  td.className = clase;
  return td;
}

function pintar(m) {
  document.getElementById("met-col-rf").textContent = m.modelo_tradicional.nombre;
  document.getElementById("met-col-nn").textContent = m.red_neuronal.nombre;

  cuerpo.replaceChildren();
  for (const { clave, nombre } of FILAS) {
    const a = m.modelo_tradicional[clave];
    const b = m.red_neuronal[clave];
    const fila = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = nombre;
    // El mejor valor de la fila se resalta (en empate, ninguno).
    fila.append(
      th,
      celda(formato3(a), a > b ? "num mejor" : "num"),
      celda(formato3(b), b > a ? "num mejor" : "num")
    );
    cuerpo.append(fila);
  }

  nota.textContent = m.evaluacion;
  datos.textContent = `Conjunto de prueba: ${m.n_prueba} registros, ${m.fallas_en_prueba} con falla real. Umbral de decisión: ${m.umbral}. En negrita con marca, el mejor valor de cada fila.`;
  contenedor.classList.remove("oculto");
}

export async function cargarMetricas() {
  ocultar(errorMet);
  try {
    const res = await obtenerMetricas();
    if (!res.ok || !res.datos) throw new Error("respuesta no válida");
    pintar(res.datos);
  } catch (err) {
    nota.textContent = "";
    mostrarError(errorMet, "No se pudieron cargar las métricas. Revisa que el servidor esté corriendo.");
  }
}
