import {
  animarElemento, buscarElemento as buscar, buscarTodos as todos, crearIconoSvg as icono, crearNodoHtml as nodoHtml, limitarValor, mostrarAviso as aviso, obtenerRaizVista as raizDe, obtenerUltimoNodoTexto
} from '../utils/dom-animaciones.js';
import { actualizarContadorTexto, elegirOpcion, marcarZonasInteractivas as marcarZonas, mostrarEstadoGenerando, plegarElemento } from '../utils/controles-interfaz.js';
import { escaparHtml, formatearMinutosSegundos as tiempo } from '../utils/formato-fechas.js';
import { estadoApp, nodosBase, registrarAcciones } from './estado-global.js';
import { vistaSuperior } from './navegacion-vistas.js';
import { alCambiarReproduccion, alternarPista, pintarPista } from './reproductor-audio.js';
import { cerrarModal, registrarPreparadorModal } from './gestor-modales.js';

const centro = 188;
const anchoLinea = 376;
const pasosRegla = [[0.25, 1], [0.5, 2], [1, 5], [2, 10], [5, 30], [10, 60], [30, 300], [60, 300], [120, 600]];
const pasosVolumen = [0, 25, 35, 50, 75, 100, 125, 150, 200];
const claseVoz = /rm-voz--\d+/;
const sinPrefijo = /^(Efecto|Música): /;
const estiloVacio = 'class="rm-en-cursor__texto metadato" style="color: var(--tinta-suave)"';
const asas = '<span aria-hidden="true" class="rm-bloque__asa rm-bloque__asa--inicio"></span><span aria-hidden="true" class="rm-bloque__asa rm-bloque__asa--fin"></span>';
let textosGuion = null, relojEditor = null, arrastre = null;
const num = (el, clave) => parseFloat(el.dataset[clave]);
const etiquetaDe = (bloque) => bloque.getAttribute('aria-label') || '';
const plantillaBarra = (id) => { const p = document.getElementById(id); return p && p.content.querySelector('.rm-herramientas'); };
const seleccionado = (vista) => buscar('.rm-linea-tiempo .rm-bloque[aria-pressed="true"]', vista);
const claseDe = (el) => (claseVoz.exec(el.className) || ['rm-voz--1'])[0];
export const nombreBloque = (bloque) => etiquetaDe(bloque).replace(/, de \d+:\d{2} a \d+:\d{2}$/, '');
const esGrabacion = (bloque) => /^Grabación/.test(etiquetaDe(bloque));
const esMusica = (bloque) => /^Música/.test(etiquetaDe(bloque));
export const esVoz = (bloque) => /rm-voz--\d/.test(bloque.className) && !esGrabacion(bloque);
const volumenDe = (bloque) => Number(bloque.dataset.vol || (esMusica(bloque) ? 35 : 100));
const quienDe = (bloque, patron = / de (.+)$/) => (patron.exec(nombreBloque(bloque)) || [0, ''])[1];
const geometriaDe = (linea) => ({ cursor: num(linea, 'cursor'), px: num(linea, 'px'), total: num(linea, 'total') });
const rangoTexto = (bloque) => `de ${tiempo(num(bloque, 't0'))} a ${tiempo(num(bloque, 't1'))}`;
const etiquetarBloque = (bloque) => bloque.setAttribute('aria-label', `${nombreBloque(bloque)}, ${rangoTexto(bloque)}`);
const palabraPista = (efecto) => (efecto ? 'efecto' : 'música');
const cabezasDe = (linea, efecto) => todos(`.rm-pista__cabeza [aria-label^="Agregar ${palabraPista(efecto)}"]`, linea);
const etiquetaPista = (efecto, n) => `Agregar ${palabraPista(efecto)} en la pista de ${efecto ? 'efectos' : 'música'} ${n}`;
const hayPaso = (lista, vista) => lista.some((paso) => paso.v === vista);
function colocarBloque(bloque, geo) {
  const t0 = num(bloque, 't0'), izquierda = centro + (t0 - geo.cursor) * geo.px, ancho = (num(bloque, 't1') - t0) * geo.px;
  const visibleIni = Math.max(izquierda, 0), borde = bloque.getAttribute('aria-pressed') === 'true' ? 14 : 8;
  Object.assign(bloque.style, { left: `${izquierda.toFixed(1)}px`, width: `${ancho.toFixed(1)}px`, paddingLeft: `${(borde + (visibleIni - izquierda)).toFixed(1)}px`, paddingRight: `${borde}px` });
  const onda = buscar('.rm-bloque__onda', bloque);
  if (!onda) return;
  onda.setAttribute('preserveAspectRatio', 'none'); onda.setAttribute('width', String(Math.max(8, Math.round(Math.min(izquierda + ancho, anchoLinea) - visibleIni - 2 * borde))));
}
function reubicar(linea) {
  const geo = geometriaDe(linea), regla = buscar('.rm-linea-tiempo__regla', linea);
  const [paso, mayor] = pasosRegla.find((par) => par[0] * geo.px >= 24) || pasosRegla[pasosRegla.length - 1];
  let html = '';
  for (let t = 0; regla && t <= geo.total + 1e-6; t += paso) {
    const x = centro + (t - geo.cursor) * geo.px, esMayor = Math.abs(t / mayor - Math.round(t / mayor)) < 1e-6;
    if (x < 0 || x > anchoLinea) continue;
    html += `<span class="rm-linea-tiempo__tic${esMayor ? ' rm-linea-tiempo__tic--mayor' : ''}" style="left:${x.toFixed(1)}px"></span>`;
    if (esMayor && x >= 18 && x <= anchoLinea - 18) html += `<span class="rm-linea-tiempo__etiqueta tiempo" style="left:${x.toFixed(1)}px">${tiempo(t)}</span>`;
  }
  if (regla) { regla.innerHTML = html; Object.assign(linea.dataset, { paso: String(paso), mayor: String(mayor) }); }
  todos('.rm-bloque', linea).forEach((bloque) => colocarBloque(bloque, geo));
}
export function renumerarBloques(linea) {
  todos('.rm-bloque', linea).filter(esVoz).sort((a, b) => num(a, 't0') - num(b, 't0')).forEach((bloque, i) => {
    const nombre = buscar('.rm-bloque__nombre', bloque);
    if (nombre) nombre.textContent = `Línea ${i + 1}`;
    bloque.setAttribute('aria-label', `Línea ${i + 1} de ${quienDe(bloque, /de (.+)$/)}, ${rangoTexto(bloque)}`);
  });
}
function correrDesde(linea, desde, delta, salvo) {
  todos('.rm-bloque', linea).forEach((bloque) => {
    if (bloque === salvo || esMusica(bloque) || num(bloque, 't0') < desde - 1e-6) return;
    bloque.dataset.t0 = String(Math.max(0, num(bloque, 't0') + delta)); bloque.dataset.t1 = String(Math.max(0, num(bloque, 't1') + delta)); etiquetarBloque(bloque);
  });
}
function textoBloque(bloque) {
  if (bloque.dataset.texto !== undefined) return bloque.dataset.texto;
  const plantilla = document.getElementById('pr-v-estudio-guion');
  if (!textosGuion) textosGuion = plantilla ? [...plantilla.content.querySelectorAll('textarea')].map((area) => area.textContent) : [];
  bloque.dataset.texto = textosGuion[Number(quienDe(bloque, /^Línea (\d+)/) || 0) - 1] || '';
  return bloque.dataset.texto;
}
function instantanea(vista) {
  const barra = buscar('.rm-herramientas', vista);
  return { v: vista, lt: buscar('.rm-linea-tiempo', vista).outerHTML, hb: barra ? barra.outerHTML : '' };
}
function pintarHistorial(vista) {
  const deshacer = buscar('[aria-label="Deshacer"]', vista), rehacer = buscar('[aria-label="Rehacer"]', vista);
  if (deshacer) { deshacer.dataset.accion = 'deshacer'; if (hayPaso(estadoApp.deshacer, vista)) delete deshacer.dataset.vacio; else deshacer.dataset.vacio = ''; }
  if (rehacer && hayPaso(estadoApp.rehacer, vista)) { rehacer.removeAttribute('aria-disabled'); rehacer.dataset.accion = 'rehacer'; }
  else if (rehacer) { rehacer.setAttribute('aria-disabled', 'true'); delete rehacer.dataset.accion; rehacer.dataset.aviso = 'No hay nada para rehacer'; }
  marcarZonas(vista);
}
export function guardarPaso(vista) {
  const linea = buscar('.rm-linea-tiempo', vista);
  if (!linea) return;
  todos('.rm-bloque', linea).filter(esVoz).forEach(textoBloque); estadoApp.deshacer.push(instantanea(vista));
  if (estadoApp.deshacer.length > 40) estadoApp.deshacer.shift();
  estadoApp.rehacer = []; pintarHistorial(vista);
}
function recorrerHistorial(boton, origen, destino, texto) {
  const vista = raizDe(boton), indice = origen.map((paso) => paso.v).lastIndexOf(vista);
  if (indice < 0) return false;
  const [paso] = origen.splice(indice, 1), linea = buscar('.rm-linea-tiempo', vista), barra = buscar('.rm-herramientas', vista);
  destino.push(instantanea(vista));
  if (linea) linea.replaceWith(nodoHtml(paso.lt));
  if (barra && paso.hb) barra.replaceWith(nodoHtml(paso.hb));
  pintarHistorial(vista); aviso(texto);
  return true;
}
function marcarBloque(bloque, activo) {
  bloque.setAttribute('aria-pressed', String(activo)); todos('.rm-bloque__asa', bloque).forEach((asa) => asa.remove());
  if (activo) bloque.insertAdjacentHTML('beforeend', asas);
  const linea = bloque.closest('.rm-linea-tiempo');
  if (linea) colocarBloque(bloque, geometriaDe(linea));
}
function barraSeleccion(vista, bloque) {
  const barra = buscar('.rm-herramientas', vista), mejora = vista.dataset.ruta === 'mejora-editor', modelo = plantillaBarra('pr-v-estudio-editor-seleccion');
  if (!barra || (!mejora && !modelo)) return;
  if (mejora && !estadoApp.barraMejora) estadoApp.barraMejora = barra.outerHTML;
  if (!mejora && !estadoApp.barraEditor && vista.dataset.ruta === 'estudio-editor') estadoApp.barraEditor = barra.outerHTML;
  const nueva = mejora ? nodoHtml(estadoApp.barraMejora) : modelo.cloneNode(true), cabecera = buscar('.rm-herramientas__cabecera', nueva);
  const voz = esVoz(bloque), quien = quienDe(bloque, /de (.+)$/), t0 = num(bloque, 't0'), duracion = num(bloque, 't1') - t0;
  const titulo = mejora ? (esGrabacion(bloque) ? 'Grabación' : nombreBloque(bloque)) : voz ? nombreBloque(bloque).replace(/ de .+$/, '') : nombreBloque(bloque).replace(sinPrefijo, '');
  const pie = mejora ? `Dura <span class="tiempo">${tiempo(duracion)}</span> · empieza en <span class="tiempo">${tiempo(t0)}</span>`
    : `Empieza en <span class="tiempo">${tiempo(t0)}</span> · dura ${String(Math.round(duracion * 10) / 10).replace('.', ',')} s`;
  buscar('.metadato-fuerte', cabecera).textContent = voz && !mejora ? `${titulo} · ${quien}` : titulo; buscar('.pie', cabecera).innerHTML = pie;
  nueva.setAttribute('aria-label', `${titulo} seleccionada`);
  if (!mejora) {
    const avatar = buscar('.rm-voz-avatar', cabecera), quitar = buscar('[aria-label="Quitar la selección"]', cabecera), editar = todos('.rm-herramienta', nueva).find((h) => h.dataset.reemplazar === 'estudio-guion');
    if (voz) { avatar.className = avatar.className.replace(claseVoz, claseDe(bloque)); avatar.textContent = quien.charAt(0); }
    else avatar.replaceWith(nodoHtml(`<span aria-hidden="true" class="rm-pista__icono">${icono(esMusica(bloque) ? 'music' : 'audio-waveform')}</span>`));
    delete quitar.dataset.reemplazar;
    quitar.dataset.accion = 'quitar-seleccion';
    if (editar && !voz) { delete editar.dataset.reemplazar; editar.dataset.capa = esMusica(bloque) ? 'estudio-agregar-musica' : 'estudio-agregar-efecto'; }
    const volumen = buscar('[data-accion="volumen"]', nueva);
    if (volumen) volumen.setAttribute('aria-label', `Volumen: ${volumenDe(bloque)} %`);
  }
  barra.replaceWith(nueva); marcarZonas(vista);
}
function barraSinSeleccion(vista) {
  const barra = buscar('.rm-herramientas', vista), modelo = plantillaBarra('pr-v-estudio-editor'), mejora = vista.dataset.ruta === 'mejora-editor';
  if (!barra || !modelo) return;
  if (mejora && !estadoApp.barraMejora) estadoApp.barraMejora = barra.outerHTML;
  const nueva = modelo.cloneNode(true);
  if (mejora) {
    todos('.rm-herramienta', nueva).forEach((h) => { if (h.dataset.reemplazar === 'estudio-guion' || h.dataset.capa === 'estudio-voces') h.remove(); });
    nueva.appendChild(nodoHtml(`<button class="rm-herramienta" data-aviso="Abriría tus archivos para reemplazar la grabación" type="button">${icono('file-audio')}<span class="pie-fuerte">Archivo</span></button>`));
    nueva.setAttribute('aria-label', 'Agregar al audio');
  }
  barra.replaceWith(nueva); marcarZonas(vista);
}
function pistaVacia(linea, efecto, n) {
  const capa = `estudio-agregar-${efecto ? 'efecto' : 'musica'}`, svg = (cabezasDe(linea, efecto)[0] || document).querySelector('svg');
  return nodoHtml(`<div class="rm-pista rm-pista--vacia"><span class="rm-pista__cabeza"><button aria-label="${etiquetaPista(efecto, n)}" class="rm-pista__icono" data-capa="${capa}" type="button">${svg ? svg.outerHTML : icono(efecto ? 'audio-waveform' : 'music')}</button></span>`
    + `<div class="rm-pista__carril"><button class="rm-enlace pie-fuerte" data-capa="${capa}" type="button">Agregar ${palabraPista(efecto)}</button>`
    + `<button aria-label="Quitar pista" class="rm-boton-icono rm-boton-icono--plano" data-accion="quitar-pista" type="button">${icono('x', 'rm-icono--s')}</button></div></div>`);
}
function pintarTiempoTotal(vista, linea) {
  const marca = buscar('.rm-transporte-editor__tiempo', vista);
  if (marca) marca.innerHTML = `<span>${tiempo(num(linea, 'cursor'))}</span> / ${tiempo(num(linea, 'total'))}`;
}
function pintarEnCursor(vista, linea) {
  const seccion = buscar('.rm-en-cursor', vista);
  if (!seccion || !linea) return;
  const bloques = todos('.rm-bloque', linea), t = num(linea, 'cursor'), dentro = (b) => num(b, 't0') <= t + 1e-6 && t < num(b, 't1') - 1e-6;
  const voz = bloques.find((b) => esVoz(b) && dentro(b));
  let html = `<p ${estiloVacio}>Sin voces en este punto</p>`;
  bloques.filter(esVoz).forEach(textoBloque);
  if (vista.dataset.ruta === 'mejora-editor') {
    if (seccion.quien === undefined) seccion.quien = (buscar('.rm-en-cursor__quien', seccion) || {}).outerHTML || '';
    html = bloques.some((b) => esGrabacion(b) && dentro(b)) ? seccion.quien : `<p ${estiloVacio}>Sin grabación en este punto</p>`;
  } else if (voz) {
    html = `<p class="rm-en-cursor__quien"><span aria-hidden="true" class="rm-voz-avatar rm-voz-avatar--s ${claseDe(voz)} iniciales-s">${escaparHtml(quienDe(voz).charAt(0))}</span>`
      + `<span class="cuerpo-fuerte">${escaparHtml(quienDe(voz))}</span><span class="pie">${nombreBloque(voz).replace(/ de .+$/, '')}</span></p><p class="rm-en-cursor__texto cuerpo">${escaparHtml(textoBloque(voz))}</p>`;
  }
  const sonidos = bloques.filter((b) => !esVoz(b) && !esGrabacion(b) && dentro(b)).slice(0, 2)
    .map((b) => `<span class="rm-sonido pie-fuerte">${icono(esMusica(b) ? 'music' : 'audio-waveform')}<span>${escaparHtml(nombreBloque(b).replace(sinPrefijo, ''))}</span></span>`);
  seccion.innerHTML = `${html}<p class="rm-en-cursor__ambiente">${sonidos.join('')}</p>`;
}
function moverCursor(vista, linea, t) {
  linea.dataset.cursor = String(Math.round(limitarValor(t, 0, num(linea, 'total')) * 100) / 100); reubicar(linea); pintarTiempoTotal(vista, linea); pintarEnCursor(vista, linea);
  const reproducir = buscar('.rm-transporte-editor .rm-reproducir', vista);
  if (!reproducir) return;
  reproducir.dataset.etiq = `Reproducir desde ${tiempo(num(linea, 'cursor'))}`; pintarPista(reproducir);
}
function editorSonando(activo) {
  clearInterval(relojEditor); relojEditor = null;
  if (!activo) return;
  relojEditor = setInterval(() => {
    const vista = vistaSuperior(), linea = vista && buscar('.rm-linea-tiempo', vista);
    if (!linea || !(estadoApp.sonando === 'editor' || estadoApp.sonando === 'mejora')) { clearInterval(relojEditor); relojEditor = null; return; }
    const total = num(linea, 'total'), t = num(linea, 'cursor') + (vista.dataset.ruta === 'mejora-editor' ? 0.4 : 0.1);
    moverCursor(vista, linea, Math.min(t, total));
    if (t >= total) alternarPista(estadoApp.sonando);
  }, 100);
}
function editaSonido(origen, prefijo) {
  const vista = vistaSuperior(), elegido = vista && seleccionado(vista);
  return origen && origen.closest && origen.closest('.rm-herramientas') && elegido && etiquetaDe(elegido).startsWith(`${prefijo}:`) ? elegido : null;
}
function prepararSonido(capa, origen, prefijo) {
  const elegido = editaSonido(origen, prefijo);
  if (!elegido) return;
  const titulo = buscar('.rm-hoja__titulo', capa), area = buscar('textarea', capa), duracion = num(elegido, 't1') - num(elegido, 't0');
  const texto = obtenerUltimoNodoTexto(buscar('[data-accion="crear-sonido"]', capa) || capa);
  if (titulo) titulo.textContent = prefijo === 'Efecto' ? 'Editar efecto' : 'Editar música';
  if (area) { area.value = nombreBloque(elegido).replace(sinPrefijo, ''); actualizarContadorTexto(area); }
  if (texto) texto.nodeValue = 'Regenerar';
  todos('[role="radio"]', capa).forEach((radio) => { if (Math.abs(parseFloat(radio.textContent) - duracion) < 0.05) elegirOpcion(radio); });
}
function crearSonido(capa, tipo) {
  const vista = vistaSuperior(), origen = estadoApp.origen, descripcion = ((buscar('textarea', capa) || {}).value || '').trim();
  const duracionTexto = (buscar('[role="radio"][aria-checked="true"]', capa) || { textContent: '5 s' }).textContent.trim();
  cerrarModal();
  if (!vista || !/^(estudio-editor|mejora-editor)/.test(vista.dataset.ruta)) return;
  const linea = buscar('.rm-linea-tiempo', vista), prefijo = tipo === 'efecto' ? 'Efecto' : 'Música';
  const modelo = linea && buscar(`button.rm-bloque[aria-label^="${prefijo}:"]`, linea);
  if (!modelo) return;
  guardarPaso(vista);
  const geo = geometriaDe(linea), editando = editaSonido(origen, prefijo), nombreNuevo = descripcion || prefijo;
  const finVoces = Math.max(0, ...todos('.rm-bloque', linea).filter((b) => esVoz(b) || esGrabacion(b)).map((b) => num(b, 't1'))) || geo.total;
  const largo = (desde) => Math.max(1, (/min/.test(duracionTexto) ? 60 : /final/.test(duracionTexto) ? Math.max(10, finVoces - desde) : parseFloat(duracionTexto)) || 5);
  const poner = (bloque, ini, fin) => {
    Object.assign(bloque.dataset, { t0: String(ini), t1: String(fin) }); bloque.setAttribute('aria-label', `${prefijo}: ${nombreNuevo}, de ${tiempo(ini)} a ${tiempo(fin)}`);
    if (buscar('.rm-bloque__nombre', bloque)) buscar('.rm-bloque__nombre', bloque).textContent = nombreNuevo;
  };
  let t0 = editando ? num(editando, 't0') : geo.cursor;
  if (editando) {
    poner(editando, t0, t0 + largo(t0)); colocarBloque(editando, geo); mostrarEstadoGenerando([editando]); barraSeleccion(vista, editando);
    return pintarEnCursor(vista, linea);
  }
  const pista = origen && origen.closest && origen.closest('.rm-pista');
  const carril = pista && linea.contains(pista) && !pista.classList.contains('rm-pista--agregar') ? buscar('.rm-pista__carril', pista) : modelo.parentElement;
  if (pista && pista.classList.contains('rm-pista--vacia')) { pista.classList.remove('rm-pista--vacia'); carril.innerHTML = ''; }
  let duracion = largo(t0), choca;
  do { // si choca en la misma pista lo acomodamos detrás
    choca = todos('.rm-bloque', carril).find((b) => num(b, 't0') < t0 + duracion - 1e-6 && num(b, 't1') > t0 + 1e-6);
    if (choca) { t0 = num(choca, 't1'); duracion = largo(t0); }
  } while (choca);
  if (t0 + duracion > geo.total) { linea.dataset.total = String(t0 + duracion); pintarTiempoTotal(vista, linea); }
  const nuevo = modelo.cloneNode(true);
  poner(nuevo, t0, t0 + duracion); todos('.rm-bloque__asa', nuevo).forEach((asa) => asa.remove()); nuevo.setAttribute('aria-pressed', 'false'); nuevo.removeAttribute('data-estatico');
  delete nuevo.dataset.reemplazar;
  nuevo.dataset.accion = 'bloque';
  if (tipo !== 'efecto') nuevo.dataset.vol = '35';
  carril.appendChild(nuevo); colocarBloque(nuevo, geometriaDe(linea)); marcarZonas(carril); mostrarEstadoGenerando([nuevo]); pintarEnCursor(vista, linea);
}
function alternarZoom(boton) {
  const linea = buscar('.rm-linea-tiempo', raizDe(boton));
  if (!linea) return;
  if (!linea.dataset.px0) Object.assign(linea.dataset, { px0: linea.dataset.px, nivel: '0' });
  const nivel = Number(linea.dataset.nivel) + Number(boton.dataset.delta);
  if (nivel < -1 || nivel > 1) return aviso(nivel > 1 ? 'Ya está en el zoom máximo' : 'Ya está en el zoom mínimo');
  linea.dataset.nivel = String(nivel); linea.dataset.px = String(num(linea, 'px0') * 2 ** nivel); reubicar(linea);
}
function agregarPista(boton) {
  const linea = boton.closest('.rm-linea-tiempo'), efecto = /efectos/.test(boton.textContent), n = cabezasDe(linea, efecto).length;
  if (n >= 4) return aviso(`Puedes tener hasta 4 pistas de ${efecto ? 'efectos' : 'música'}`);
  guardarPaso(raizDe(boton));
  const nueva = pistaVacia(linea, efecto, n + 1);
  boton.before(nueva); animarElemento(nueva, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'translateY(0)' }], 300);
  if (n + 1 >= 4) boton.hidden = true;
  marcarZonas(nueva);
}
function quitarPista(boton) {
  const pista = boton.closest('.rm-pista'), linea = pista.closest('.rm-linea-tiempo'), efecto = Boolean(buscar('.rm-pista__cabeza [aria-label^="Agregar efecto"]', pista));
  if (buscar('.rm-bloque', pista)) return aviso('Solo se quitan pistas vacías');
  guardarPaso(raizDe(boton));
  plegarElemento(pista).then(() => {
    cabezasDe(linea, efecto).forEach((cabeza, i) => cabeza.setAttribute('aria-label', etiquetaPista(efecto, i + 1)));
    todos('button.rm-pista--agregar', linea).forEach((agregar) => { if (/efectos/.test(agregar.textContent) === efecto) agregar.hidden = false; });
  });
}
function elegirBloque(boton) {
  const vista = raizDe(boton), previo = seleccionado(vista);
  if (previo === boton) return;
  if (previo) marcarBloque(previo, false);
  marcarBloque(boton, true); barraSeleccion(vista, boton);
}
function cambiarVolumen(boton) {
  const vista = raizDe(boton);
  if (!seleccionado(vista)) return;
  const siguiente = pasosVolumen.find((paso) => paso > volumenDe(seleccionado(vista))), nuevo = siguiente === undefined ? 0 : siguiente;
  guardarPaso(vista); seleccionado(vista).dataset.vol = String(nuevo);
  const botonVolumen = buscar('[data-accion="volumen"]', vista);
  if (botonVolumen) botonVolumen.setAttribute('aria-label', `Volumen: ${nuevo} %`);
  aviso(`Volumen: ${nuevo} %`);
}
function conBloque(boton, accion) {
  const vista = raizDe(boton), linea = buscar('.rm-linea-tiempo', vista);
  if (seleccionado(vista) && linea) accion(vista, linea, () => seleccionado(vista));
}
function duplicarBloque(boton) {
  conBloque(boton, (vista, linea, actual) => {
    if (esGrabacion(actual())) return aviso('La grabación no se puede duplicar');
    guardarPaso(vista);
    const elegido = actual(), t1 = num(elegido, 't1'), delta = t1 - num(elegido, 't0'), copia = elegido.cloneNode(true);
    if (!esMusica(elegido)) correrDesde(linea, t1, delta, elegido);
    Object.assign(copia.dataset, { t0: String(t1), t1: String(t1 + delta) }); elegido.after(copia);
    linea.dataset.total = String(num(linea, 'total') + (esMusica(elegido) ? 0 : delta)); marcarBloque(elegido, false); etiquetarBloque(copia); renumerarBloques(linea);
    marcarBloque(copia, true); reubicar(linea); mostrarEstadoGenerando([copia]); barraSeleccion(vista, copia); pintarTiempoTotal(vista, linea);
    aviso(esVoz(elegido) ? 'Línea duplicada. También está en el guion' : 'Bloque duplicado');
  });
}
function eliminarBloque(boton) {
  conBloque(boton, (vista, linea, actual) => {
    guardarPaso(vista);
    const elegido = actual(), t0 = num(elegido, 't0'), t1 = num(elegido, 't1'), voz = esVoz(elegido);
    if (!esMusica(elegido)) { correrDesde(linea, t1, -(t1 - t0), null); linea.dataset.total = String(Math.max(1, num(linea, 'total') - (t1 - t0))); }
    elegido.remove(); renumerarBloques(linea); reubicar(linea); barraSinSeleccion(vista); pintarTiempoTotal(vista, linea); aviso(voz ? 'Línea eliminada del guion' : 'Bloque eliminado');
  });
}
function dividirBloque(boton) {
  conBloque(boton, (vista, linea, actual) => {
    const { cursor } = geometriaDe(linea);
    if (cursor <= num(actual(), 't0') + 0.3 || cursor >= num(actual(), 't1') - 0.3) return aviso('Mueve el cursor dentro del bloque para dividirlo');
    guardarPaso(vista);
    const elegido = actual(), resto = elegido.cloneNode(true);
    elegido.dataset.t1 = String(cursor); resto.dataset.t0 = String(cursor); elegido.after(resto);
    [elegido, resto].forEach(etiquetarBloque);
    marcarBloque(elegido, false); marcarBloque(resto, true); reubicar(linea); barraSeleccion(vista, resto);
    return aviso(`Bloque dividido en ${tiempo(cursor)}`);
  });
}
function registrarGestosLinea(telefono) {
  const soltar = () => { if (arrastre && arrastre.movido) estadoApp.sinClic = Date.now(); arrastre = null; };
  const enLinea = (ev) => ev.target.closest && ev.target.closest('.rm-linea-tiempo');
  telefono.addEventListener('pointerdown', (ev) => {
    const linea = enLinea(ev);
    if (!linea || linea.closest('[inert]') || ev.target.closest('.rm-pista__cabeza, .rm-pista--agregar, .rm-pista--vacia')) return;
    arrastre = { linea, vista: raizDe(linea), x: ev.clientX, c0: num(linea, 'cursor'), escala: (linea.getBoundingClientRect().width / linea.offsetWidth) || 1, movido: false };
  });
  telefono.addEventListener('pointermove', (ev) => {
    const dx = arrastre && (ev.clientX - arrastre.x) / arrastre.escala;
    if (!arrastre || (!arrastre.movido && Math.abs(dx) < 6)) return;
    arrastre.movido = true; moverCursor(arrastre.vista, arrastre.linea, arrastre.c0 - dx / num(arrastre.linea, 'px'));
  });
  telefono.addEventListener('pointerup', soltar); telefono.addEventListener('pointercancel', soltar);
  telefono.addEventListener('wheel', (ev) => {
    const linea = enLinea(ev);
    if (!linea || Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
    ev.preventDefault(); moverCursor(raizDe(linea), linea, num(linea, 'cursor') + ev.deltaX / num(linea, 'px'));
  }, { passive: false });
  telefono.addEventListener('scroll', (ev) => { // fix: el foco no debe mover las pistas en horizontal
    const carril = ev.target;
    if (carril.classList && carril.classList.contains('rm-pista__carril') && carril.scrollLeft) carril.scrollLeft = 0;
  }, true);
}

export function inicializarEditorMultipista() {
  ['estudio-agregar-efecto', 'estudio-agregar-efecto-total'].forEach((n) => registrarPreparadorModal(n, (capa, origen) => prepararSonido(capa, origen, 'Efecto')));
  ['estudio-agregar-musica', 'estudio-agregar-musica-total'].forEach((n) => registrarPreparadorModal(n, (capa, origen) => prepararSonido(capa, origen, 'Música')));
  alCambiarReproduccion(() => editorSonando(estadoApp.sonando === 'editor' || estadoApp.sonando === 'mejora')); registrarGestosLinea(nodosBase.telefono);
  registrarAcciones({
    'crear-sonido': (boton) => crearSonido(raizDe(boton), boton.dataset.n),
    deshacer: (boton) => { if (!recorrerHistorial(boton, estadoApp.deshacer, estadoApp.rehacer, 'Deshecho')) aviso('No hay cambios para deshacer'); },
    rehacer: (boton) => recorrerHistorial(boton, estadoApp.rehacer, estadoApp.deshacer, 'Rehecho'),
    zoom: alternarZoom,
    'agregar-pista': agregarPista,
    'quitar-pista': quitarPista,
    bloque: elegirBloque,
    'quitar-seleccion': (boton) => { const vista = raizDe(boton); if (seleccionado(vista)) marcarBloque(seleccionado(vista), false); barraSinSeleccion(vista); },
    volumen: cambiarVolumen,
    'duplicar-bloque': duplicarBloque,
    'eliminar-bloque': eliminarBloque,
    'dividir-bloque': dividirBloque
  });
}
