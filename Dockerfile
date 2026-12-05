# Imagen Linux de la app, para probar en local el mismo entorno que el servidor (Render).
# Python 3.12: scikit-learn 1.6.1 y TensorFlow no tienen ruedas para 3.14.
FROM python:3.12-slim

# Hugging Face ejecuta el contenedor con el usuario de id 1000
RUN useradd -m -u 1000 user
USER user
ENV PATH=/home/user/.local/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    TF_CPP_MIN_LOG_LEVEL=2

WORKDIR /home/user/app

# Primero solo las dependencias, para aprovechar la caché de Docker
COPY --chown=user backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Código de la API, modelos exportados y frontend
COPY --chown=user backend backend
COPY --chown=user frontend frontend

# main.py busca el frontend en ../../frontend respecto a backend/app/, por eso se arranca desde backend/
WORKDIR /home/user/app/backend
EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
