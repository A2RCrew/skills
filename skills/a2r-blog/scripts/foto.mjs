#!/usr/bin/env node
/*
 * Las fotos del artículo: proponerlas primero, subirlas después.
 *
 * Un artículo no se puede publicar sin foto destacada —el campo es
 * obligatorio en el gestor—, así que mandarlo sin ella es dejar el trabajo a
 * medias: alguien tiene que ir al panel a buscar una. Esto lo resuelve antes.
 *
 * Son dos pasos a propósito. Primero se pide la foto y se guarda en disco para
 * mirarla: una portada la elige una persona, y una foto generada que nadie ha
 * visto no es una propuesta, es una imposición. Cuando convence, se sube.
 *
 *   node scripts/foto.mjs --proponer --titulo "…" --entradilla "…" --salida portada.webp
 *   node scripts/foto.mjs --subir portada.webp --alt "Lo que se ve en la foto"
 *
 * El segundo imprime el identificador del medio. Ese número es lo que se le
 * pasa a `enviar.mjs --foto-id`, y también lo que va dentro del marcador
 * ![texto](medio:ID) si la imagen es para el cuerpo y no para la portada.
 *
 * Variables de entorno:
 *   BRAND_VOICE_URL       de dónde sale la foto, p. ej. https://voice.a2r.com
 *   BLOG_CMS_URL          a dónde se sube, p. ej. https://a2r.com
 *   BLOG_INTAKE_SECRET    el secreto compartido, lo usan los dos
 */

import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";

const TIPOS = {
	".webp": "image/webp",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".svg": "image/svg+xml",
};

const salir = (mensaje) => {
	console.error(mensaje);
	process.exit(1);
};

const argumentos = () => {
	const dado = {};
	const args = process.argv.slice(2);
	for (let i = 0; i < args.length; i++) {
		if (!args[i].startsWith("--")) continue;
		const nombre = args[i].slice(2);
		const siguiente = args[i + 1];
		if (siguiente && !siguiente.startsWith("--")) {
			dado[nombre] = siguiente;
			i++;
		} else {
			dado[nombre] = true;
		}
	}
	return dado;
};

const texto = (v) => (typeof v === "string" && v.trim() ? v : null);

/** Le pide la foto al generador y la deja en disco para mirarla. */
const proponer = async (dado) => {
	const titulo = texto(dado.titulo);
	const entradilla = texto(dado.entradilla) ?? "";
	const salida = texto(dado.salida) ?? "portada.webp";

	if (!titulo) salir("Falta --titulo: la foto se compone a partir de él.");

	const base = process.env.BRAND_VOICE_URL?.replace(/\/+$/, "");
	const secreto = process.env.BLOG_INTAKE_SECRET;
	if (!base || !secreto)
		salir("Faltan BRAND_VOICE_URL y BLOG_INTAKE_SECRET.");

	console.log("Pidiendo la foto. Tarda un poco.");

	const res = await fetch(`${base}/api/blog/foto`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"x-blog-intake-secret": secreto,
		},
		body: JSON.stringify({ titulo, entradilla }),
	}).catch((err) => salir(`No se pudo llegar al generador: ${err?.message ?? err}`));

	const cuerpo = await res.json().catch(() => ({}));
	if (!res.ok)
		salir(`El generador no dio la foto (${res.status}): ${cuerpo?.error ?? "sin detalle"}`);

	const dataUrl = cuerpo?.dataUrl;
	if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:"))
		salir("El generador no devolvió una imagen.");

	/*
	 * La extensión la manda la imagen, no el nombre que se haya pedido. El
	 * generador devuelve WebP cuando hay modelo y un SVG de muestra cuando no,
	 * y guardar un SVG llamado «.webp» hace que luego se suba declarando un
	 * tipo que no es. Se vio en la primera prueba.
	 */
	const [tipoReal, base64] = dataUrl.slice(5).split(";base64,");
	const extensionBuena =
		Object.entries(TIPOS).find(([, mime]) => mime === tipoReal)?.[0] ?? "";

	const destino =
		extensionBuena && extname(salida).toLowerCase() !== extensionBuena
			? salida.replace(/\.[^.]*$/, "") + extensionBuena
			: salida;

	const bytes = Buffer.from(base64, "base64");
	writeFileSync(destino, bytes);

	if (destino !== salida)
		console.log(`\nLa imagen es ${tipoReal}, así que va como ${destino} y no como ${salida}.`);

	console.log(`\nGuardada en ${destino} · ${Math.round(bytes.byteLength / 1024)} KB`);
	console.log("Mírala antes de subirla. Si no convence, vuelve a pedirla.");
	console.log(`\nCuando valga:\n  node ${process.argv[1]} --subir ${destino} --alt "lo que se ve"\n`);
};

/** Sube una imagen a «Medios» y devuelve su identificador. */
const subir = async (dado) => {
	const fichero = texto(dado.subir);
	const alt = texto(dado.alt);

	if (!alt)
		salir(
			"Falta --alt.\n" +
				"Describe lo que se ve, no repitas el título: es lo que lee quien no puede ver la foto.",
		);

	const tipo = TIPOS[extname(fichero).toLowerCase()];
	if (!tipo) salir(`No sé qué formato es ${extname(fichero)}.`);

	let bytes;
	try {
		bytes = readFileSync(fichero);
	} catch {
		salir(`No puedo leer ${fichero}.`);
	}

	const base = process.env.BLOG_CMS_URL?.replace(/\/+$/, "");
	const secreto = process.env.BLOG_INTAKE_SECRET;
	if (!base || !secreto) salir("Faltan BLOG_CMS_URL y BLOG_INTAKE_SECRET.");

	const res = await fetch(`${base}/cms-api/blog-intake/foto`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"x-blog-intake-secret": secreto,
		},
		body: JSON.stringify({
			dataUrl: `data:${tipo};base64,${bytes.toString("base64")}`,
			alt,
		}),
	}).catch((err) => salir(`No se pudo llegar al gestor: ${err?.message ?? err}`));

	const cuerpo = await res.json().catch(() => ({}));
	if (!res.ok)
		salir(`El gestor rechazó la foto (${res.status}): ${cuerpo?.error ?? "sin detalle"}`);

	const id = cuerpo?.id ?? cuerpo?.doc?.id;
	if (id == null) salir("El gestor no devolvió el identificador del medio.");

	console.log(`\nSubida. Identificador del medio: ${id}`);
	console.log(`  Como portada:  enviar.mjs --foto-id ${id}`);
	console.log(`  En el cuerpo:  ![${alt}](medio:${id})\n`);
};

const dado = argumentos();

if (dado.proponer) await proponer(dado);
else if (dado.subir) await subir(dado);
else
	salir(
		"Dos modos:\n" +
			"  --proponer --titulo «…» --entradilla «…» [--salida portada.webp]\n" +
			"  --subir portada.webp --alt «lo que se ve»",
	);
