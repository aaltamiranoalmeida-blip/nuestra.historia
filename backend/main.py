from fastapi import FastAPI, Request, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import json
import os
import shutil
from datetime import datetime

app = FastAPI(title="Nuestra Historia API - Edición Completa")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Asegurar que exista la carpeta de fotos y servirla por HTTP
os.makedirs("assets/fotos", exist_ok=True)
app.mount("/assets", StaticFiles(directory="assets"), name="assets")

ARCHIVO_DB = "datos_pareja.json"

def cargar_datos():
    if not os.path.exists(ARCHIVO_DB):
        return {
            "album": [
                {
                    "imagen": "assets/fotos/foto1.png",
                    "fecha": "Nuestro Comienzo",
                    "titulo": "Nuestra Primera Foto",
                    "texto": "Aquí empieza nuestra historia. Cada foto que subamos desde el celular o la PC quedará guardada en este libro para siempre."
                }
            ],
            "notas": [],
            "eventos": {},
            "visitas": []
        }
    with open(ARCHIVO_DB, "r", encoding="utf-8") as f:
        data = json.load(f)
        if "album" not in data:
            data["album"] = []
        return data

def guardar_datos(datos):
    with open(ARCHIVO_DB, "w", encoding="utf-8") as f:
        json.dump(datos, f, indent=4, ensure_ascii=False)

class Nota(BaseModel):
    titulo: str
    contenido: str
    categoria: str = "💌 Carta"

class EventoDia(BaseModel):
    fecha_key: str
    descripcion: str

@app.get("/api/telemetria")
async def obtener_telemetria(request: Request):
    datos = cargar_datos()
    ip_cliente = request.headers.get("x-forwarded-for") or request.client.host
    user_agent = request.headers.get("user-agent", "Desconocido")
    
    registro = {
        "ip": ip_cliente,
        "dispositivo": user_agent[:55],
        "hora": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }
    datos["visitas"].insert(0, registro)
    datos["visitas"] = datos["visitas"][:12]
    guardar_datos(datos)
    
    return {
        "estado": "Online",
        "ip_actual": ip_cliente,
        "total_fotos": len(datos["album"]),
        "total_notas": len(datos["notas"]),
        "total_citas": len(datos["eventos"]),
        "historial_conexiones": datos["visitas"]
    }

@app.get("/api/datos")
async def obtener_todo():
    return cargar_datos()

# SUBIDA DE FOTOS DESDE CELULAR O PC (COMO AULA VIRTUAL)
@app.post("/api/album")
async def subir_recuerdo(
    titulo: str = Form(...),
    fecha: str = Form(...),
    texto: str = Form(...),
    foto: UploadFile = File(...)
):
    datos = cargar_datos()
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    nombre_limpio = f"recuerdo_{timestamp}_{foto.filename.replace(' ', '_')}"
    ruta_guardado = os.path.join("assets", "fotos", nombre_limpio)

    with open(ruta_guardado, "wb") as buffer:
        shutil.copyfileobj(foto.file, buffer)

    nuevo_recuerdo = {
        "imagen": f"assets/fotos/{nombre_limpio}",
        "fecha": fecha,
        "titulo": titulo,
        "texto": texto
    }
    datos["album"].append(nuevo_recuerdo)
    guardar_datos(datos)
    return {"ok": True, "recuerdo": nuevo_recuerdo}

@app.delete("/api/album/{indice}")
async def eliminar_recuerdo(indice: int):
    datos = cargar_datos()
    if 0 <= indice < len(datos["album"]):
        datos["album"].pop(indice)
        guardar_datos(datos)
    return {"ok": True}

@app.post("/api/notas")
async def agregar_nota(nota: Nota):
    datos = cargar_datos()
    datos["notas"].insert(0, {
        "titulo": nota.titulo,
        "contenido": nota.contenido,
        "categoria": nota.categoria,
        "fecha": datetime.now().strftime("%d/%m/%Y %H:%M")
    })
    guardar_datos(datos)
    return {"ok": True}

@app.delete("/api/notas/{indice}")
async def eliminar_nota(indice: int):
    datos = cargar_datos()
    if 0 <= indice < len(datos["notas"]):
        datos["notas"].pop(indice)
        guardar_datos(datos)
    return {"ok": True}

@app.post("/api/eventos")
async def guardar_evento(evento: EventoDia):
    datos = cargar_datos()
    if evento.descripcion.strip():
        datos["eventos"][evento.fecha_key] = evento.descripcion.strip()
    else:
        datos["eventos"].pop(evento.fecha_key, None)
    guardar_datos(datos)
    return {"ok": True}