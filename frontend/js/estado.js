import { salud } from "./api.js";

// Indicador visual de si el servidor responde (GET /salud).
const indicador = document.getElementById("estado-servicio");
const texto = document.getElementById("estado-texto");

// Pinta el indicador como disponible o caído.
function fijar(disponible) {
  indicador.dataset.estado = disponible ? "ok" : "caido";
  texto.textContent = disponible ? "Servicio disponible" : "Sin conexión con el servicio";
}

// Consulta /salud una vez; cualquier fallo de red cuenta como caído.
export async function comprobarServicio() {
  try {
    const res = await salud();
    fijar(res.ok);
  } catch (err) {
    fijar(false);
  }
}

// Comprueba al cargar y cada 30 s (solo si la pestaña está visible, para no gastar red).
export function vigilarServicio() {
  comprobarServicio();
  setInterval(() => {
    if (!document.hidden) comprobarServicio();
  }, 30000);
}
