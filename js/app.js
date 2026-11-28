// ==========================================
// 0. CONTADOR DE DÍAS JUNTOS
// ==========================================
function actualizarContadorDias() {
    const fechaInicioStr = localStorage.getItem("fechaInicioPareja") || "2026-01-01";
    const inicio = new Date(fechaInicioStr);
    const hoy = new Date();
    const diferencia = Math.floor((hoy - inicio) / (1000 * 60 * 60 * 24));
    document.getElementById("dias-juntos").textContent = diferencia >= 0 ? diferencia : 0;
}

function configurarFechaInicio() {
    const actual = localStorage.getItem("fechaInicioPareja") || "2026-01-01";
    const nueva = prompt("Escribe la fecha en que empezaron (Formato: AAAA-MM-DD):", actual);
    if (nueva && /^\d{4}-\d{2}-\d{2}$/.test(nueva)) {
        localStorage.setItem("fechaInicioPareja", nueva);
        actualizarContadorDias();
    }
}

// ==========================================
// 1. NAVEGACIÓN ENTRE SECCIONES
// ==========================================
function abrirSeccion(idSeccion) {
    document.getElementById("menu-principal").style.display = "none";
    const vistas = ["vista-album", "vista-notas", "vista-calendario", "vista-dashboard"];
    vistas.forEach(id => document.getElementById(id).className = "vista-oculta");
    document.getElementById(idSeccion).className = "vista-activa";

    if (idSeccion === "vista-dashboard") actualizarDashboard();
}

function volverMenu() {
    const vistas = ["vista-album", "vista-notas", "vista-calendario", "vista-dashboard"];
    vistas.forEach(id => document.getElementById(id).className = "vista-oculta");
    document.getElementById("menu-principal").style.display = "grid";
}

// ==========================================
// 2. ÁLBUM TIPO LIBRO Y SUBIDA DESDE CELULAR
// ==========================================
let paginasAlbum = [
    {
        imagen: "assets/fotos/foto1.png",
        fecha: "El comienzo",
        titulo: "El inicio del Album sin final.",
        texto: "Aquí empieza nuestra historia. Toca '+ Subir Foto / Recuerdo' para agregar nuestras citas."
    }
];
let paginaActual = 0;

function toggleFormularioFoto() {
    const panel = document.getElementById("panel-subir-foto");
    panel.className = panel.className === "panel-subida-oculto" ? "panel-subida-activa" : "panel-subida-oculto";
}

function previsualizarFoto(event) {
    const archivo = event.target.files[0];
    const preview = document.getElementById("preview-foto");
    if (archivo) {
        preview.src = URL.createObjectURL(archivo);
        preview.className = "preview-activa";
    }
}

async function subirNuevoRecuerdo() {
    const archivoInput = document.getElementById("input-archivo-foto");
    const titulo = document.getElementById("input-titulo-foto").value.trim();
    const fecha = document.getElementById("input-fecha-foto").value;
    const texto = document.getElementById("input-texto-foto").value.trim();

    if (!archivoInput.files[0] || !titulo || !fecha || !texto) {
        alert("Por favor selecciona una foto, ponle título, fecha y escribe la dedicatoria.");
        return;
    }

    const archivo = archivoInput.files[0];
    const formData = new FormData();
    formData.append("titulo", titulo);
    formData.append("fecha", fecha);
    formData.append("texto", texto);
    formData.append("foto", archivo);

    let subidoAlServidor = false;
    try {
        const res = await fetch(`${getApiUrl()}/api/album`, {
            method: "POST",
            body: formData
        });
        if (res.ok) {
            const data = await res.json();
            // Construir ruta completa hacia FastAPI
            data.recuerdo.imagen = `${getApiUrl()}/${data.recuerdo.imagen}`;
            paginasAlbum.push(data.recuerdo);
            subidoAlServidor = true;
        }
    } catch (e) {}

    // Si FastAPI no está conectado, guardar en el navegador usando FileReader
    if (!subidoAlServidor) {
        const reader = new FileReader();
        reader.onload = function(e) {
            paginasAlbum.push({ imagen: e.target.result, fecha, titulo, texto });
            localStorage.setItem("albumLocal", JSON.stringify(paginasAlbum));
            paginaActual = paginasAlbum.length - 1;
            renderizarPaginaLibro();
        };
        reader.readAsDataURL(archivo);
    } else {
        paginaActual = paginasAlbum.length - 1;
        renderizarPaginaLibro();
    }

    // Limpiar formulario
    archivoInput.value = "";
    document.getElementById("preview-foto").className = "preview-oculta";
    document.getElementById("input-titulo-foto").value = "";
    document.getElementById("input-fecha-foto").value = "";
    document.getElementById("input-texto-foto").value = "";
    toggleFormularioFoto();
}

function renderizarPaginaLibro() {
    if (paginasAlbum.length === 0) return;
    const p = paginasAlbum[paginaActual];
    document.getElementById("libro-foto").src = p.imagen;
    document.getElementById("libro-fecha").textContent = p.fecha;
    document.getElementById("libro-titulo").textContent = p.titulo;
    document.getElementById("libro-texto").textContent = p.texto;
    document.getElementById("indicador-pagina").textContent = `Página ${paginaActual + 1} de ${paginasAlbum.length}`;
}

function cambiarPagina(direccion) {
    paginaActual += direccion;
    if (paginaActual < 0) paginaActual = paginasAlbum.length - 1;
    if (paginaActual >= paginasAlbum.length) paginaActual = 0;
    renderizarPaginaLibro();
}

async function eliminarPaginaActual() {
    if (paginasAlbum.length <= 1) {
        alert("Debe quedar al menos una página en el álbum.");
        return;
    }
    if (!confirm("¿Seguro que deseas quitar esta página del libro?")) return;

    try {
        await fetch(`${getApiUrl()}/api/album/${paginaActual}`, { method: "DELETE" });
    } catch (e) {}

    paginasAlbum.splice(paginaActual, 1);
    localStorage.setItem("albumLocal", JSON.stringify(paginasAlbum));
    paginaActual = Math.max(0, paginaActual - 1);
    renderizarPaginaLibro();
}

// ==========================================
// 3. SINCRONIZACIÓN CON FASTAPI
// ==========================================
function getApiUrl() {
    return document.getElementById("url-api").value.trim().replace(/\/$/, "");
}

async function sincronizarDesdeServidor() {
    const localAlbum = JSON.parse(localStorage.getItem("albumLocal"));
    if (localAlbum && localAlbum.length > 0) paginasAlbum = localAlbum;

    try {
        const res = await fetch(`${getApiUrl()}/api/datos`);
        if (res.ok) {
            const datos = await res.json();
            if (datos.album && datos.album.length > 0) {
                paginasAlbum = datos.album.map(item => ({
                    ...item,
                    imagen: item.imagen.startsWith("assets/fotos/recuerdo_") ? `${getApiUrl()}/${item.imagen}` : item.imagen
                }));
            }
            localStorage.setItem("notasPareja", JSON.stringify(datos.notas));
            localStorage.setItem("eventosCalendario", JSON.stringify(datos.eventos));
        }
    } catch (e) {}

    renderizarPaginaLibro();
    mostrarNotas();
    generarCalendarioAnual();
}

// ==========================================
// 4. NOTAS Y CARTAS
// ==========================================
async function guardarNota() {
    const categoria = document.getElementById("categoria-nota").value;
    const titulo = document.getElementById("titulo-nota").value.trim();
    const contenido = document.getElementById("contenido-nota").value.trim();

    if (!titulo || !contenido) {
        alert("Escribe un título y un mensaje.");
        return;
    }

    let notas = JSON.parse(localStorage.getItem("notasPareja")) || [];
    const fechaHoy = new Date().toLocaleDateString();
    notas.unshift({ categoria, titulo, contenido, fecha: fechaHoy });
    localStorage.setItem("notasPareja", JSON.stringify(notas));

    try {
        await fetch(`${getApiUrl()}/api/notas`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ categoria, titulo, contenido })
        });
    } catch (e) {}

    document.getElementById("titulo-nota").value = "";
    document.getElementById("contenido-nota").value = "";
    mostrarNotas();
}

function mostrarNotas() {
    const muro = document.getElementById("muro-notas");
    muro.innerHTML = "";
    let notas = JSON.parse(localStorage.getItem("notasPareja")) || [];

    if (notas.length === 0) {
        notas = [{ categoria: "💌 Bienvenida", titulo: "Nuestro muro de notas", contenido: "Aquí podemos dejarnos cartas y recordatorios de nuestras salidas.", fecha: "Hoy" }];
    }

    notas.forEach((nota, index) => {
        const div = document.createElement("div");
        div.className = "nota-card";
        div.innerHTML = `
            <button class="btn-borrar-nota" onclick="borrarNota(${index})">✕</button>
            <span class="nota-badge">${nota.categoria || "💌 Nota"}</span>
            <h4>${nota.titulo}</h4>
            <p>${nota.contenido}</p>
            <span class="nota-fecha">${nota.fecha || ""}</span>
        `;
        muro.appendChild(div);
    });
}

async function borrarNota(index) {
    let notas = JSON.parse(localStorage.getItem("notasPareja")) || [];
    notas.splice(index, 1);
    localStorage.setItem("notasPareja", JSON.stringify(notas));

    try {
        await fetch(`${getApiUrl()}/api/notas/${index}`, { method: "DELETE" });
    } catch (e) {}

    mostrarNotas();
}

// ==========================================
// 5. CALENDARIO ANUAL Y RESUMEN DE CITAS
// ==========================================
const anio = new Date().getFullYear();
let fechaSeleccionadaKey = "";
const nombresMeses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function generarCalendarioAnual() {
    document.getElementById("anio-actual").textContent = anio;
    const grid = document.getElementById("grid-anual");
    grid.innerHTML = "";
    const eventos = JSON.parse(localStorage.getItem("eventosCalendario")) || {};

    for (let mes = 0; mes < 12; mes++) {
        const mesCard = document.createElement("div");
        mesCard.className = "mes-card";
        const primerDia = new Date(anio, mes, 1).getDay();
        const diasEnMes = new Date(anio, mes + 1, 0).getDate();

        let htmlDias = `<h3>${nombresMeses[mes]}</h3>
            <div class="dias-semana"><span>D</span><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span></div>
            <div class="dias-mes">`;

        for (let i = 0; i < primerDia; i++) htmlDias += `<span></span>`;

        for (let dia = 1; dia <= diasEnMes; dia++) {
            const key = `${anio}-${mes + 1}-${dia}`;
            const tieneEvento = eventos[key] ? "dia-ocupado" : "";
            const tituloHover = eventos[key] ? `title="${eventos[key]}"` : "";
            htmlDias += `<div class="dia-celda ${tieneEvento}" ${tituloHover} onclick="abrirModalDia('${key}', '${dia} de ${nombresMeses[mes]}')">${dia}</div>`;
        }

        htmlDias += `</div>`;
        mesCard.innerHTML = htmlDias;
        grid.appendChild(mesCard);
    }

    // Actualizar lista resumen debajo del calendario
    const listaResumen = document.getElementById("lista-citas-resumen");
    listaResumen.innerHTML = "";
    const claves = Object.keys(eventos).sort();
    if (claves.length === 0) {
        listaResumen.innerHTML = "<li>Aún no hay fechas reservadas. Toca un día arriba para agendar.</li>";
    } else {
        claves.forEach(k => {
            const partes = k.split("-");
            const nombreMes = nombresMeses[parseInt(partes[1]) - 1];
            listaResumen.innerHTML += `<li><strong>📅 ${partes[2]} de ${nombreMes} ${partes[0]}:</strong> <span>${eventos[k]}</span></li>`;
        });
    }
}

function abrirModalDia(key, textoFecha) {
    fechaSeleccionadaKey = key;
    const eventos = JSON.parse(localStorage.getItem("eventosCalendario")) || {};
    document.getElementById("modal-fecha-titulo").textContent = textoFecha;
    document.getElementById("input-evento-dia").value = eventos[key] || "";
    document.getElementById("modal-dia").className = "modal-activo";
}

function cerrarModal() { document.getElementById("modal-dia").className = "modal-oculto"; }

async function guardarEventoDia() {
    const texto = document.getElementById("input-evento-dia").value.trim();
    let eventos = JSON.parse(localStorage.getItem("eventosCalendario")) || {};

    if (texto) eventos[fechaSeleccionadaKey] = texto;
    else delete eventos[fechaSeleccionadaKey];

    localStorage.setItem("eventosCalendario", JSON.stringify(eventos));

    try {
        await fetch(`${getApiUrl()}/api/eventos`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fecha_key: fechaSeleccionadaKey, descripcion: texto })
        });
    } catch (e) {}

    cerrarModal();
    generarCalendarioAnual();
}

async function borrarEventoDia() {
    document.getElementById("input-evento-dia").value = "";
    await guardarEventoDia();
}

// ==========================================
// 6. DASHBOARD TELEMÁTICO
// ==========================================
function detectarDispositivo() {
    const ancho = window.innerWidth;
    if (ancho <= 480) return `Celular (${ancho}px)`;
    if (ancho <= 900) return `Tablet (${ancho}px)`;
    return `Computadora (${ancho}px)`;
}

async function actualizarDashboard() {
    document.getElementById("dash-dispositivo").textContent = detectarDispositivo();
    const inicio = performance.now();

    try {
        const res = await fetch(`${getApiUrl()}/api/telemetria`);
        const fin = performance.now();
        const data = await res.json();

        document.getElementById("dash-estado").textContent = "🟢 Conectado (FastAPI)";
        document.getElementById("dash-ip").textContent = data.ip_actual;
        document.getElementById("dash-latencia").textContent = `${Math.round(fin - inicio)} ms`;

        const tbody = document.getElementById("tbody-conexiones");
        tbody.innerHTML = "";
        data.historial_conexiones.forEach(item => {
            tbody.innerHTML += `<tr><td>${item.ip}</td><td>${item.dispositivo}</td><td>${item.hora}</td></tr>`;
        });
    } catch (error) {
        document.getElementById("dash-estado").textContent = "🟡 Modo Estático (Sin API)";
        document.getElementById("dash-latencia").textContent = "Local";
        try {
            const ipRes = await fetch("https://api.ipify.org?format=json");
            const ipData = await ipRes.json();
            document.getElementById("dash-ip").textContent = ipData.ip;
        } catch (e) {
            document.getElementById("dash-ip").textContent = "127.0.0.1 (Local)";
        }
    }
}

window.onload = function() {
    actualizarContadorDias();
    sincronizarDesdeServidor();
};