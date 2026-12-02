import {
  buscarElemento as buscar, buscarTodos as todos, crearIconoSvg as icono, crearNodoHtml as nodoHtml, mostrarAviso as aviso, movimientoReducido, obtenerRaizVista as raizDe, obtenerUltimoNodoTexto
} from '../utils/dom-animaciones.js';
import { ejecutarConEspera, elegirEnGrupo, elegirOpcion, marcarZonasInteractivas as marcarZonas, seleccionarPestana } from '../utils/controles-interfaz.js';
import { escaparHtml, nombresMesesBilletera } from '../utils/formato-fechas.js';
import { estadoApp, registrarAcciones, registrarHidratadorVista } from './estado-global.js';
import { irAVista, vistaSuperior, volverAtras } from './navegacion-vistas.js';
import { abrirModal, cerrarModal, registrarPreparadorModal } from './gestor-modales.js';
import { textoOriginal } from './biblioteca-catalogo.js';

const versiones = {
  'Señales de Ciudad': { admin: ['administrar', 'administrar-t1'], EN: { nombre: 'inglés', titulo: 'City Signals', estado: 'revision', meta: 'Noticias y Actualidad · versión en inglés · ficha en revisión', cifras: ['0', '–', '0'], hechos: 0, caps: [], aviso: ['La versión en inglés está en moderación', '«City Signals» · Cuando la aprueben podrás publicar los capítulos traducidos. La revisión puede tardar hasta 72 horas.'] } },
  'Cuentos para Apagar la Luz': { admin: ['administrar-cuentos'], EN: { nombre: 'inglés', titulo: 'Lights-Out Stories', estado: 'publicado', meta: 'Infantil · versión en inglés · 3 de 5 capítulos', cifras: ['1,2 k', '4,8', '9'], hechos: 3, caps: ['The Sleepy Lighthouse', 'The Cloud That Didn’t Want to Rain', 'The Fox and the Moon'], originales: ['El faro dormilón', 'La nube que no quería llover', 'El zorro y la luna', 'Un tren de estrellas', 'La casa del árbol'], aviso: ['Capítulos en inglés · 3 de 5', 'Sube el capítulo 4 en inglés desde Administrar. Se publican en orden, uno a la vez.'] } }
};
const codigos = { inglés: 'EN', portugués: 'PT', francés: 'FR', alemán: 'DE', italiano: 'IT' };
const adminDe = { 'Memoria de Barrio': ['administrar-memoria'] };
const bancos = ['Bancolombia', 'Davivienda', 'Banco de Bogotá', 'BBVA Colombia', 'Banco de Occidente'];
const svgReloj = '<svg aria-hidden="true" class="rm-icono" focusable="false" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16.5 12"></polyline></svg>';
const svgLapiz = '<svg aria-hidden="true" class="rm-icono" focusable="false" viewBox="0 0 24 24"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"></path><path d="m15 5 4 4"></path></svg>';
const estados = {
  revision: ['rm-estado rm-estado--revision pie-fuerte', `${svgReloj}En revisión`],
  borrador: ['rm-estado rm-estado--borrador pie-fuerte', `${svgLapiz}Borrador`],
  pendiente: ['rm-estado rm-estado--curso pie-fuerte', 'Por traducir']
};
let contadorVersion = 0;
const codigosDe = (serie) => Object.keys(versiones[serie] || {}).filter((clave) => clave !== 'admin');
const titulosVersion = (serie) => codigosDe(serie).map((clave) => versiones[serie][clave].titulo).join(' ');
const tarjetasDe = (raiz) => todos('article.rm-tarjeta-serie', raiz);
export const repintarTarjetas = () => estadoApp.pila.forEach((vista) => { tarjetasDe(vista).forEach(pintarTarjetaIdioma); if (vista.dataset.ruta === 'mis-series') filtrarMisSeries(vista); });
function cambiarEstado(el, tipo) {
  if (el.dataset.origClase === undefined) { el.dataset.origClase = el.className; el.dataset.origHtml = el.innerHTML; }
  const estado = tipo && estados[tipo];
  el.className = estado ? estado[0] : el.dataset.origClase; el.innerHTML = estado ? estado[1] : el.dataset.origHtml;
}
function ocultarSegun(el, ocultar) {
  if (el.dataset.origOculto === undefined) el.dataset.origOculto = el.hidden ? '1' : '';
  el.hidden = ocultar || Boolean(el.dataset.origOculto);
}
function alertaVersion(titulo, detalle, destino) {
  const etiqueta = destino ? 'a' : 'div';
  return `<${etiqueta} class="rm-alerta rm-alerta--revision" data-version=""${destino ? ` data-ir="${destino}" href="#"` : ''}>${svgReloj}`
    + `<span class="rm-alerta__texto"><span class="rm-alerta__titulo pie-fuerte">${escaparHtml(titulo)}</span><span class="rm-alerta__detalle pie">${escaparHtml(detalle)}</span></span></${etiqueta}>`;
}
function avanceBorrador(d) { // traducciones: tres pasos porque reutilizan la portada original
  return `<div class="rm-avance" data-version=""><div class="rm-avance__fila"><span class="pie">Faltan el título y la sinopsis en ${d.nombre}</span><span class="pie-fuerte">1 de 3</span></div>`
    + `<span aria-label="Ficha en ${d.nombre}" aria-valuemax="3" aria-valuemin="0" aria-valuenow="1" class="rm-progreso" role="progressbar"><span class="rm-progreso__valor" style="width:33%"></span></span></div>`;
}
function datosVersion(serie) {
  const ver = versiones[serie];
  let idi = estadoApp.idiomaAdmin[serie] || 'ES';
  if (!ver || !ver[idi]) idi = 'ES';
  return { ver, idi, d: idi !== 'ES' ? ver[idi] : null };
}
function avisoVersion(serie, d) {
  const rev = estadoApp.tradRevision[serie];
  if (rev) return [`Cap. ${rev} en ${d.nombre} en moderación`, 'La revisión puede tardar hasta 72 horas.'];
  return d.estado === 'revision' ? d.aviso : null;
}
function sumarFiltros(tarjeta) { // la serie debe salir al filtrar por borradores o en revisión
  const serie = tarjeta.dataset.serie, filtros = (tarjeta.dataset.filtros || '').split(' ').filter(Boolean);
  const sumar = (clave) => { if (!filtros.includes(clave)) filtros.push(clave); };
  codigosDe(serie).forEach((clave) => { const estado = versiones[serie][clave].estado; if (estado === 'revision') sumar('revision'); if (estado === 'borrador') sumar('borradores'); });
  if (estadoApp.tradRevision[serie]) sumar('revision');
  tarjeta.dataset.filtros = filtros.join(' ');
}
function pintarTarjetaIdioma(tarjeta) {
  const serie = tarjeta.dataset.serie;
  if (!versiones[serie]) return;
  const x = datosVersion(serie), d = x.d, chips = buscar('.rm-idiomas', tarjeta);
  if (chips) codigosDe(serie).forEach((clave) => {
    if (todos('.rm-idioma-chip[data-accion="idioma-chip"]', chips).some((c) => c.textContent.trim() === clave)) return;
    const nuevo = nodoHtml(`<button aria-pressed="false" class="rm-idioma-chip pie-fuerte" data-accion="idioma-chip" type="button">${clave}</button>`), mas = buscar('.rm-idioma-chip--nuevo', chips);
    if (mas) mas.before(nuevo); else chips.appendChild(nuevo);
  });
  todos('.rm-idioma-chip[data-accion="idioma-chip"]', tarjeta).forEach((c) => c.setAttribute('aria-pressed', String(c.textContent.trim() === x.idi)));
  const titulo = buscar('.rm-tarjeta-serie__titulo', tarjeta), meta = buscar('.rm-tarjeta-serie__meta', tarjeta), estado = buscar('.rm-tarjeta-serie__banda .rm-estado', tarjeta);
  if (titulo) titulo.textContent = d ? d.titulo : textoOriginal(titulo);
  if (meta) meta.textContent = d ? d.meta : textoOriginal(meta);
  if (estado) cambiarEstado(estado, d && d.estado !== 'publicado' ? d.estado : null);
  todos('.rm-cifra__valor', tarjeta).forEach((cifra, i) => {
    const nodo = [...cifra.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
    if (!nodo) return;
    if (cifra.dataset.orig === undefined) cifra.dataset.orig = nodo.nodeValue;
    nodo.nodeValue = d ? d.cifras[i] : cifra.dataset.orig;
  });
  todos('.rm-alerta:not([data-version]), .rm-avance:not([data-version])', tarjeta).forEach((a) => ocultarSegun(a, Boolean(d))); todos('[data-version]', tarjeta).forEach((a) => a.remove());
  if (d && chips && d.estado === 'borrador') chips.before(nodoHtml(avanceBorrador(d)));
  else if (d && chips && avisoVersion(serie, d)) chips.before(nodoHtml(alertaVersion(...avisoVersion(serie, d), x.ver.admin[0])));
  sumarFiltros(tarjeta); marcarZonas(tarjeta);
}
export function filtrarMisSeries(vista) {
  const pestana = buscar('[data-accion="filtro-series"][aria-selected="true"]', vista), filtro = pestana ? pestana.dataset.filtro : 'todas';
  const entrada = buscar('input[id^="mis-buscar"]', vista), consulta = entrada ? entrada.value.trim() : '', tarjetas = tarjetasDe(vista);
  tarjetas.forEach((a) => {
    const meta = buscar('.rm-tarjeta-serie__meta', a), texto = `${a.dataset.serie} ${titulosVersion(a.dataset.serie)} ${meta ? textoOriginal(meta) : ''}`.toLowerCase();
    a.hidden = !(a.dataset.filtros || '').split(' ').includes(filtro) || (Boolean(consulta) && !texto.includes(consulta.toLowerCase()));
  });
  todos('[data-vacio-series]', vista).forEach((x) => x.remove());
  if (tarjetas.some((a) => !a.hidden)) return;
  const lupa = '<svg aria-hidden="true" class="rm-icono rm-icono--s" focusable="false" viewbox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>';
  const vacio = nodoHtml(`<div class="rm-vacio" data-vacio-series=""><span class="rm-sello" aria-hidden="true">${consulta ? lupa : icono('circle')}</span><p class="cuerpo-fuerte">${consulta ? 'Sin resultados' : 'Nada por aquí'}</p>`
    + `<p class="rm-vacio__texto metadato">${consulta ? `Ninguna serie coincide con «${escaparHtml(consulta)}».` : 'No tienes series en este estado.'}</p></div>`);
  const ultima = tarjetas[tarjetas.length - 1] || buscar('[aria-label="Filtrar series"]', vista);
  if (ultima) ultima.after(vacio);
}
function prepararOtroIdioma(capa) { // ocultamos idiomas que la serie ya tiene
  const coincide = /«([^»]+)»/.exec((buscar('.rm-hoja__texto', capa) || {}).textContent || ''), serie = coincide && coincide[1];
  if (!serie) return;
  capa.dataset.serieVersion = serie; todos('[data-accion="idioma-borrador"]', capa).forEach((b) => { b.hidden = codigosDe(serie).includes(codigos[b.dataset.idioma]); });
}
function versionDeAdmin(vista) {
  const ruta = vista && vista.dataset && vista.dataset.ruta;
  return Object.keys(versiones).find((serie) => (versiones[serie].admin || []).includes(ruta) && codigosDe(serie).length) || null;
}
function crearBorradorIdioma(serie, nombre) {
  const codigo = codigos[nombre];
  if (!codigo) return;
  const tarjeta = estadoApp.pila.flatMap((vista) => tarjetasDe(vista)).filter((c) => c.dataset.serie === serie).pop();
  const meta = tarjeta && buscar('.rm-tarjeta-serie__meta', tarjeta), categoria = meta ? textoOriginal(meta).split(' · ')[0] : '';
  if (!versiones[serie]) versiones[serie] = { admin: adminDe[serie] || [] };
  versiones[serie][codigo] = { nombre, titulo: serie, estado: 'borrador', meta: `${categoria ? `${categoria} · ` : ''}versión en ${nombre} · borrador`, cifras: ['0', '–', '0'], hechos: 0, caps: [] };
  estadoApp.idiomaAdmin[serie] = codigo; // dejamos la nueva traducción seleccionada
  repintarTarjetas(); estadoApp.pila.forEach((vista) => { if (versionDeAdmin(vista)) pintarAdminIdioma(vista); });
}
function bloqueVersion(serie, d) {
  const rev = estadoApp.tradRevision[serie], n = d.hechos + 1, total = d.originales ? d.originales.length : 0, id = `ver-${++contadorVersion}`;
  const bloqueado = (texto, nota) => `<button aria-describedby="${id}" aria-disabled="true" class="rm-boton rm-boton--secundario rm-boton--bloqueado rm-boton--bloque boton" type="button">${icono('upload')}${escaparHtml(texto)}</button><p class="rm-nota-bloqueo rm-nota-bloqueo--neutra pie" id="${id}">${escaparHtml(nota)}</p>`;
  const nota = (texto) => `<p class="rm-nota-bloqueo rm-nota-bloqueo--neutra pie">${texto}</p>`;
  let html;
  if (d.estado === 'borrador') {
    html = `<div class="rm-alerta rm-alerta--info" data-version="">${svgLapiz}<span class="rm-alerta__texto"><span class="rm-alerta__titulo pie-fuerte">Borrador en ${d.nombre} · 1 de 3</span>`
      + `<span class="rm-alerta__detalle pie">Faltan el título y la sinopsis traducidos. Envía la ficha en ${d.nombre} a moderación; cuando la aprueben podrás subir los capítulos traducidos.</span></span></div>${bloqueado(`Subir capítulo 1 en ${d.nombre}`, `Primero envía la ficha en ${d.nombre} a moderación.`)}`;
  } else if (d.estado === 'revision') html = alertaVersion(d.aviso[0], d.aviso[1]) + bloqueado(`Subir capítulo 1 en ${d.nombre}`, `La versión en ${d.nombre} está en moderación. Cuando la aprueben podrás subir los capítulos en ${d.nombre}, en orden.`);
  else if (rev) html = alertaVersion(`Cap. ${rev} en ${d.nombre} en moderación`, 'La revisión puede tardar hasta 72 horas.') + bloqueado(`Subir capítulo ${rev + 1} en ${d.nombre}`, `El capítulo ${rev} en ${d.nombre} está en moderación. Cuando lo aprueben podrás subir el capítulo ${rev + 1}.`);
  else if (n > total) html = nota(`Todos los capítulos de esta temporada ya están en ${d.nombre}.`);
  else html = nota(`${d.hechos} de ${total} capítulos publicados ya están en ${d.nombre}. Se suben en orden, uno a la vez.`) + `<button class="rm-boton rm-boton--principal rm-boton--bloque boton" data-accion="subir-traduccion" data-n="${n}" type="button">${icono('upload')}Subir capítulo ${n} en ${d.nombre}</button>`;
  return `<div data-version="" style="display: flex; flex-direction: column; gap: var(--espacio-3)">${html}</div>`;
}
function pintarChipsAdmin(vista, serie) {
  const fila = buscar('.rm-estados-fila', vista);
  if (!fila) return;
  const previo = buscar('.rm-idiomas', fila), etiqueta = !previo && buscar('.rm-estado--curso', fila);
  const chips = nodoHtml('<span aria-label="Idioma de la versión" class="rm-idiomas" role="group"><svg aria-hidden="true" class="rm-icono" focusable="false" viewbox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>'
    + '<button aria-pressed="true" class="rm-idioma-chip pie-fuerte" data-accion="idioma-admin" data-idioma="ES" type="button">ES · original</button>'
    + `${codigosDe(serie).map((k) => `<button aria-pressed="false" class="rm-idioma-chip pie-fuerte" data-accion="idioma-admin" data-idioma="${k}" type="button">${k}</button>`).join('')}</span>`);
  if (previo) previo.replaceWith(chips); else if (etiqueta) etiqueta.replaceWith(chips); else fila.appendChild(chips);
}
export function pintarAdminIdioma(vista) {
  const serie = versionDeAdmin(vista);
  if (!serie) return;
  const x = datosVersion(serie), d = x.d, fila = buscar('.rm-estados-fila', vista);
  pintarChipsAdmin(vista, serie); todos('[data-accion="idioma-admin"]', vista).forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.idioma === x.idi)));
  const estado = fila && buscar('.rm-estado', fila), h1 = buscar('main h1', vista), meta = h1 && h1.nextElementSibling;
  if (estado) cambiarEstado(estado, d && d.estado !== 'publicado' ? d.estado : null);
  if (h1) h1.textContent = d ? d.titulo : textoOriginal(h1);
  if (meta) meta.textContent = d ? d.meta : textoOriginal(meta);
  todos('.rm-bloque-temporada', vista).forEach((bloque) => {
    const cabecera = buscar('.rm-bloque-temporada__cabecera', bloque);
    todos('[data-version]', bloque).forEach((z) => z.remove());
    [...bloque.children].forEach((hijo) => { if (hijo !== cabecera) ocultarSegun(hijo, Boolean(d)); });
    if (d) bloque.appendChild(nodoHtml(bloqueVersion(serie, d)));
  });
  todos('.rm-cap-admin', vista).forEach((li) => {
    const n = parseInt((buscar('.rm-cap-admin__numero', li) || {}).textContent, 10), titulo = buscar('.rm-cap-admin__texto .cuerpo-fuerte', li), est = buscar('.rm-estado', li);
    if (!titulo || !est) return;
    const original = textoOriginal(titulo);
    cambiarEstado(est, null); titulo.textContent = original; ocultarSegun(li, false);
    if (!d) return;
    if (!est.className.includes('publicado')) return ocultarSegun(li, true); // solo se traducen capítulos ya publicados
    if (d.estado !== 'publicado') return cambiarEstado(est, 'pendiente');
    if (n <= d.hechos) titulo.textContent = d.caps[n - 1]; else cambiarEstado(est, n === estadoApp.tradRevision[serie] ? 'revision' : 'pendiente');
  });
  marcarZonas(vista);
}
function modoTraduccion(vista) {
  const t = vista.trad, panel = buscar('.rm-panel-titulo', vista), barra = buscar('.rm-barra__titulo', vista);
  const etiqueta = buscar('label[for^="sc-titulo"]', vista), campo = etiqueta && etiqueta.closest('.rm-campo'), entrada = buscar('input[id^="sc-titulo"]', vista), subida = buscar('[data-accion="elegir-audio"]', vista);
  if (panel) { buscar('.antetitulo', panel).textContent = t.serie.toUpperCase(); buscar('h1', panel).textContent = `Capítulo ${t.n} en ${t.nombre}`; }
  if (barra) barra.textContent = 'Capítulo traducido';
  todos('[data-reemplazar="subir-voz-ia"]', vista).forEach((x) => { (x.closest('[role="tablist"]') || x).hidden = true; }); // solo carga de archivo
  if (etiqueta) etiqueta.textContent = `Título en ${t.nombre}`;
  if (entrada) entrada.placeholder = `Título del capítulo en ${t.nombre}`;
  if (campo) campo.after(nodoHtml(`<p class="pie" style="margin-top: calc(var(--espacio-2) * -1); color: var(--tinta-suave)">Título original: «${escaparHtml(t.original)}»</p>`));
  ['pc-t', 'cc-t', 'pub-t'].forEach((id) => { const h = buscar(`[id^="${id}--"], #${id}`, vista), seccion = h && h.closest('section'); if (seccion) seccion.hidden = true; }); // se heredan del original
  if (subida) subida.dataset.n = `${t.original.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${t.idioma.toLowerCase()}.mp3|MP3 · 12:05 · 17 MB`;
}
function pintarCobro(vista) {
  const cobro = estadoApp.cobro;
  if (!cobro) return;
  const chip = buscar('.rm-chip-banco', vista), texto = chip && obtenerUltimoNodoTexto(chip), paypal = cobro.tipo === 'paypal';
  const fila = todos('.rm-fila-ajuste', vista).find((f) => buscar('[data-ir="metodo-cobro"]', f));
  if (texto) texto.nodeValue = paypal ? 'PayPal' : `${cobro.banco} ···· 4821`;
  if (!fila) return;
  buscar('.rm-fila-ajuste__texto .cuerpo-fuerte', fila).textContent = paypal ? 'PayPal' : cobro.banco;
  buscar('.rm-fila-ajuste__texto .metadato', fila).textContent = paypal ? cobro.correo : `${cobro.cuenta} ···· 4821 · ${cobro.titular}`;
}
function elegirTipoCobro(boton) {
  elegirOpcion(boton);
  const vista = raizDe(boton), paypal = /PayPal/.test(boton.textContent), banco = buscar('section[aria-labelledby^="cta-t"]', vista);
  let seccion = buscar('[data-paypal]', vista);
  if (banco) banco.hidden = paypal;
  if (paypal && !seccion && banco) {
    seccion = nodoHtml('<section class="rm-seccion-form" data-paypal=""><h2 class="rm-grupo__titulo antetitulo">PayPal</h2><div class="rm-campo"><label class="rm-campo__etiqueta etiqueta" for="cob-paypal">Correo de tu cuenta PayPal</label>'
      + '<div class="rm-campo__control"><input autocomplete="email" class="rm-campo__entrada cuerpo" id="cob-paypal" placeholder="nombre@ejemplo.com" type="email" value="alex@rumoria.app"></div>'
      + '<p class="rm-campo__mensaje pie">PayPal cobra su propia comisión por cada retiro.</p></div></section>');
    banco.after(seccion);
  }
  if (seccion) seccion.hidden = !paypal;
  marcarZonas(vista);
}
function pintarMetodoCobro(vista) {
  const cobro = estadoApp.cobro;
  if (!cobro) return;
  if (cobro.tipo === 'paypal') {
    const radio = todos('.rm-opciones [data-accion="metodo-cobro-tipo"]', vista).find((r) => /PayPal/.test(r.textContent)), entrada = buscar('[data-paypal] input', vista);
    if (radio) elegirTipoCobro(radio);
    if (entrada) entrada.value = cobro.correo;
    return;
  }
  const selector = buscar('button.rm-selector .rm-selector__fila .cuerpo-fuerte', vista), titular = buscar('input[id^="cob-tit"]', vista);
  if (selector) selector.textContent = cobro.banco;
  todos('.rm-segmentado [role="radio"]', vista).forEach((r) => { if (r.textContent.trim() === cobro.cuenta) elegirOpcion(r); });
  if (titular) titular.value = cobro.titular;
}
function guardarCobro(boton) {
  const vista = raizDe(boton), seccion = buscar('[data-paypal]', vista), paypal = seccion && !seccion.hidden;
  let nuevo;
  if (paypal) {
    const correo = buscar('input', seccion).value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return aviso('Escribe el correo de tu cuenta PayPal');
    nuevo = { tipo: 'paypal', correo };
  } else {
    const titular = ((buscar('input[id^="cob-tit"]', vista) || {}).value || '').trim(), cuenta = ((buscar('.rm-segmentado [aria-checked="true"]', vista) || {}).textContent || 'Ahorros').trim();
    if (!titular) return aviso('Escribe el nombre del titular');
    nuevo = { tipo: 'banco', banco: buscar('button.rm-selector .rm-selector__fila .cuerpo-fuerte', vista).textContent.trim(), cuenta, titular };
  }
  estadoApp.cobro = nuevo;
  return ejecutarConEspera(boton, 700).then(() => {
    estadoApp.pila.forEach((v) => { if (/^billetera/.test(v.dataset.ruta)) pintarCobro(v); });
    if (vistaSuperior() === vista) volverAtras().then(() => aviso('Método de cobro actualizado'));
  });
}
export const datosCap = (li) => {
  const pie = (buscar('.rm-cap-nota__texto .pie', li) || {}).textContent || '';
  return { t: (/Temporada (\d+)/.exec(pie) || [])[1] || '', n: Number((buscar('.rm-cap-nota__n', li) || {}).textContent || 0), nota: parseFloat(((buscar('.rm-valoracion', li) || {}).textContent || '0').replace(',', '.')), cuantas: Number((/(\d+) reseñas/.exec(pie) || [0, 0])[1]) };
};
export const botonMas = (seccion) => buscar('button[data-accion="mostrar-mas"]', seccion);
const cabeceraDe = (articulo) => { let c = articulo.previousElementSibling; while (c && !c.classList.contains('rm-grupo-resenas__cabecera')) c = c.previousElementSibling; return c; };
const valorEstrellas = (articulo) => { const e = buscar('.rm-estrellas', articulo); return e ? parseFloat((e.getAttribute('aria-label') || '0').replace(',', '.')) : 0; };
export function filtrarResenas(vista) {
  const chip = buscar('ul[aria-label="Filtrar reseñas"] [aria-pressed="true"]', vista), filtro = chip ? chip.dataset.filtro : 'todas', cap = estadoApp.filtroCap;
  const excluye = (a) => (filtro === 'sin-responder' && !buscar('.rm-estado--revision', a)) || (filtro === 'positivas' && valorEstrellas(a) < 4) || (filtro === 'criticas' && valorEstrellas(a) > 3);
  todos('article.rm-resena', vista).forEach((a) => {
    const c = cabeceraDe(a), m = c && /TEMPORADA (\d+) · CAPÍTULO (\d+)/.exec((buscar('.antetitulo', c) || {}).textContent || '');
    a.hidden = (!cap && a.hasAttribute('data-mas')) || Boolean(cap && !(m && m[1] === cap.t && Number(m[2]) === cap.n)) || excluye(a);
  });
  todos('.rm-grupo-resenas__cabecera', vista).forEach((c) => {
    let s = c.nextElementSibling, alguna = false;
    while (s && !s.classList.contains('rm-grupo-resenas__cabecera')) { if (s.matches('article.rm-resena') && !s.hidden) alguna = true; s = s.nextElementSibling; }
    c.hidden = !alguna;
  });
  const seccion = buscar('section[aria-labelledby^="lr-t"]', vista), mas = seccion && botonMas(seccion), hay = todos('article.rm-resena', vista).some((a) => !a.hidden);
  let vacio = seccion && buscar('[data-vacio-cap]', seccion);
  if (mas) mas.hidden = Boolean(cap);
  if (seccion && !hay && !vacio) { vacio = nodoHtml('<p class="metadato" data-vacio-cap="" style="padding: var(--espacio-4) 0; color: var(--tinta-suave)"></p>'); (mas || seccion.lastElementChild).before(vacio); }
  if (!vacio) return;
  vacio.hidden = hay || todos('article.rm-resena[data-mas][hidden]', vista).some((a) => !cap && !excluye(a));
  vacio.textContent = filtro === 'sin-responder' ? 'Estás al día: respondiste todas las reseñas de esta selección.' : (cap ? 'No hay reseñas recientes de este capítulo con este filtro.' : 'No hay reseñas con este filtro.');
}
function prepararResponder(capa, origen) {
  const articulo = origen && origen.closest('article.rm-resena'), nombre = articulo && buscar('.rm-resena__quien .cuerpo-fuerte', articulo).textContent;
  if (!articulo || nombre === 'Sara Gómez') return;
  const cuando = buscar('.rm-resena__quien .pie', articulo).textContent, cabecera = cabeceraDe(articulo), m = cabecera && /TEMPORADA (\d+) · CAPÍTULO (\d+)/.exec(buscar('.antetitulo', cabecera).textContent);
  const estrellas = buscar('.rm-estrellas', articulo), estrellasCapa = buscar('.rm-estrellas', capa), foto = buscar('.rm-resena__cabecera img', articulo), fotoCapa = buscar('.rm-resena__cabecera img', capa), area = buscar('textarea', capa);
  buscar('.rm-hoja__titulo', capa).textContent = `Responder a ${nombre}`;
  buscar('.rm-resena__quien .cuerpo-fuerte', capa).textContent = nombre;
  buscar('.rm-resena__quien .pie', capa).textContent = cabecera ? `${buscar('.cuerpo-fuerte', cabecera).textContent}${m ? ` · T${m[1]} · Cap. ${m[2]}` : ''} · ${cuando}` : cuando;
  if (foto && fotoCapa) fotoCapa.src = foto.getAttribute('src');
  if (estrellas && estrellasCapa) estrellasCapa.replaceWith(estrellas.cloneNode(true));
  buscar('.rm-resena__texto', capa).textContent = buscar('.rm-resena__texto', articulo).textContent;
  area.value = '';
  area.placeholder = 'Escribe tu respuesta';
}
function publicarRespuesta(boton) {
  const capa = raizDe(boton), area = buscar('textarea', capa), texto = area ? area.value.trim() : '', articulo = estadoApp.origen && estadoApp.origen.closest('article.rm-resena');
  if (!texto) return aviso('Escribe tu respuesta');
  cerrarModal();
  if (articulo) {
    let respuesta = buscar('.rm-resena__respuesta', articulo), acciones = buscar('.rm-resena__acciones', articulo);
    if (buscar('.rm-estado--revision', articulo)) buscar('.rm-estado--revision', articulo).remove();
    if (!respuesta) {
      respuesta = nodoHtml('<div class="rm-resena__respuesta"><span class="pie-fuerte">Tu respuesta</span><span class="metadato"></span></div>');
      if (acciones) articulo.insertBefore(respuesta, acciones); else articulo.appendChild(respuesta);
    }
    buscar('.metadato', respuesta).textContent = texto;
    if (buscar('[data-accion="responder"]', articulo)) buscar('[data-accion="responder"]', articulo).remove();
    const vista = raizDe(articulo), cuenta = buscar('[data-filtro="sin-responder"] .rm-chip__cuenta', vista);
    if (cuenta) cuenta.textContent = String(todos('article.rm-resena .rm-estado--revision', vista).length);
    filtrarResenas(vista);
  }
  return aviso('Respuesta publicada');
}
function filtrarPorCapitulo(enlace) {
  const vista = raizDe(enlace), d = datosCap(enlace.closest('li')), lista = buscar('section[aria-labelledby^="lr-t"]', vista);
  estadoApp.filtroCap = { t: d.t, n: d.n };
  if (!lista) return;
  const chips = buscar('ul[aria-label="Filtrar reseñas"]', lista), viejo = buscar('[data-accion="quitar-filtro-cap"]', lista), titulo = buscar('.rm-cap-nota__texto .cuerpo-fuerte', enlace).textContent.trim();
  const li = nodoHtml(`<li><button aria-label="Quitar el filtro: T${d.t} · Cap. ${d.n}, ${escaparHtml(titulo)}" aria-pressed="true" class="rm-chip pie-fuerte" data-accion="quitar-filtro-cap" type="button">T${d.t} · Cap. ${d.n}${icono('x')}</button></li>`);
  if (viejo) viejo.closest('li').remove();
  chips.insertBefore(li, chips.firstElementChild);
  marcarZonas(li);
  filtrarResenas(vista);
  lista.scrollIntoView({ behavior: movimientoReducido.matches ? 'auto' : 'smooth', block: 'start' });
}
function hidratar(raiz) {
  const ruta = raiz.dataset && raiz.dataset.ruta;
  if (ruta === 'subir-capitulo' && estadoApp.subirTrad) { raiz.trad = estadoApp.subirTrad; estadoApp.subirTrad = null; modoTraduccion(raiz); }
  if (ruta === 'mis-series') { tarjetasDe(raiz).forEach(pintarTarjetaIdioma); filtrarMisSeries(raiz); }
  if (versionDeAdmin(raiz)) pintarAdminIdioma(raiz);
  if (ruta === 'billetera') pintarCobro(raiz);
  if (ruta === 'metodo-cobro') pintarMetodoCobro(raiz);
}

export function inicializarTraduccionesBilletera() {
  registrarPreparadorModal(/^otro-idioma/, prepararOtroIdioma); registrarHidratadorVista(hidratar);
  registrarPreparadorModal('resenas-responder', prepararResponder);
  registrarAcciones({
    'idioma-chip': (boton) => {
      const tarjeta = boton.closest('article.rm-tarjeta-serie');
      elegirEnGrupo(boton, boton.closest('.rm-idiomas'));
      if (tarjeta && versiones[tarjeta.dataset.serie]) { estadoApp.idiomaAdmin[tarjeta.dataset.serie] = boton.textContent.trim(); pintarTarjetaIdioma(tarjeta); }
    },
    'idioma-admin': (boton) => {
      const vista = raizDe(boton), serie = versionDeAdmin(vista);
      if (!serie) return;
      estadoApp.idiomaAdmin[serie] = boton.dataset.idioma; pintarAdminIdioma(vista); estadoApp.pila.forEach((v) => tarjetasDe(v).forEach(pintarTarjetaIdioma));
    },
    'subir-traduccion': (boton) => {
      const vista = raizDe(boton), serie = versionDeAdmin(vista), x = datosVersion(serie), n = Number(boton.dataset.n);
      estadoApp.subirTrad = { serie, idioma: x.idi, nombre: x.d.nombre, n, original: x.d.originales[n - 1], admin: vista.dataset.ruta }; irAVista('subir-capitulo');
    },
    'idioma-borrador': (boton) => {
      const serie = raizDe(boton).dataset.serieVersion;
      cerrarModal();
      if (serie) crearBorradorIdioma(serie, boton.dataset.idioma);
      aviso(`Borrador en ${boton.dataset.idioma} creado`);
    },
    'barra-mes': (boton) => {
      const cabecera = buscar('.rm-grafico__cabecera', raizDe(boton)), m = /^(\w+): (.+)$/.exec(boton.getAttribute('aria-label'));
      todos('.rm-grafico__barra', boton.parentElement).forEach((barra) => {
        barra.setAttribute('aria-pressed', String(barra === boton));
        if (barra.lastElementChild) barra.lastElementChild.className = barra === boton ? 'pie-fuerte' : 'pie';
      });
      if (m && cabecera) { buscar('.pie', cabecera).textContent = nombresMesesBilletera[m[1]] || m[1]; buscar('.rm-numero', cabecera).textContent = m[2]; }
    },
    'filtro-movimientos': (boton) => {
      seleccionarPestana(boton);
      todos('li.rm-movimiento', raizDe(boton)).forEach((li) => {
        const ingreso = Boolean(buscar('.rm-movimiento__monto--ingreso', li));
        li.hidden = (boton.dataset.filtro === 'ingresos' && !ingreso) || (boton.dataset.filtro === 'retiros' && ingreso);
      });
    },
    monto: (boton) => {
      elegirOpcion(boton);
      const capa = raizDe(boton), confirmar = buscar('.rm-hoja__acciones .rm-boton--principal', capa), todo = /USD [\d.,]+/.exec((buscar('.rm-hoja__texto', capa) || {}).textContent || '');
      if (confirmar) confirmar.textContent = `Retirar ${boton.textContent.trim() === 'Todo' && todo ? todo[0] : boton.textContent.trim()}`;
    },
    banco: (boton) => {
      const texto = buscar('.rm-selector__fila .cuerpo-fuerte', boton);
      texto.textContent = bancos[(bancos.indexOf(texto.textContent.trim()) + 1) % bancos.length];
    },
    'filtro-resenas': (boton) => { elegirEnGrupo(boton, boton.closest('ul')); filtrarResenas(raizDe(boton)); },
    responder: (boton) => { estadoApp.origen = boton; abrirModal('resenas-responder'); },
    'publicar-respuesta': publicarRespuesta,
    'filtro-capitulo': filtrarPorCapitulo,
    'quitar-filtro-cap': (boton) => { const vista = raizDe(boton); estadoApp.filtroCap = null; boton.closest('li').remove(); filtrarResenas(vista); },
    'metodo-cobro-tipo': elegirTipoCobro,
    'guardar-cobro': guardarCobro
  });
}
