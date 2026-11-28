// ==========================================
// CONFIGURACIÓN DE BASE DE DATOS EN LA NUBE (FIREBASE)
// ==========================================
const FIREBASE_URL = "PEGA_AQUI_TU_URL_DE_FIREBASE"; // Ej: https://nuestra-historia-xxx-default-rtdb.firebaseio.com

let estadoGlobal = {
    fechaInicio: "2022-11-12", // Cambia esto por su fecha real (AAAA-MM-DD)
    album: [
        {
            imagen: "assets/fotos/foto1.png",
            fecha: "El comienzo",
            titulo: "Nuestra Primera Foto",
            texto: "Aquí empieza nuestra historia. Toca '+ Subir Foto / Recuerdo' para agregar nuestras citas."
        }
    ],
    notas: [],
    eventos: {}
};

let paginaActual = 0;

// ==========================================
// 1. GUARDADO Y SINCRONIZACIÓN EN TIEMPO REAL
// ==========================================
async function guardarTodoEnNube(silencioso = false) {
    const indicador = document.getElementById("estado-sincronizacion");
    indicador.textContent = "⏳ Guardando cambios...";

    // Guardar respaldo local siempre
    localStorage.setItem("estadoParejaCompleto", JSON.stringify(estadoGlobal));

    if (!FIREBASE_URL.startsWith("http")) {
        indicador.textContent = "💾 Guardado local (Falta configurar URL Firebase)";
        if (!silencioso) alert("Cambios guardados en este navegador. Configura FIREBASE_URL en js/app.js para compartirlos entre ambos celulares.");
        return;
    }

    try {
        const res = await fetch(`${FIREBASE_URL.replace(/\/$/, "")}/pareja.json`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(estadoGlobal)
        });
        if (res.ok) {
            const hora = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            indicador.textContent = `✅ Guardado y sincronizado (${hora})`;
            if (!silencioso) alert("¡Todo guardado! Ambos ya pueden ver los cambios desde cualquier dispositivo.");
        }
    } catch (e) {
        indicador.textContent = "⚠️ Guardado local (Sin conexión a nube)";
    }
}

async function cargarTodoDesdeNube() {
    const indicador = document.getElementById("estado-sincronizacion");
    const local = JSON.parse(localStorage.getItem("estadoParejaCompleto"));
    if (local) estadoGlobal = local;

    if (FIREBASE_URL.startsWith("http")) {
        try {
            const res = await fetch(`${FIREBASE_URL.replace(/\/$/, "")}/pareja.json`);
            if (res.ok) {
                const datosNube = await res.json();
                if (datosNube) {
                    estadoGlobal = {
                        fechaInicio: datosNube.fechaInicio || estadoGlobal.fechaInicio,
                        album: datosNube.album && datosNube.album.length > 0 ? datosNube.album : estadoGlobal.album,
                        notas: datosNube.notas || [],
                        eventos: datosNube.eventos || {}
                    };
                    localStorage.setItem("estadoParejaCompleto", JSON.stringify(estadoGlobal));
                    indicador.textContent = "🟢 Sincronizado en vivo";
                } else {
                    await guardarTodoEnNube(true);
                }
            }
        } catch (e) {
            indicador.textContent = "🟡 Modo sin conexión";
        }
    } else {
        indicador.textContent = "🟡 Modo local";
    }

    actualizarContadorDias();
    renderizarPaginaLibro();
    mostrarNotas();
    generarCalendarioAnual();
}

// ==========================================
// 2. CONTADOR DE DÍAS JUNTOS (PERSISTENTE)
// ==========================================
function actualizarContadorDias() {
    const inicio = new Date(estadoGlobal.fechaInicio + "T00:00:00");
    const hoy = new Date();
    const diferencia = Math.floor((hoy - inicio) / (1000 * 60 * 60 * 24));
    document.getElementById("dias-juntos").textContent = diferencia >= 0 ? diferencia : 0;
}

async function configurarFechaInicio() {
    const nueva = prompt("Escribe la fecha en que empezaron (Formato AAAA-MM-DD):", estadoGlobal.fechaInicio);
    if (nueva && /^\d{4}-\d{2}-\d{2}$/.test(nueva)) {
        estadoGlobal.fechaInicio = nueva;
        actualizarContadorDias();
        await guardarTodoEnNube(true);
    } else if (nueva) {
        alert("Formato incorrecto. Usa AÑO-MES-DÍA, por ejemplo: 2022-11-12");
    }
}

// ==========================================
// 3. NAVEGACIÓN ENTRE SECCIONES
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
// 4. ÁLBUM TIPO LIBRO CON COMPRESIÓN DE FOTOS
// ==========================================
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

function comprimirImagen(archivo) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement("canvas");
                const maxAncho = 800;
                const escala = Math.min(1, maxAncho / img.width);
                canvas.width = img.width * escala;
                canvas.height = img.height * escala;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", 0.75));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(archivo);
    });
}

async function subirNuevoRecuerdo() {
    const archivoInput = document.getElementById("input-archivo-foto");
    const titulo = document.getElementById("input-titulo-foto").value.trim();
    const fecha = document.getElementById("input-fecha-foto").value;
    const texto = document.getElementById("input-texto-foto").value.trim();

    if (!archivoInput.files[0] || !titulo || !fecha || !texto) {
        alert("Completa la foto, título, fecha y dedicatoria.");
        return;
    }

    const imagenBase64 = await comprimirImagen(archivoInput.files[0]);
    estadoGlobal.album.push({ imagen: imagenBase64, fecha, titulo, texto });
    paginaActual = estadoGlobal.album.length - 1;

    renderizarPaginaLibro();
    await guardarTodoEnNube(true);

    archivoInput.value = "";
    document.getElementById("preview-foto").className = "preview-oculta";
    document.getElementById("input-titulo-foto").value = "";
    document.getElementById("input-fecha-foto").value = "";
    document.getElementById("input-texto-foto").value = "";
    toggleFormularioFoto();
}

function renderizarPaginaLibro() {
    if (!estadoGlobal.album || estadoGlobal.album.length === 0) return;
    const p = estadoGlobal.album[paginaActual];
    document.getElementById("libro-foto").src = p.imagen;
    document.getElementById("libro-fecha").textContent = p.fecha;
    document.getElementById("libro-titulo").textContent = p.titulo;
    document.getElementById("libro-texto").textContent = p.texto;
    document.getElementById("indicador-pagina").textContent = `Página ${paginaActual + 1} de ${estadoGlobal.album.length}`;
}

function cambiarPagina(direccion) {
    paginaActual += direccion;
    if (paginaActual < 0) paginaActual = estadoGlobal.album.length - 1;
    if (paginaActual >= estadoGlobal.album.length) paginaActual = 0;
    renderizarPaginaLibro();
}

async function eliminarPaginaActual() {
    if (estadoGlobal.album.length <= 1) {
        alert("Debe quedar al menos una página en el álbum.");
        return;
    }
    if (!confirm("¿Seguro que deseas quitar esta página del libro?")) return;
    estadoGlobal.album.splice(paginaActual, 1);
    paginaActual = Math.max(0, paginaActual - 1);
    renderizarPaginaLibro();
    await guardarTodoEnNube(true);
}

// ==========================================
// 5. NOTAS Y CARTAS
// ==========================================
async function guardarNota() {
    const categoria = document.getElementById("categoria-nota").value;
    const titulo = document.getElementById("titulo-nota").value.trim();
    const contenido = document.getElementById("contenido-nota").value.trim();

    if (!titulo || !contenido) {
        alert("Escribe un título y un mensaje.");
        return;
    }

    estadoGlobal.notas.unshift({
        categoria,
        titulo,
        contenido,
        fecha: new Date().toLocaleDateString()
    });

    document.getElementById("titulo-nota").value = "";
    document.getElementById("contenido-nota").value = "";
    mostrarNotas();
    await guardarTodoEnNube(true);
}

function mostrarNotas() {
    const muro = document.getElementById("muro-notas");
    muro.innerHTML = "";
    const notas = estadoGlobal.notas.length > 0 ? estadoGlobal.notas : [
        { categoria: "💌 Bienvenida", titulo: "Nuestro muro compartido", contenido: "Lo que escribas aquí se guardará y lo verán ambos.", fecha: "Hoy" }
    ];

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
    if (estadoGlobal.notas.length === 0) return;
    estadoGlobal.notas.splice(index, 1);
    mostrarNotas();
    await guardarTodoEnNube(true);
}

// ==========================================
// 6. CALENDARIO ANUAL
// ==========================================
const anio = new Date().getFullYear();
let fechaSeleccionadaKey = "";
const nombresMeses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function generarCalendarioAnual() {
    document.getElementById("anio-actual").textContent = anio;
    const grid = document.getElementById("grid-anual");
    grid.innerHTML = "";
    const eventos = estadoGlobal.eventos || {};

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
    document.getElementById("modal-fecha-titulo").textContent = textoFecha;
    document.getElementById("input-evento-dia").value = estadoGlobal.eventos[key] || "";
    document.getElementById("modal-dia").className = "modal-activo";
}

function cerrarModal() { document.getElementById("modal-dia").className = "modal-oculto"; }

async function guardarEventoDia() {
    const texto = document.getElementById("input-evento-dia").value.trim();
    if (texto) estadoGlobal.eventos[fechaSeleccionadaKey] = texto;
    else delete estadoGlobal.eventos[fechaSeleccionadaKey];

    cerrarModal();
    generarCalendarioAnual();
    await guardarTodoEnNube(true);
}

async function borrarEventoDia() {
    document.getElementById("input-evento-dia").value = "";
    await guardarEventoDia();
}

// ==========================================
// 7. DASHBOARD TELEMÁTICO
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

    if (FIREBASE_URL.startsWith("http")) {
        try {
            const res = await fetch(`${FIREBASE_URL.replace(/\/$/, "")}/pareja.json`);
            const fin = performance.now();
            if (res.ok) {
                document.getElementById("dash-estado").textContent = "🟢 Nube Compartida Activa";
                document.getElementById("dash-latencia").textContent = `${Math.round(fin - inicio)} ms`;
            }
        } catch (e) {
            document.getElementById("dash-estado").textContent = "🟡 Sin conexión a nube";
        }
    } else {
        document.getElementById("dash-estado").textContent = "🟡 Falta URL Firebase";
    }

    try {
        const ipRes = await fetch("https://api.ipify.org?format=json");
        const ipData = await ipRes.json();
        document.getElementById("dash-ip").textContent = ipData.ip;
    } catch (e) {
        document.getElementById("dash-ip").textContent = "Local";
    }
}

// Sincronizar automáticamente cada 15 segundos para ver cambios del otro en vivo
setInterval(cargarTodoDesdeNube, 15000);

window.onload = function() {
    cargarTodoDesdeNube();
};