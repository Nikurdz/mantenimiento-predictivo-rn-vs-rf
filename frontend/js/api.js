const API_BASE = "/api/v1";
const CLAVE_TOKEN = "mp_token";

// Token JWT en memoria (y en sessionStorage para sobrevivir a recargas).
let token = null;
let alSesionVencida = () => {};

// Error de red (servidor inalcanzable), distinto de una respuesta HTTP con error.
export class ErrorRed extends Error {}

// Lee el token guardado; devuelve null si el navegador bloquea el almacenamiento.
function leerAlmacen() {
  try {
    return sessionStorage.getItem(CLAVE_TOKEN);
  } catch (err) {
    return null;
  }
}

// Guarda o borra el token en sessionStorage.
function escribirAlmacen(valor) {
  try {
    if (valor) sessionStorage.setItem(CLAVE_TOKEN, valor);
    else sessionStorage.removeItem(CLAVE_TOKEN);
  } catch (err) {
    // sin almacenamiento: la sesión vive solo mientras no se recargue la página
  }
}

// Recupera la sesión guardada; true si había token.
export function restaurarToken() {
  token = leerAlmacen();
  return token !== null;
}

// Guarda el token nuevo (o null para cerrar sesión).
export function fijarToken(nuevo) {
  token = nuevo;
  escribirAlmacen(nuevo);
}

// Registra qué hacer cuando el servidor rechaza el token.
export function alVencerSesion(manejador) {
  alSesionVencida = manejador;
}

// 401/403 significa token inválido o vencido.
export function sesionVencida(res) {
  return res.status === 401 || res.status === 403;
}

// Único punto de acceso al servidor: devuelve { ok, status, datos } sin lanzar por errores HTTP.
async function solicitar(ruta, { metodo = "GET", cuerpo, protegida = false } = {}) {
  const cabeceras = {};
  if (cuerpo !== undefined) cabeceras["Content-Type"] = "application/json";
  if (protegida) cabeceras.Authorization = `Bearer ${token}`;

  let resp;
  try {
    resp = await fetch(API_BASE + ruta, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch (err) {
    throw new ErrorRed("Sin conexión con el servidor");
  }

  let datos = null;
  try {
    datos = await resp.json();
  } catch (err) {
    // cuerpo vacío o no JSON
  }

  const res = { ok: resp.ok, status: resp.status, datos };
  if (protegida && sesionVencida(res)) alSesionVencida();
  return res;
}

// GET /salud: ¿responde el servidor?
export function salud() {
  return solicitar("/salud");
}

// POST /auth/login: devuelve el token si las credenciales son válidas.
export function login(usuario, contrasena) {
  return solicitar("/auth/login", { metodo: "POST", cuerpo: { usuario, contrasena } });
}

// POST /predicciones: predice con ambos modelos (requiere token).
export function crearPrediccion(entrada) {
  return solicitar("/predicciones", { metodo: "POST", cuerpo: entrada, protegida: true });
}

// GET /predicciones: historial paginado (requiere token).
export function listarPredicciones(page, limit) {
  return solicitar(`/predicciones?page=${page}&limit=${limit}`, { protegida: true });
}

// GET /metricas: pública, no necesita token.
export function obtenerMetricas() {
  return solicitar("/metricas");
}
