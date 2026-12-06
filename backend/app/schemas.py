"""
Esquemas pydantic de las peticiones de la API (ver README.md para el contrato).
Validan la entrada de POST /predicciones y de POST /auth/login.
"""
from typing import Literal

from pydantic import BaseModel, Field


class EntradaPrediccion(BaseModel):
    tipo: Literal["L", "M", "H"] = Field(
        ..., description="Calidad del producto: L=baja, M=media, H=alta"
    )
    temperatura_aire_k: float = Field(..., gt=0, description="Temperatura del aire (Kelvin)")
    temperatura_proceso_k: float = Field(..., gt=0, description="Temperatura del proceso (Kelvin)")
    velocidad_rotacional_rpm: float = Field(..., gt=0, description="Velocidad rotacional (RPM)")
    torque_nm: float = Field(..., ge=0, description="Torque (Newton-metro)")
    desgaste_herramienta_min: float = Field(..., ge=0, description="Desgaste de la herramienta (minutos)")


class LoginRequest(BaseModel):
    usuario: str
    contrasena: str
