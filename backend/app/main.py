"""
Backend de la app "Red neuronal vs Random Forest" (mantenimiento predictivo).
Con UN solo formulario se predice con DOS modelos y se devuelven ambos resultados.
"""
import json
import os

# Debe ir ANTES de importar keras: oculta los mensajes informativos de TensorFlow.
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

from datetime import datetime, timezone
from pathlib import Path
from typing import List

import joblib
import numpy as np
import pandas as pd
import keras
from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .auth import EXPIRA_MINUTOS, crear_token, obtener_usuario_actual, verificar_credenciales
from .schemas import EntradaPrediccion, LoginRequest

BASE_DIR = Path(__file__).resolve().parent
MODELOS_DIR = BASE_DIR / "models"
FRONTEND_DIR = BASE_DIR.parent.parent / "frontend"

app = FastAPI(
    title="API de Prediccion de Fallas - Mantenimiento Predictivo",
    version="2.0.0",
    description=(
        "Compara un Random Forest (tuneado) y una red neuronal (Keras) entrenados "
        "sobre el dataset AI4I 2020 para predecir fallas de maquinas industriales."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- Carga de los 4 archivos exportados por el notebook (una sola vez) ----------
with open(MODELOS_DIR / "metricas.json", encoding="utf-8") as f:
    METRICAS = json.load(f)
UMBRAL = float(METRICAS["umbral"])  # umbral de decision de la red (0.5)
COLUMNAS = METRICAS["columnas_entrada"]  # orden exacto de columnas que esperan los modelos

modelo_rf = joblib.load(MODELOS_DIR / "modelo_mantenimiento_predictivo.pkl")  # Pipeline completo
preprocesador_red = joblib.load(MODELOS_DIR / "preprocesador_red.joblib")  # solo preprocesa
modelo_red = keras.models.load_model(MODELOS_DIR / "modelo_red.keras")

historial: List[dict] = []
contador_id = 0


def _etiqueta(clase: int) -> str:
    return "Falla" if clase == 1 else "No falla"


def _mapear_columnas(entrada: EntradaPrediccion) -> pd.DataFrame:
    """Convierte la entrada de la API a un DataFrame con los nombres de columna del entrenamiento."""
    fila = {
        "Type": entrada.tipo,
        "Air temperature [K]": entrada.temperatura_aire_k,
        "Process temperature [K]": entrada.temperatura_proceso_k,
        "Rotational speed [rpm]": entrada.velocidad_rotacional_rpm,
        "Torque [Nm]": entrada.torque_nm,
        "Tool wear [min]": entrada.desgaste_herramienta_min,
    }
    # Se ordena segun metricas.json para garantizar el orden usado al entrenar.
    return pd.DataFrame([fila])[COLUMNAS]


@app.exception_handler(RequestValidationError)
async def manejador_validacion(request: Request, exc: RequestValidationError):
    """Devuelve 400 con un JSON uniforme cuando la entrada no cumple el esquema (en vez del 422 por defecto)."""
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content={"status": "error", "error": "Datos invalidos", "details": exc.errors()},
    )


@app.get("/api/v1/salud", tags=["sistema"])
def salud():
    """Prueba de vida: el frontend la consulta para mostrar si el servicio esta disponible."""
    return {"status": "ok", "message": "Servicio disponible", "data": None}


@app.post("/api/v1/auth/login", tags=["auth"])
def login(payload: LoginRequest):
    """Valida usuario y contrasena y entrega un JWT para los endpoints protegidos."""
    if not verificar_credenciales(payload.usuario, payload.contrasena):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales invalidas")
    token = crear_token(payload.usuario)
    return {
        "status": "ok",
        "message": "Autenticado",
        "data": {"access_token": token, "token_type": "bearer", "expira_en_minutos": EXPIRA_MINUTOS},
    }


@app.get("/api/v1/metricas", tags=["modelos"])
def obtener_metricas():
    """Metricas de prueba exportadas por el notebook. Publico (sin autenticacion)."""
    return METRICAS


@app.post("/api/v1/predicciones", status_code=status.HTTP_201_CREATED, tags=["predicciones"])
def crear_prediccion(entrada: EntradaPrediccion, usuario: str = Depends(obtener_usuario_actual)):
    """Predice con Random Forest y red neuronal, guarda el resultado en el historial y lo devuelve."""
    global contador_id
    X = _mapear_columnas(entrada)

    # Modelo 1: Random Forest (el Pipeline ya incluye el preprocesamiento).
    clase_rf = int(modelo_rf.predict(X)[0])

    # Modelo 2: red neuronal. Primero se preprocesa y se pasa a matriz densa float32.
    m = preprocesador_red.transform(X)
    x_red = np.asarray(m.toarray() if hasattr(m, "toarray") else m, dtype="float32")
    p = float(modelo_red.predict(x_red, verbose=0)[0][0])  # probabilidad de falla
    clase_red = int(p >= UMBRAL)

    contador_id += 1
    registro = {
        "id": contador_id,
        "entrada": entrada.model_dump(),
        "random_forest": {"prediccion": clase_rf, "etiqueta": _etiqueta(clase_rf)},
        "red_neuronal": {
            "prediccion": clase_red,
            "etiqueta": _etiqueta(clase_red),
            "probabilidad_falla": round(p, 4),
            # probabilidad de la clase que la red eligio
            "probabilidad_clase_predicha": round(p if clase_red == 1 else 1 - p, 4),
        },
        "coinciden": clase_rf == clase_red,
        "creado_en": datetime.now(timezone.utc),
    }
    historial.append(registro)

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={"status": "ok", "message": "Prediccion generada", "data": jsonable_encoder(registro)},
    )


@app.get("/api/v1/predicciones", tags=["predicciones"])
def listar_predicciones(
    usuario: str = Depends(obtener_usuario_actual),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """Historial paginado en memoria, del mas antiguo al mas reciente (el frontend lo muestra al reves)."""
    inicio = (page - 1) * limit
    fin = inicio + limit
    items = historial[inicio:fin]
    return {
        "status": "ok",
        "message": "Historial de predicciones",
        "data": {
            "items": jsonable_encoder(items),
            "pagina": page,
            "limite": limit,
            "total": len(historial),
        },
    }


if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
