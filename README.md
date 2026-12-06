# Red neuronal vs Random Forest: mantenimiento predictivo

Proyecto 3 de Inteligencia Artificial. Aplicación web que, con **un solo formulario**,
predice si una máquina industrial fallará usando **dos modelos a la vez** (un Random Forest
tuneado y una red neuronal Keras) y muestra los resultados lado a lado, junto con una tabla
de métricas de prueba leída desde un archivo exportado por el notebook.
Dataset: AI4I 2020 (`ai4i2020.csv`).

**App en línea:** <https://mantenimiento-predictivo-rn-vs-rf.onrender.com>

> Nota sobre los modelos: los que carga la app se reentrenaron con el 100 % de los datos y los
> mismos hiperparámetros, mientras que `metricas.json` guarda las métricas de prueba de los
> modelos entrenados con el 80 % (se explica en la sección 15 del notebook).

## Estructura

```
RDA3_project_IA/
├── ai4i2020.csv                                   Dataset
├── Proyecto3_Red_Neuronal_vs_Random_Forest.ipynb  Entrenamiento y exportación de modelos
├── Dockerfile                                     Imagen Linux para el despliegue
├── render.yaml                                    Configuración del despliegue en Render
├── .dockerignore                                  Archivos que no entran a la imagen
├── backend/
│   ├── requirements.txt
│   └── app/
│       ├── main.py        API FastAPI (carga modelos, endpoints, sirve el frontend)
│       ├── auth.py        Login y JWT
│       ├── schemas.py     Modelos pydantic (entrada y respuesta)
│       └── models/        Archivos exportados por el notebook (ver abajo)
└── frontend/              HTML + CSS + JavaScript sin frameworks
```

El notebook también escribe copias de los 4 archivos de modelos en la raíz del proyecto (esas
copias las ignora git); la app solo usa los de `backend/app/models/`.

## Requisitos

- **Python 3.12** (scikit-learn 1.6.1 no tiene ruedas para Python 3.14, y TensorFlow tampoco).
- Dependencias de `backend/requirements.txt` (FastAPI, scikit-learn 1.6.1, TensorFlow, etc.).

## Instalación

```powershell
py -3.12 -m venv .venv
.venv\Scripts\activate
pip install -r backend\requirements.txt
```

## Archivos de los modelos

El backend necesita estos 4 archivos en `backend\app\models\`:

- `modelo_mantenimiento_predictivo.pkl` (Random Forest, Pipeline completo)
- `preprocesador_red.joblib` (preprocesamiento de la red)
- `modelo_red.keras` (red neuronal)
- `metricas.json` (métricas de prueba, umbral y columnas de entrada)

El repositorio ya los incluye. Para regenerarlos, ejecuta el notebook completo desde la raíz
del proyecto (deja los archivos junto al notebook) y cópialos a esa carpeta:

```powershell
pip install jupyter nbconvert matplotlib
jupyter nbconvert --to notebook --execute --inplace Proyecto3_Red_Neuronal_vs_Random_Forest.ipynb
Copy-Item modelo_red.keras,preprocesador_red.joblib,modelo_mantenimiento_predictivo.pkl,metricas.json backend\app\models\
```

Los resultados de la red pueden variar un poco con otra versión de TensorFlow; las métricas
que muestra la app siempre son las de `metricas.json`.

## Ejecución

```powershell
cd backend
uvicorn app.main:app --reload
```

Abre <http://localhost:8000>. Usuario de demostración: `equipo`; la contraseña ya viene
escrita en el formulario de ingreso (`index.html`). La documentación interactiva de la API
está en <http://localhost:8000/docs>.

## Despliegue en línea (Render, plan gratuito)

La configuración está en `render.yaml` (un solo servicio web que sirve la API y el frontend).
Con TensorFlow cargado la app usa unos 350 MiB en Linux, dentro de los 512 MB del plan gratuito
(medido en un contenedor Docker limitado a 512 MB).

1. Entrar a <https://render.com> con la cuenta de GitHub.
2. **New → Blueprint**, elegir este repositorio y la rama `main`.
3. Render lee `render.yaml`, muestra el servicio con plan **Free** y genera `SECRET_KEY`. Pulsar **Apply**.
4. Cuando el estado sea **Live**, abrir la URL `https://<nombre>.onrender.com`.

A tener en cuenta: tras ~15 minutos sin visitas el servicio se duerme y la primera visita tarda
cerca de un minuto; el historial está en memoria y se borra en cada reinicio o despliegue; cada
push a `main` vuelve a desplegar.

Para probar en local la misma imagen Linux: `docker build -t rn-vs-rf .` y
`docker run -p 7860:7860 -m 512m rn-vs-rf`, luego abrir <http://localhost:7860>.

## Endpoints de la API (`/api/v1`)

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| GET | `/salud` | No | Estado del servicio |
| POST | `/auth/login` | No | Devuelve el token JWT |
| POST | `/predicciones` | JWT | Predice con ambos modelos y guarda en el historial |
| GET | `/predicciones?page=&limit=` | JWT | Historial (en memoria), del más antiguo al más reciente |
| GET | `/metricas` | No | Contenido de `metricas.json` |

Respuesta de `POST /predicciones` (dentro de `data`):

```json
{
  "id": 1,
  "entrada": {"tipo": "M", "temperatura_aire_k": 300, "temperatura_proceso_k": 310,
              "velocidad_rotacional_rpm": 1500, "torque_nm": 40, "desgaste_herramienta_min": 100},
  "random_forest": {"prediccion": 0, "etiqueta": "No falla"},
  "red_neuronal": {"prediccion": 0, "etiqueta": "No falla",
                   "probabilidad_falla": 0.002, "probabilidad_clase_predicha": 0.998},
  "coinciden": true,
  "creado_en": "2026-01-01T12:00:00Z"
}
```

El historial se devuelve del más antiguo al más reciente; el frontend lo muestra al revés (el más reciente primero).

La red predice Falla si `probabilidad_falla >= umbral` (el umbral viene de `metricas.json`).

## Equipo

Karol Moreno, David Tapia y Alisson Basantes. Curso: Inteligencia Artificial.
