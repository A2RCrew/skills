#!/usr/bin/env node
/*
 * Manda un artículo al panel del blog, pero solo si el cuerpo es de verdad lo
 * que el artículo sabe dibujar.
 *
 * El editor del panel tiene habilitadas muy pocas cosas, y lo que no entiende
 * no da error: se pierde o se queda como texto a la vista del lector. Ya pasó
 * —diagramas que salían como código, artículos sin índice porque venían todos
 * en h3—, y por eso aquí se comprueba antes de enviar en vez de confiar en que
 * quien escribió se acordara de las reglas. Las reglas están en
 * `references/formato.md`; esto es lo mismo, pero que no se olvida.
 *
 * Nunca publica. Lo que llega al panel es un borrador.
 *
 *   node scripts/enviar.mjs --titulo "…" --entradilla "…" \
 *     --categoria sin-humo --fichero articulo.md
 *
 *   --solo-validar   comprueba y no manda nada
 *   --slug           dirección propia; por defecto se saca del título
 *   --origen         redaccion (por defecto) o generador
 *
 * Necesita dos variables de entorno:
 *   BLOG_CMS_URL     https://a2r.com
 *   BLOG_API_KEY     la clave de tu cuenta del gestor; con ella el artículo
 *                    llega a tu nombre en «Lo escribió»
 */

import { readFileSync } from "node:fs";

const RUTA = "/cms-api/blog-intake";

const ORIGENES = ["redaccion", "generador"];

const PILARES = [
	"catalogo-al-aula",
	"que-mide-el-motor",
	"sin-humo",
	"antes-de-firmar",
	"lo-que-aprendimos",
];

/** Los argumentos, en un objeto. `--algo valor`, y `--algo` suelto es true. */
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

/* ── Las reglas del cuerpo ───────────────────────────────────────────── */

const IMAGEN = /!\[[^\]]*\]\(([^)]*)\)/g;
const MARCADOR_BUENO = /^medio:\d+$/;
const ETIQUETA_HTML = /<\/?[a-zA-Z][a-zA-Z0-9-]*(\s[^>]*)?>/;
const NOTA_FINAL = /^(pilar|pillar|piar|zutabea|oinarria)\s*:/i;
const EVIDENCIA = /\b(evidencia|evidence|ebidentzia)\s*:/i;

const sinAcentos = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * Qué le pasa a este cuerpo. Devuelve una lista de problemas con su línea.
 *
 * Se mira línea a línea porque el valor está en poder decir dónde: «quita la
 * tabla» no sirve de nada en un artículo de mil palabras.
 */
export const revisar = (markdown) => {
	const problemas = [];
	const lineas = markdown.split("\n");
	let hayApartado = false;

	lineas.forEach((linea, i) => {
		const n = i + 1;
		const limpia = linea.trim();

		if (/^#\s/.test(limpia))
			problemas.push(`${n}: un «#» de primer nivel. El título del artículo es un campo aparte; los apartados van en «##».`);

		if (/^#{4,}\s/.test(limpia))
			problemas.push(`${n}: un título de cuarto nivel o más. El editor solo tiene «##» y «###».`);

		if (/^##\s/.test(limpia)) hayApartado = true;

		if (/^```/.test(limpia))
			problemas.push(`${n}: un bloque de código. El editor no los tiene.`);

		if (/^\|.*\|$/.test(limpia))
			problemas.push(`${n}: una tabla. El editor no las tiene; cuéntalo en prosa o en una lista.`);

		if (ETIQUETA_HTML.test(linea))
			problemas.push(`${n}: HTML en crudo. No hay dónde ponerlo: se pierde al convertir.`);

		for (const [entera, destino] of linea.matchAll(IMAGEN)) {
			if (!MARCADOR_BUENO.test(destino.trim())) {
				problemas.push(`${n}: la imagen «${entera}» no llegará. Sube el medio a «Medios» y deja un párrafo que sea solo ![texto](medio:ID).`);
			} else if (limpia !== entera) {
				problemas.push(`${n}: el marcador de imagen tiene que ir solo en su párrafo, sin texto alrededor.`);
			}
		}
	});

	if (!hayApartado)
		problemas.push("No hay ningún apartado en «##». El índice lateral del artículo se construye con ellos, así que saldría sin índice.");

	/* La coletilla del final: el último párrafo con algo escrito. */
	let i = lineas.length - 1;
	while (i >= 0 && lineas[i].trim() === "") i--;
	if (i >= 0) {
		const ultima = sinAcentos(lineas[i].trim());
		if (NOTA_FINAL.test(ultima) && EVIDENCIA.test(ultima))
			problemas.push(`${i + 1}: la nota del final («Pilar: … Evidencia: …») no es parte del artículo. Quítala.`);
	}

	return problemas;
};

/* ── El envío ────────────────────────────────────────────────────────── */

const salir = (mensaje) => {
	console.error(mensaje);
	process.exit(1);
};

const main = async () => {
	const dado = argumentos();

	if (!dado.fichero || dado.fichero === true)
		salir("Falta --fichero con el markdown del artículo.");

	const titulo = dado.titulo;
	const entradilla = dado.entradilla;
	const categoria = dado.categoria;

	if (!titulo || titulo === true) salir("Falta --titulo.");
	if (!entradilla || entradilla === true)
		salir("Falta --entradilla: la frase que se lee en la tarjeta del listado.");

	if (categoria && categoria !== true && !PILARES.includes(categoria))
		salir(`«${categoria}» no es un pilar. Son: ${PILARES.join(", ")}`);

	/*
	 * De dónde sale el artículo. Lo que escribes con esta skill es redacción
	 * propia, que es lo que el gestor apunta si no se le dice nada. «generador»
	 * es para cuando el texto viene entero del generador de brand voice y aquí
	 * solo se manda.
	 */
	const origen = dado.origen;
	if (origen !== undefined && !ORIGENES.includes(origen))
		salir(`«${origen}» no es un origen. Son: ${ORIGENES.join(", ")}`);

	let markdown;
	try {
		markdown = readFileSync(dado.fichero, "utf8");
	} catch {
		salir(`No puedo leer ${dado.fichero}.`);
	}

	const problemas = revisar(markdown);

	if (problemas.length) {
		console.error(`\nEl cuerpo tiene ${problemas.length} cosa${problemas.length > 1 ? "s" : ""} que el artículo no sabe dibujar:\n`);
		for (const p of problemas) console.error(`  · ${p}`);
		console.error("\nLas reglas completas están en references/formato.md. No se ha enviado nada.\n");
		process.exit(1);
	}

	console.log("El cuerpo pasa la revisión de formato.");

	if (dado["solo-validar"]) {
		console.log("Nada enviado: --solo-validar.");
		return;
	}

	const base = process.env.BLOG_CMS_URL?.replace(/\/+$/, "");
	const clave = process.env.BLOG_API_KEY;

	if (!base || !clave)
		salir(
			"Faltan las credenciales del gestor.\n" +
				"  BLOG_CMS_URL   la dirección del blog, por ejemplo https://a2r.com\n" +
				"  BLOG_API_KEY   la clave de tu cuenta del gestor\n" +
				"La clave se genera en el panel del blog (/admin): en tu cuenta,\n" +
				"marca «Habilitar Clave API», cópiala y guarda.",
		);

	const cuerpo = { title: titulo, summary: entradilla, markdown };
	if (categoria && categoria !== true) cuerpo.category = categoria;
	if (dado.slug && dado.slug !== true) cuerpo.slug = dado.slug;
	if (origen) cuerpo.origen = origen;

	/*
	 * La foto destacada es obligatoria para publicar, así que un artículo que
	 * llega sin ella deja el trabajo a medias: alguien tiene que ir al panel a
	 * buscar una. Se sube antes con `foto.mjs`, que devuelve este número.
	 */
	if (dado["foto-id"] && dado["foto-id"] !== true) {
		const id = Number(dado["foto-id"]);
		if (!Number.isInteger(id)) salir("--foto-id tiene que ser el número que devuelve foto.mjs.");
		cuerpo.fotoDestacada = id;
	}

	let res;
	try {
		res = await fetch(`${base}${RUTA}`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `users API-Key ${clave}`,
			},
			body: JSON.stringify(cuerpo),
		});
	} catch (err) {
		salir(`No se pudo llegar al gestor: ${err?.message ?? err}`);
	}

	const respuesta = await res.json().catch(() => ({}));

	if (!res.ok)
		salir(`El gestor lo ha rechazado (${res.status}): ${respuesta?.error ?? "sin detalle"}`);

	console.log("\nEnviado. Está en el panel como borrador, sin publicar.");
	if (respuesta?.slug) console.log(`Dirección: ${respuesta.slug}`);
	if (cuerpo.fotoDestacada)
		console.log("Falta revisarlo, traducirlo y publicarlo desde el panel.\n");
	else
		console.log(
			"Va sin foto destacada, y el gestor no deja publicar sin ella:\n" +
				"alguien tendrá que ponerle una en el panel antes de nada.\n",
		);
};

main();
