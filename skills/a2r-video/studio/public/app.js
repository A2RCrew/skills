// Estudio de vídeo de A2R: una página que lleva del encargo al vídeo exportado.
import { linea } from "/timeline.js";

const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const conAzul = (s) => h(s).replace(/\*([^*]+)\*/g, '<span class="azul">$1</span>').replace(/\s\/\s/g, " ");
const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const api = async (metodo, url, cuerpo) => {
  const r = await fetch(url, { method: metodo, headers: cuerpo ? { "Content-Type": "application/json" } : {}, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
  return d;
};

let avisoT;
const aviso = (texto, error = false) => {
  const a = $("#aviso");
  a.textContent = texto;
  a.className = "aviso" + (error ? " error" : "");
  a.hidden = false;
  clearTimeout(avisoT);
  avisoT = setTimeout(() => (a.hidden = true), error ? 7000 : 3500);
};

const estado = { id: null, proyecto: null, video: null, eventos: null, pasos: [], progreso: null, borrador: null };

/* ───────────── Navegación ───────────── */

const ir = (ruta) => {
  history.pushState({}, "", ruta);
  pintar();
};
window.addEventListener("popstate", pintar);
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-ir]");
  if (!a) return;
  e.preventDefault();
  ir(a.dataset.ir === "inicio" ? "/" : a.dataset.ir);
});

// Iniciar sesión una vez en el producto, en el Chrome del estudio (el que hace las capturas).
$("#botonLogin").onclick = () => {
  const urls = estado.proyecto?.encargo?.urls || estado.borrador?.urls || [];
  $("#urlLogin").value = urls[0] || "";
  $("#dialogoLogin").showModal();
  $("#urlLogin").focus();
};
$("#formLogin").addEventListener("submit", async (e) => {
  if (e.submitter?.value !== "abrir") return;
  e.preventDefault();
  let url = $("#urlLogin").value.trim();
  if (!url) return $("#urlLogin").focus();
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    const r = await api("POST", "/api/login", { url });
    $("#dialogoLogin").close();
    aviso(r.mensaje || "Se ha abierto Chrome delante. Entra con tu cuenta y cierra la ventana al terminar.");
  } catch (err) {
    aviso(err.message, true);
  }
});

async function pintar() {
  const m = location.pathname.match(/^\/v\/([^/]+)/);
  estado.eventos?.close();
  estado.eventos = null;
  if (location.pathname === "/nuevo") return pintarEncargo();
  if (!m) return pintarInicio();
  estado.id = m[1];
  const d = await api("GET", `/api/p/${estado.id}`);
  estado.proyecto = d.proyecto;
  estado.video = d.video;
  estado.pasos = d.trabajo.pasos || [];
  escuchar();
  if (d.trabajo.activo) return pintarProgreso(d.trabajo.activo);
  const etapa = d.proyecto.etapa;
  if (etapa === "guion") return pintarGuion();
  if (etapa === "video") return pintarVideo();
  if (etapa === "exportar") return pintarExportar();
  if ((etapa === "generando" || etapa === "montando") && d.proyecto.error) return etapa === "generando" && !d.video ? pintarFallo() : d.video && etapa === "montando" ? pintarGuion() : pintarFallo();
  return pintarFallo();
}

const marcarEtapa = (etapa) => {
  // El guion ya no es un paso aparte: se revisa (si se quiere) dentro del paso Vídeo.
  const actual = etapa === "guion" ? "video" : etapa;
  const orden = ["encargo", "video", "exportar"];
  const el = $("#etapas");
  el.hidden = !actual;
  el.querySelectorAll("li").forEach((li) => {
    const i = orden.indexOf(li.dataset.etapa);
    li.className = i < orden.indexOf(actual) ? "hecha" : i === orden.indexOf(actual) ? "actual" : "";
  });
};

/* ───────────── Avisos en vivo ───────────── */

function escuchar() {
  const es = new EventSource(`/api/p/${estado.id}/eventos`);
  estado.eventos = es;
  es.onmessage = (m) => {
    const e = JSON.parse(m.data);
    if (e.tipo === "paso") {
      estado.pasos.push(e);
      pintarPasos();
    }
    if (e.tipo === "progreso") {
      estado.progreso = e;
      pintarBarra();
    }
    if (e.tipo === "inicio") {
      estado.pasos = [];
      estado.progreso = null;
      pintarProgreso(e.nombre);
    }
    if (e.tipo === "fin") {
      estado.progreso = null;
      pintar();
    }
    if (e.tipo === "error") {
      estado.progreso = null;
      aviso(e.mensaje, true);
      pintar();
    }
  };
}

/* ───────────── Inicio ───────────── */

async function pintarInicio() {
  marcarEtapa(null);
  estado.id = null;
  const lista = await api("GET", "/api/proyectos");
  const nombres = { encargo: "Encargo", generando: "Escribiendo guion", guion: "Guion por aprobar", montando: "Montando vídeo", video: "Vista previa", exportar: "Aprobado" };
  app.innerHTML = `
    <section class="portada">
      <div>
        <p class="antetitulo">Vídeos con la identidad de A2R</p>
        <h1>Cuenta qué quieres <span class="azul">contar</span>.<br>El vídeo lo montamos aquí</h1>
        <p class="lead">Escribe el encargo y añade tus documentos, imágenes o enlaces. Te preparamos el guion con la voz de marca, lo apruebas, ves el vídeo, pides cambios en el momento exacto y lo exportas.</p>
        <button class="boton primario grande" data-ir="/nuevo">Nuevo vídeo</button>
      </div>
      <div>
        <h2 style="margin-bottom:16px">Tus vídeos</h2>
        <div class="lista-proyectos">
          ${
            lista.length
              ? lista
                  .map(
                    (p) => `<a class="proyecto tarjeta" data-ir="/v/${h(p.id)}" href="/v/${h(p.id)}">
                <div style="flex:1;min-width:0"><div class="titulo">${h(p.titulo)}</div>
                <div class="suave" style="font-size:14px">${new Date(p.actualizado).toLocaleDateString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${h(p.encargo.tipo)} · ${h(p.encargo.formato)}</div></div>
                <span class="chip ${p.etapa === "exportar" ? "azul" : ""}">${nombres[p.etapa] || p.etapa}</span></a>`,
                  )
                  .join("")
              : `<p class="vacio">Todavía no hay vídeos. Empieza por uno nuevo.</p>`
          }
        </div>
      </div>
    </section>`;
}

/* ───────────── 1–3 · Encargo, tipo y formato ───────────── */

const borrador = () => (estado.borrador ||= { prompt: "", tipo: "comercial", formato: "16:9", voz: "femenina", subtitulos: true, anonimizar: true, visual: "combinado", urls: [], archivos: [] });

async function pintarEncargo() {
  marcarEtapa("encargo");
  const b = borrador();
  const voces = await api("GET", "/api/voces").catch(() => ({ femenina: "Femenina", masculina: "Masculina" }));
  const formatos = [
    ["16:9", "Web y demos", 64, 36],
    ["9:16", "Reels y stories", 30, 54],
    ["1:1", "Feed", 46, 46],
    ["4:3", "Presentaciones", 56, 42],
  ];
  app.innerHTML = `
    <div class="encargo">
      <div>
        <section class="tarjeta bloque">
          <div class="paso-n"><b>1</b><h3>Escribe qué vídeo quieres</h3></div>
          <textarea id="prompt" class="entrada" placeholder="Ejemplo: Un vídeo de unos 45 segundos para presentar a las editoriales el nuevo Corrector de estilo. Que se vea cómo se sube un PDF, cómo se eligen las convenciones y el PDF anotado al final. Quiero destacar que la última palabra es siempre del editor.">${h(b.prompt)}</textarea>
          <div class="zona" id="zona" tabindex="0" role="button">Arrastra aquí documentos, imágenes o vídeos, o <u>elígelos</u><br><span style="font-size:13px">PDF, Word, PNG, JPG, MP4… El guion se basará en ellos y las imágenes pueden salir en pantalla</span></div>
          <input type="file" id="archivo" multiple hidden>
          <div class="adjuntos" id="adjuntos"></div>
          <div class="fila-url">
            <input id="url" class="entrada" type="url" placeholder="Pega un enlace (web, producto, documento público) y pulsa Añadir">
            <button class="boton" id="anadirUrl">Añadir</button>
          </div>
          <div class="adjuntos" id="urls"></div>
        </section>
        <section class="tarjeta bloque">
          <div class="paso-n"><b>▶</b><h3>Contenido visual</h3></div>
          <div class="opciones" role="radiogroup" id="visuales" style="grid-template-columns:repeat(3,1fr)">
            <button class="opcion" role="radio" data-v="graficos"><strong>Gráficos explicativos</strong><span>Ilustraciones animadas en el panel azul: documentos, tarjetas, cifras, iconos</span></button>
            <button class="opcion" role="radio" data-v="recorrido"><strong>Recorrido por la interfaz</strong><span>Se graba la web real mientras se navega por ella, con el cursor y los clics</span></button>
            <button class="opcion" role="radio" data-v="combinado"><strong>Combinar ambos</strong><span>Interfaz real y gráficos que la explican, como el vídeo del Corrector de estilo</span></button>
          </div>
          <p class="ayuda" style="margin:10px 0 0">Para el recorrido y la combinación, añade arriba el enlace del producto. Si pide iniciar sesión, entra antes con «Iniciar sesión para capturas».</p>
        </section>
      </div>
      <div>
        <section class="tarjeta bloque">
          <div class="paso-n"><b>2</b><h3>Tipo de vídeo</h3></div>
          <div class="opciones dos" role="radiogroup" id="tipos">
            <button class="opcion" role="radio" data-v="comercial"><strong>Comercial</strong><span>Vender o anunciar. Ritmo ágil y voz entusiasta</span></button>
            <button class="opcion" role="radio" data-v="informativo"><strong>Informativo</strong><span>Tutorial, informe o explicación. Voz pausada</span></button>
          </div>
        </section>
        <section class="tarjeta bloque">
          <div class="paso-n"><b>3</b><h3>Formato</h3></div>
          <div class="opciones cuatro" role="radiogroup" id="formatos">
            ${formatos.map(([f, d, w, hh]) => `<button class="opcion formato" role="radio" data-v="${f}"><div class="forma"><i style="width:${w}px;height:${hh}px"></i></div><strong>${f}</strong><span>${d}</span></button>`).join("")}
          </div>
        </section>
        <section class="tarjeta bloque">
          <div class="paso-n"><b>♪</b><h3>Voz</h3></div>
          <div class="opciones dos" role="radiogroup" id="voces">
            <button class="opcion" role="radio" data-v="femenina"><strong>Femenina</strong><span>${h(voces.femenina)}</span></button>
            <button class="opcion" role="radio" data-v="masculina"><strong>Masculina</strong><span>${h(voces.masculina)}</span></button>
          </div>
          <button class="escuchar" id="escuchar">▶ Escuchar la voz con este tono</button>
          <p class="ayuda" style="margin:8px 0 0">Las dos voces leen el mismo guion. El tono cambia con el tipo de vídeo, y la música de A2R suena de fondo en todos.</p>
        </section>
        <section class="tarjeta bloque">
          <div class="paso-n"><b>🔒</b><h3>Datos que salen en pantalla</h3></div>
          <div class="opciones dos" role="radiogroup" id="anonimizar">
            <button class="opcion" role="radio" data-v="si"><strong>Anonimizar</strong><span>Nombres, correos, teléfonos y datos de clientes se cambian por otros de ejemplo o se tapan</span></button>
            <button class="opcion" role="radio" data-v="no"><strong>Mostrar tal cual</strong><span>Solo si son datos de demostración o públicos</span></button>
          </div>
        </section>
        <section class="tarjeta bloque">
          <div class="paso-n"><b>CC</b><h3>Subtítulos</h3></div>
          <div class="opciones dos" role="radiogroup" id="subtitulos">
            <button class="opcion" role="radio" data-v="si"><strong>Con subtítulos</strong><span>En una píldora oscura, abajo</span></button>
            <button class="opcion" role="radio" data-v="no"><strong>Sin subtítulos</strong><span>Puedes añadirlos al exportar</span></button>
          </div>
        </section>
      </div>
    </div>
    <div class="pie-encargo">
      <button class="boton fantasma" data-ir="inicio">Cancelar</button>
      <button class="boton primario grande" id="generar">Generar guion</button>
    </div>`;

  const radios = (sel, campo) => {
    const g = $(sel);
    const marcar = () => g.querySelectorAll(".opcion").forEach((o) => o.setAttribute("aria-checked", o.dataset.v === b[campo]));
    g.onclick = (e) => {
      const o = e.target.closest(".opcion");
      if (!o) return;
      b[campo] = o.dataset.v;
      marcar();
    };
    marcar();
  };
  radios("#tipos", "tipo");
  radios("#formatos", "formato");
  radios("#voces", "voz");
  radios("#visuales", "visual");
  const anon = $("#anonimizar");
  const marcarAnon = () => anon.querySelectorAll(".opcion").forEach((o) => o.setAttribute("aria-checked", (o.dataset.v === "si") === b.anonimizar));
  anon.onclick = (e) => {
    const o = e.target.closest(".opcion");
    if (o) (b.anonimizar = o.dataset.v === "si"), marcarAnon();
  };
  marcarAnon();
  const sub = $("#subtitulos");
  const marcarSub = () => sub.querySelectorAll(".opcion").forEach((o) => o.setAttribute("aria-checked", (o.dataset.v === "si") === b.subtitulos));
  sub.onclick = (e) => {
    const o = e.target.closest(".opcion");
    if (o) (b.subtitulos = o.dataset.v === "si"), marcarSub();
  };
  marcarSub();

  $("#prompt").oninput = (e) => (b.prompt = e.target.value);

  const pintarAdjuntos = () => {
    $("#adjuntos").innerHTML = b.archivos.map((f, i) => `<span class="adjunto">📎 ${h(f.name)} <button data-i="${i}" aria-label="Quitar ${h(f.name)}">×</button></span>`).join("");
    $("#urls").innerHTML = b.urls.map((u, i) => `<span class="adjunto">🔗 ${h(u)} <button data-u="${i}" aria-label="Quitar enlace">×</button></span>`).join("");
  };
  pintarAdjuntos();
  $("#adjuntos").onclick = (e) => {
    const i = e.target.dataset.i;
    if (i !== undefined) b.archivos.splice(+i, 1), pintarAdjuntos();
  };
  $("#urls").onclick = (e) => {
    const i = e.target.dataset.u;
    if (i !== undefined) b.urls.splice(+i, 1), pintarAdjuntos();
  };
  const zona = $("#zona");
  zona.onclick = () => $("#archivo").click();
  // Los manejadores on* no devuelven nada: un `false` cancelaría la tecla.
  zona.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      $("#archivo").click();
    }
  };
  $("#archivo").onchange = (e) => (b.archivos.push(...e.target.files), pintarAdjuntos());
  zona.ondragover = (e) => (e.preventDefault(), zona.classList.add("encima"));
  zona.ondragleave = () => zona.classList.remove("encima");
  zona.ondrop = (e) => {
    e.preventDefault();
    zona.classList.remove("encima");
    b.archivos.push(...e.dataTransfer.files);
    pintarAdjuntos();
  };
  // Acepta uno o varios enlaces pegados a la vez, con o sin «https://».
  const anadirUrl = () => {
    const trozos = $("#url").value.split(/[\s,]+/).filter(Boolean);
    const validos = trozos.map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)).filter((u) => /^https?:\/\/[^\s/]+\.[^\s]+/.test(u));
    if (!validos.length) return aviso("Eso no parece un enlace. Ejemplo: https://a2r.com", true);
    b.urls.push(...validos.filter((u) => !b.urls.includes(u)));
    $("#url").value = "";
    pintarAdjuntos();
  };
  $("#anadirUrl").onclick = anadirUrl;
  $("#url").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      anadirUrl();
    }
  };

  let audio;
  $("#escuchar").onclick = async () => {
    const btn = $("#escuchar");
    btn.textContent = "Cargando…";
    try {
      const { archivo } = await api("GET", `/api/muestra?voz=${b.voz}&tipo=${b.tipo}`);
      audio?.pause();
      audio = new Audio(archivo);
      await audio.play();
      btn.textContent = "▶ Escuchar la voz con este tono";
    } catch (e) {
      btn.textContent = "▶ Escuchar la voz con este tono";
      aviso(e.message, true);
    }
  };

  $("#generar").onclick = async () => {
    if (!b.prompt.trim()) return aviso("Escribe qué vídeo quieres", true), $("#prompt").focus();
    if (b.visual !== "graficos" && !b.urls.length && !b.archivos.some((f) => /^(image|video)\//.test(f.type))) {
      if (!confirm("Para enseñar la interfaz hace falta el enlace del producto (o capturas suyas). Sin eso, el vídeo usará solo gráficos. ¿Seguir así?")) return;
    }
    const btn = $("#generar");
    btn.disabled = true;
    btn.textContent = "Preparando…";
    try {
      const p = await api("POST", "/api/proyectos", b);
      for (const f of b.archivos) {
        btn.textContent = `Subiendo ${f.name}…`;
        const r = await fetch(`/api/p/${p.id}/fuentes?nombre=${encodeURIComponent(f.name)}`, { method: "POST", body: f });
        if (!r.ok) throw new Error(`No se pudo subir ${f.name}`);
      }
      await api("POST", `/api/p/${p.id}/guion`);
      estado.borrador = null;
      ir(`/v/${p.id}`);
    } catch (e) {
      aviso(e.message, true);
      btn.disabled = false;
      btn.textContent = "Generar guion";
    }
  };
}

/* ───────────── Trabajando ───────────── */

function pintarProgreso(nombre) {
  const titulos = {
    guion: ["Creando tu vídeo", "Claude lee tus fuentes, escribe el guion con la voz de marca, graba la interfaz si hay enlaces, pone la voz y monta la vista previa. Suele tardar entre tres y seis minutos."],
    "cambios-guion": ["Aplicando tus cambios al guion", "Solo cambia lo que has pedido."],
    video: ["Grabando la voz y montando el vídeo", "Primero la locución y después la vista previa con la música de fondo."],
    "cambios-video": ["Aplicando tus correcciones", "Claude ajusta las escenas, regraba solo la voz que cambie y vuelve a montar la vista previa."],
    exportar: ["Exportando el vídeo", "A tamaño completo y con el sonido igualado."],
  };
  const [t, d] = titulos[nombre] || ["Trabajando", ""];
  marcarEtapa(nombre === "exportar" ? "exportar" : nombre.includes("video") || nombre === "video" ? "video" : "guion");
  app.innerHTML = `
    <section class="tarjeta progreso">
      <p class="antetitulo">En marcha</p>
      <h1 style="font-size:38px;margin-top:8px">${t}</h1>
      <p class="suave">${d}</p>
      <div class="barra-prog indeterminada" id="barra"><i></i></div>
      <div class="suave" id="barraTexto" style="font-size:14px">&nbsp;</div>
      <div class="pasos" id="pasos"></div>
      <button class="boton fantasma" id="cancelar" style="margin-top:20px">Cancelar</button>
    </section>`;
  pintarPasos();
  pintarBarra();
  $("#cancelar").onclick = () => api("POST", `/api/p/${estado.id}/cancelar`);
}

const pintarPasos = () => {
  const el = $("#pasos");
  if (!el) return;
  el.innerHTML = estado.pasos
    .slice(-14)
    .map((p) => `<div>${h(p.texto)}</div>`)
    .join("");
  el.scrollTop = el.scrollHeight;
};
const pintarBarra = () => {
  const b = $("#barra");
  if (!b) return;
  const p = estado.progreso;
  b.classList.toggle("indeterminada", !p);
  if (p) b.querySelector("i").style.width = `${Math.round(p.progreso * 100)}%`;
  $("#barraTexto").textContent = p ? `${p.texto || ""} · ${Math.round(p.progreso * 100)} %` : " ";
};

function pintarFallo() {
  marcarEtapa("guion");
  const p = estado.proyecto;
  app.innerHTML = `
    <section class="tarjeta progreso">
      <h1 style="font-size:34px">No se pudo terminar</h1>
      ${p.error ? `<div class="error-caja" style="margin-top:20px;text-align:left">${h(p.error)}</div>` : ""}
      <div style="display:flex;gap:12px;justify-content:center;margin-top:12px">
        ${estado.video ? `<button class="boton" id="aGuion">Ir al guion</button>` : ""}
        <button class="boton primario" id="reintentar">${estado.video ? "Volver a montar el vídeo" : "Volver a generar el guion"}</button>
      </div>
    </section>`;
  $("#aGuion")?.addEventListener("click", async () => {
    await api("POST", `/api/p/${estado.id}/volver-guion`);
    pintar();
  });
  $("#reintentar").onclick = () => api("POST", `/api/p/${estado.id}/${estado.video ? "aprobar-guion" : "guion"}`).catch((e) => aviso(e.message, true));
}

/* ───────────── 5 y 7 · Guion para revisar y aprobar ───────────── */

const nombreTipo = { intro: "Entrada", paso: "Paso", frase: "Frase", gancho: "Gancho", cierre: "Cierre", interfaz: "Interfaz", explicacion: "Explicación", producto: "Producto" };
const resumenVisual = (v) => {
  if (!v) return "";
  const n = {
    pantalla: () => `${v.tomas.some((t) => t.video) ? "Recorrido grabado" : "Pantalla del producto"} · ${v.tomas.length} ${v.tomas.length === 1 ? "toma" : "tomas"}${v.tomas.some((t) => t.cursor?.length || t.eventos?.length) ? " · cursor y clic" : ""}${v.tomas.some((t) => t.camara) ? " · cámara" : ""}`,
    paginas: () => `${v.imagenes?.length || v.n || 6} páginas${v.marcas ? " marcadas" : ""}${v.destacada ? " · ficha de corrección" : ""}`,
    documento: () => `Documento → ${v.resultados.length} resultado(s)`,
    tarjetas: () => `${v.items.length} tarjetas`,
    lista: () => `Lista de ${v.items.length} puntos`,
    cifra: () => `Cifra: ${v.prefijo || ""}${v.valor}${v.sufijo || ""}`,
    comparativa: () => `Antes ${v.antes.texto} · ahora ${v.ahora.texto}`,
    iconos: () => `${v.items.length} iconos`,
    imagen: () => "Imagen",
  }[v.tipo];
  return n ? n() : v.tipo;
};

function pintarGuion() {
  marcarEtapa("guion");
  const v = estado.video;
  const p = estado.proyecto;
  const tl = linea(v);
  app.innerHTML = `
    ${p.error ? `<div class="error-caja">${h(p.error)}</div>` : ""}
    <div class="cabecera">
      <div style="flex:1">
        <p class="antetitulo">Guion del vídeo</p>
        <h1>${h(v.titulo || p.titulo)}</h1>
        <div class="meta">
          <span class="chip azul">${v.tipo === "comercial" ? "Comercial" : "Informativo"}</span>
          <span class="chip">${h(v.formato)}</span>
          <span class="chip">Voz ${h(v.voz)}</span>
          <span class="chip">${v.subtitulos === false ? "Sin subtítulos" : "Con subtítulos"}</span>
          <span class="chip">${p.encargo.anonimizar === false ? "Datos tal cual" : "Datos anonimizados"}</span>
          <span class="chip">${v.escenas.length} escenas</span>
          <span class="chip">≈ ${reloj(tl.total)}</span>
        </div>
      </div>
    </div>
    <div class="guion">
      <div class="escenas" id="escenas">
        ${v.escenas.map((e, i) => escenaGuion(e, i, tl.escenas[i])).join("")}
      </div>
      <aside class="tarjeta lateral">
        ${v.notas || p.resumen ? `<div class="notas"><strong>Notas de Claude</strong>${h(v.notas || p.resumen)}</div>` : ""}
        <div>
          <label class="campo" for="notasCambio">¿Qué cambiarías?</label>
          <textarea id="notasCambio" class="entrada" rows="5" placeholder="Ejemplo: La entrada es muy larga. En el paso 3 quiero que se vea el botón Exportar. Cambia el cierre por algo menos comercial."></textarea>
          <p class="ayuda" style="margin:6px 0 0">También puedes editar directamente cualquier texto del guion: se guarda solo.</p>
        </div>
        <button class="boton" id="pedirCambios">Pedir cambios a Claude</button>
        <button class="boton primario grande" id="aprobar">Volver a montar el vídeo</button>
        <button class="boton fantasma" id="deshacer">Deshacer el último cambio</button>
      </aside>
    </div>`;

  // Edición directa: cada campo guarda su valor en el JSON.
  let guardarT;
  $("#escenas").addEventListener("input", (ev) => {
    const el = ev.target.closest("[data-campo]");
    if (!el) return;
    const e = v.escenas[+el.closest("[data-i]").dataset.i];
    e[el.dataset.campo] = el.value;
    if (el.dataset.campo === "voz") el.closest(".escena").querySelector(".duracion").textContent = duracionTexto(e, v.tipo);
    clearTimeout(guardarT);
    guardarT = setTimeout(async () => {
      estado.video = await api("PUT", `/api/p/${estado.id}/video`, v).catch((e) => (aviso(e.message, true), v));
    }, 700);
  });
  $("#escenas").querySelectorAll("textarea").forEach(ajustarAlto);
  $("#escenas").addEventListener("input", (e) => e.target.tagName === "TEXTAREA" && ajustarAlto(e.target));

  $("#pedirCambios").onclick = async () => {
    const notas = $("#notasCambio").value.trim();
    if (!notas) return aviso("Escribe qué quieres cambiar", true);
    await api("POST", `/api/p/${estado.id}/cambios-guion`, { notas }).catch((e) => aviso(e.message, true));
  };
  $("#aprobar").onclick = async () => {
    clearTimeout(guardarT);
    await api("PUT", `/api/p/${estado.id}/video`, v);
    await api("POST", `/api/p/${estado.id}/aprobar-guion`).catch((e) => aviso(e.message, true));
  };
  $("#deshacer").onclick = async () => {
    try {
      const d = await api("POST", `/api/p/${estado.id}/deshacer`);
      estado.video = d.video;
      pintarGuion();
      aviso("Cambio deshecho");
    } catch (e) {
      aviso(e.message, true);
    }
  };
}

const ajustarAlto = (t) => {
  t.style.height = "auto";
  t.style.height = t.scrollHeight + 2 + "px";
};
const duracionTexto = (e, tipo) => {
  const n = String(e.voz || "").split(/\s+/).filter(Boolean).length;
  return `${n} palabras · ≈ ${Math.max(1, Math.round(n / (tipo === "informativo" ? 2.3 : 2.7)))} s de voz`;
};

function escenaGuion(e, i, t) {
  const campo = (c, clase, ph) => (e[c] !== undefined || ["titulo"].includes(c) ? `<textarea rows="1" class="editable ${clase}" data-campo="${c}" placeholder="${ph}">${h(e[c] || "")}</textarea>` : "");
  const imgs =
    ["paso", "interfaz"].includes(e.tipo) && e.visual?.tipo === "pantalla"
      ? e.visual.tomas.filter((x) => x.imagen || x.ultimo).map((x) => `<img src="/p/${estado.id}/publico/${h(x.imagen || x.ultimo)}" alt="">`)
      : e.tipo === "paso" && e.visual?.tipo === "imagen"
        ? [`<img src="/p/${estado.id}/publico/${h(e.visual.src)}" alt="">`]
        : e.tipo === "gancho"
          ? (e.cortes || []).filter((c) => c.imagen).map((c) => `<img src="/p/${estado.id}/publico/${h(c.imagen)}" alt="">`)
          : [];
  return `
    <article class="tarjeta escena" data-i="${i}">
      <div class="num">${String(i + 1).padStart(2, "0")}</div>
      <div>
        <h4>Se ve <span class="chip">${nombreTipo[e.tipo] || e.tipo}${e.paso ? ` ${e.paso.n} · ${h(e.paso.etiqueta)}` : ""}</span> <span class="suave" style="font-weight:500;letter-spacing:0;text-transform:none">${reloj(t.inicio)}</span></h4>
        ${campo("antetitulo", "ante", "Antetítulo")}
        ${e.tipo === "frase" ? campo("texto", "titulo", "Frase") : e.tipo === "gancho" ? `<div class="editable titulo">${(e.cortes || []).map((c) => h(c.texto)).join(" · ")}</div>` : e.tipo === "producto" ? campo("nombre", "titulo", "Producto") : e.tipo === "interfaz" ? (e.titulo ? campo("titulo", "titulo", "Título") : "") : campo("titulo", "titulo", "Título")}
        ${["paso", "explicacion"].includes(e.tipo) ? campo("texto", "texto", "Texto bajo el título") : ""}
        ${e.tipo === "producto" ? campo("subtitulo", "texto", "Subtítulo") : ""}
        ${["intro", "cierre"].includes(e.tipo) ? campo("subtitulo", "texto", "Subtítulo") : ""}
        ${e.visual ? `<div class="visual-resumen"><span class="chip">${h(resumenVisual(e.visual))}</span>${e.cifra ? `<span class="chip">Cifra ${h(e.cifra.valor)} ${h(e.cifra.etiqueta || "")}</span>` : ""}${e.etapa && estado.video.pasos ? `<span class="chip azul">Paso ${e.etapa} · ${h(estado.video.pasos[e.etapa - 1] || "")}</span>` : ""}</div>` : ""}
        ${imgs.length ? `<div class="miniaturas">${imgs.join("")}</div>` : ""}
        <p class="ayuda" style="margin:8px 0 0">La palabra entre *asteriscos* sale en azul. La barra / parte el título en líneas.</p>
      </div>
      <div>
        <h4>Se oye</h4>
        <textarea class="entrada voz-texto" data-campo="voz" rows="3">${h(e.voz)}</textarea>
        <div class="duracion">${duracionTexto(e, estado.video.tipo)}</div>
      </div>
    </article>`;
}

/* ───────────── 6 y 8 · Vista previa con correcciones al lado ───────────── */

const correcciones = () => {
  const k = `correcciones-${estado.id}`;
  try {
    return JSON.parse(localStorage.getItem(k) || "[]");
  } catch {
    return [];
  }
};
const guardarCorrecciones = (l) => {
  try {
    localStorage.setItem(`correcciones-${estado.id}`, JSON.stringify(l));
  } catch {}
};

function pintarVideo() {
  marcarEtapa("video");
  const v = estado.video;
  const p = estado.proyecto;
  const tl = linea(v);
  let categoria = "Animación";
  app.innerHTML = `
    ${p.error ? `<div class="error-caja">${h(p.error)}</div>` : ""}
    <div class="cabecera">
      <div style="flex:1">
        <p class="antetitulo">Vista previa · versión ${p.versionVideo || 1}</p>
        <h1>${h(v.titulo || p.titulo)}</h1>
      </div>
    </div>
    <div class="estudio">
      <section class="tarjeta reproductor">
        <video id="video" controls preload="auto" src="/p/${estado.id}/salidas/vista-previa.mp4?v=${p.versionVideo || 1}"></video>
        <div class="linea" id="linea">
          ${tl.escenas
            .map((x, i) => `<button data-i="${i}" style="width:calc(${(x.dur / tl.total) * 100}% - 3px)" title="${h(nombreTipo[v.escenas[i].tipo])} · ${reloj(x.inicio)}">${i + 1}</button>`)
            .join("")}
        </div>
        ${v.notas ? `<div class="notas" style="margin-top:16px"><strong>Notas de Claude</strong>${h(v.notas)}</div>` : ""}
      </section>
      <aside class="tarjeta lateral">
        <div>
          <h2 style="font-size:24px">Correcciones</h2>
          <p class="ayuda" style="margin:4px 0 0">Para el vídeo donde quieras corregir algo: la corrección queda anclada a ese momento.</p>
        </div>
        <div class="ancla" id="ancla"></div>
        <div class="categorias" id="categorias" role="group" aria-label="Qué quieres corregir">
          ${["Animación", "Texto", "Imagen", "Voz"].map((c) => `<button aria-pressed="${c === categoria}" data-c="${c}">${c}</button>`).join("")}
        </div>
        <textarea id="comentario" class="entrada" rows="3" placeholder="Ejemplo: el cursor llega tarde al botón; o cambia «audios» por «locuciones»; o usa otra captura donde se vea el menú abierto"></textarea>
        <button class="boton" id="anadir">Añadir corrección</button>
        <div class="comentarios" id="comentarios"></div>
        <div class="acciones">
          <button class="boton primario" id="aplicar">Aplicar correcciones</button>
          <button class="boton primario grande" id="aprobarVideo">Aprobar vídeo</button>
          <button class="boton fantasma" id="volverGuion">Ver y editar el guion</button>
        </div>
      </aside>
    </div>`;

  const vid = $("#video");
  const escenaEn = (t) => {
    let k = 0;
    tl.escenas.forEach((x, i) => t >= x.inicio && (k = i));
    return k;
  };
  const actualizarAncla = () => {
    const t = vid.currentTime || 0;
    const i = escenaEn(t);
    const e = v.escenas[i];
    $("#ancla").innerHTML = `En <b>${reloj(t)}</b> · escena ${i + 1} · ${h(nombreTipo[e.tipo])}${e.titulo || e.texto ? ` «${conAzul(e.titulo || e.texto)}»` : ""}`;
    $("#linea").querySelectorAll("button").forEach((b, j) => b.classList.toggle("actual", j === i));
  };
  vid.addEventListener("timeupdate", actualizarAncla);
  vid.addEventListener("seeked", actualizarAncla);
  actualizarAncla();
  $("#linea").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) vid.currentTime = tl.escenas[+b.dataset.i].inicio + 0.05;
  };
  $("#comentario").addEventListener("focus", () => vid.pause());
  $("#categorias").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    categoria = b.dataset.c;
    $("#categorias").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
  };

  const pintarLista = () => {
    const l = correcciones();
    $("#comentarios").innerHTML = l.length
      ? l
          .map((c, i) => `<div class="comentario"><span class="t" data-t="${c.t}">${reloj(c.t)}</span><div><span class="chip">${h(c.categoria)}</span> ${h(c.texto)}</div><button data-borrar="${i}" aria-label="Quitar">×</button></div>`)
          .join("")
      : `<p class="vacio">Aún no hay correcciones. Si todo está bien, apruébalo.</p>`;
    $("#aplicar").disabled = !l.length;
    $("#linea").querySelectorAll(".marca-com").forEach((m) => m.remove());
  };
  pintarLista();
  $("#comentarios").onclick = (e) => {
    if (e.target.dataset.t) vid.currentTime = +e.target.dataset.t;
    if (e.target.dataset.borrar !== undefined) {
      const l = correcciones();
      l.splice(+e.target.dataset.borrar, 1);
      guardarCorrecciones(l);
      pintarLista();
    }
  };
  const anadir = () => {
    const texto = $("#comentario").value.trim();
    if (!texto) return aviso("Escribe la corrección", true);
    const t = +(vid.currentTime || 0).toFixed(1);
    const l = correcciones();
    l.push({ t, escena: v.escenas[escenaEn(t)].id, categoria, texto });
    l.sort((a, b) => a.t - b.t);
    guardarCorrecciones(l);
    $("#comentario").value = "";
    pintarLista();
  };
  $("#anadir").onclick = anadir;
  $("#comentario").onkeydown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") anadir();
  };

  $("#aplicar").onclick = async () => {
    try {
      await api("POST", `/api/p/${estado.id}/cambios-video`, { comentarios: correcciones() });
      guardarCorrecciones([]);
    } catch (e) {
      aviso(e.message, true);
    }
  };
  $("#aprobarVideo").onclick = async () => {
    if (correcciones().length && !confirm("Tienes correcciones sin aplicar. ¿Aprobar el vídeo igualmente?")) return;
    await api("POST", `/api/p/${estado.id}/aprobar-video`);
    pintar();
  };
  $("#volverGuion").onclick = async () => {
    await api("POST", `/api/p/${estado.id}/volver-guion`);
    pintar();
  };
}

/* ───────────── 9 · Exportar ───────────── */

function pintarExportar() {
  marcarEtapa("exportar");
  const p = estado.proyecto;
  const v = estado.video;
  let formato = "mp4";
  let subs = v.subtitulos !== false;
  const formatos = [
    ["mp4", "MP4", "H.264. Para web, redes y presentaciones"],
    ["mov", "MOV ProRes", "Máxima calidad, para editar después"],
    ["webm", "WebM", "Ligero, para incrustar en webs"],
    ["gif", "GIF", "Sin sonido, para chats y correos"],
  ];
  app.innerHTML = `
    <section class="exportar">
      <p class="antetitulo">Vídeo aprobado</p>
      <h1>Elige cómo lo <span class="azul">exportas</span></h1>
      <p class="suave" style="margin:10px 0 28px">${h(v.formato)} · ${reloj(linea(v).total)} · voz ${h(v.voz)}</p>
      <div class="tarjeta bloque">
        <label class="campo">Formato de archivo</label>
        <div class="opciones" role="radiogroup" id="fmts">
          ${formatos.map(([k, n, d]) => `<button class="opcion" role="radio" data-v="${k}"><strong>${n}</strong><span>${d}</span></button>`).join("")}
        </div>
        <label class="campo" style="margin-top:22px">Subtítulos</label>
        <div class="opciones dos" role="radiogroup" id="subs">
          <button class="opcion" role="radio" data-v="si"><strong>Dentro del vídeo</strong><span>En la píldora oscura, y además un .srt al lado</span></button>
          <button class="opcion" role="radio" data-v="no"><strong>Sin subtítulos en el vídeo</strong><span>Solo el archivo .srt al lado</span></button>
        </div>
        <div style="display:flex;gap:12px;margin-top:24px">
          <button class="boton primario grande" id="exportar">Exportar</button>
          <button class="boton fantasma" id="volver">Volver a la vista previa</button>
        </div>
      </div>
      <h2 style="margin-top:36px">Archivos exportados</h2>
      <div class="archivos">
        ${
          (p.exportaciones || []).length
            ? p.exportaciones
                .map(
                  (x) => `<div class="tarjeta archivo"><span class="chip azul">${h(x.formato.toUpperCase())}</span><div style="flex:1">${h(x.salida.split("/").pop())}<div class="suave" style="font-size:13px">${new Date(x.fecha).toLocaleString("es-ES")}</div></div>
              <a class="boton" href="/p/${estado.id}/${h(x.salida)}?descargar">Descargar</a>${x.srt ? `<a class="boton fantasma" href="/p/${estado.id}/${h(x.srt)}?descargar">.srt</a>` : ""}</div>`,
                )
                .join("") + `<button class="boton fantasma" id="abrir" style="justify-self:start">Abrir la carpeta en el Finder</button>`
            : `<p class="vacio">Todavía no has exportado este vídeo.</p>`
        }
      </div>
    </section>`;
  const marcar = () => {
    $("#fmts").querySelectorAll(".opcion").forEach((o) => o.setAttribute("aria-checked", o.dataset.v === formato));
    $("#subs").querySelectorAll(".opcion").forEach((o) => o.setAttribute("aria-checked", (o.dataset.v === "si") === subs));
  };
  marcar();
  $("#fmts").onclick = (e) => {
    const o = e.target.closest(".opcion");
    if (o) (formato = o.dataset.v), marcar();
  };
  $("#subs").onclick = (e) => {
    const o = e.target.closest(".opcion");
    if (o) (subs = o.dataset.v === "si"), marcar();
  };
  $("#exportar").onclick = () => api("POST", `/api/p/${estado.id}/exportar`, { formato, subtitulos: subs }).catch((e) => aviso(e.message, true));
  $("#volver").onclick = async () => {
    await api("POST", `/api/p/${estado.id}/volver-guion`);
    await api("POST", `/api/p/${estado.id}/aprobar-guion`).catch(() => {});
  };
  $("#abrir")?.addEventListener("click", () => api("POST", `/api/p/${estado.id}/abrir`));
}

pintar();
