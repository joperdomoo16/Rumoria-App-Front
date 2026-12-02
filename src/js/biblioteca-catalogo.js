import {
  buscarElemento, buscarTodos, crearIconoSvg, crearNodoHtml, extraerSvgPlantilla, mostrarAviso,
  obtenerRaizVista, obtenerUltimoNodoTexto, ponerIcono
} from '../utils/dom-animaciones.js';
import { elegirOpcion, plegarElemento } from '../utils/controles-interfaz.js';
import { escaparHtml } from '../utils/formato-fechas.js';
import {
  datosApp, estadoApp, nodosBase, obtenerControladorModales, registrarAcciones, registrarHidratadorVista
} from './estado-global.js';
import { vistaSuperior } from './navegacion-vistas.js';
import { registrarPreparadorModal } from './gestor-modales.js';
import {
  avatarSerie, notificarCambio, pintarAhora, pintarPista, registrarPintorAhora, tituloSerie, traduccionDe
} from './reproductor-audio.js';

const seguidosIniciales = { 'Lucía Vega': true, 'Valeria Ríos': true, 'Ana Ríos': true, 'Diego Torres': true };
const ordenBase = { Recientes: ['eco', 'expediente', 'modo'], Agregadas: ['modo', 'expediente', 'eco'] };
let iconoMenu = '';

export function guardadaSerie(clave) {
  if (clave in estadoApp.guardada) return estadoApp.guardada[clave];
  return Boolean(datosApp.series[clave] && datosApp.series[clave].guardada);
}

export const sigueA = (nombre) => (nombre in estadoApp.seguir ? estadoApp.seguir[nombre] : Boolean(seguidosIniciales[nombre]));

export function textoOriginal(elemento) {
  if (elemento.dataset.orig === undefined) elemento.dataset.orig = elemento.textContent;
  return elemento.dataset.orig;
}

function pintarGuardar(boton, activo) {
  boton.setAttribute('aria-pressed', String(activo));
  boton.setAttribute('aria-label', activo ? 'Guardada en tu Biblioteca' : 'Guardar en tu Biblioteca');
  ponerIcono(boton, activo ? 'bookmark-check' : 'bookmark');
}

function pintarSeguir(boton, activo) {
  if (boton.dataset.etiqOn === undefined) {
    const inicial = obtenerUltimoNodoTexto(boton);
    const empezabaActivo = boton.getAttribute('aria-pressed') === 'true';
    boton.dataset.textoOff = empezabaActivo ? 'Seguir' : (inicial ? inicial.nodeValue : 'Seguir');
    boton.dataset.etiqOn = boton.getAttribute('aria-label') || '';
  }
  const nombre = boton.dataset.nombre;
  const texto = obtenerUltimoNodoTexto(boton);
  boton.setAttribute('aria-pressed', String(activo));
  if (texto) texto.nodeValue = activo ? 'Siguiendo' : boton.dataset.textoOff;
  if (boton.hasAttribute('aria-label')) boton.setAttribute('aria-label', activo ? `Siguiendo a ${nombre}. Dejar de seguir` : `Seguir a ${nombre}`);
  if (buscarElemento('svg.rm-icono', boton)) ponerIcono(boton, activo ? 'check' : 'user-plus');
}

function ultimaOida(clave) {
  const serie = datosApp.series[clave];
  const oidas = serie ? serie.caps.filter((id) => id === estadoApp.actual || id in estadoApp.posiciones) : [];
  if (!oidas.length) return null;
  return oidas.includes(estadoApp.actual) ? estadoApp.actual : oidas[oidas.length - 1];
}

const posicionDe = (id) => (id === estadoApp.actual ? estadoApp.pos : estadoApp.posiciones[id]);

function lineaAvance(pista, posicion) {
  const minutos = Math.max(1, Math.round((pista.seg - posicion) / 60));
  return `<span class="rm-marcador pie-fuerte">${pista.marcador}</span><span class="rm-item__resta tiempo">Quedan ${minutos} min</span>`;
}

function filaBiblioteca(clave) {
  const serie = datosApp.series[clave];
  const oida = ultimaOida(clave);
  const pista = datosApp.pistas[oida || serie.caps[0]];
  const sinEmpezar = `<span class="rm-marcador pie-fuerte">${pista.marcador}</span><span class="pie">Sin empezar</span>`;
  const linea = oida && posicionDe(oida) > 0 ? lineaAvance(pista, posicionDe(oida)) : sinEmpezar;
  const titulo = escaparHtml(serie.titulo);
  return crearNodoHtml(
    `<li class="rm-item" data-serie="${clave}"><img alt="" class="rm-item__portada rm-item__portada--64" src="${serie.portada}">` +
    `<span class="rm-item__texto"><a class="rm-item__enlace rm-item__titulo titulo-serie" data-ir="${serie.ficha}" href="#">${titulo}</a>` +
    `<span class="rm-item__meta metadato">${serie.cat} · ${serie.meta}</span><span class="rm-item__linea">${linea}</span></span>` +
    `<button aria-label="Más opciones de «${titulo}»" class="rm-boton-menu" data-capa="biblioteca-opciones" data-serie="${clave}" type="button">${iconoMenu}</button></li>`
  );
}

function pintarAvanceFila(fila) {
  const id = ultimaOida(fila.dataset.serie);
  const posicion = id && posicionDe(id);
  if (!(posicion > 0)) return;
  const pista = datosApp.pistas[id];
  const porcentaje = Math.round((posicion / pista.seg) * 100);
  const linea = buscarElemento('.rm-item__linea', fila);
  if (linea) linea.innerHTML = lineaAvance(pista, posicion);
  let barra = buscarElemento(':scope > .rm-progreso', fila);
  if (!barra) {
    barra = crearNodoHtml('<span aria-valuemax="100" aria-valuemin="0" class="rm-progreso" role="progressbar"><span class="rm-progreso__valor"></span></span>');
    fila.appendChild(barra);
  }
  barra.setAttribute('aria-label', `Progreso de ${pista.marcador}`);
  barra.setAttribute('aria-valuenow', String(porcentaje));
  buscarElemento('.rm-progreso__valor', barra).style.width = `${porcentaje}%`;
}

function listaBiblioteca(vista) {
  const seccion = buscarElemento('section[id^="biblioteca-series"]', vista);
  return seccion && buscarElemento('ul.rm-lista', seccion);
}

function pintarVacioBiblioteca(lista) {
  const vacio = lista.nextElementSibling?.matches('.rm-vacio') ? lista.nextElementSibling : null;
  const hayFilas = Boolean(buscarElemento('li.rm-item', lista));
  if (hayFilas && vacio) vacio.remove();
  if (hayFilas || vacio) return;
  lista.after(crearNodoHtml(
    `<div class="rm-vacio"><span class="rm-sello" aria-hidden="true">${crearIconoSvg('bookmark')}</span>` +
    '<p class="cuerpo-fuerte">Tu biblioteca está vacía</p><p class="rm-vacio__texto metadato">Guarda una serie desde su ficha para encontrarla aquí.</p></div>'
  ));
}

function ordenarBiblioteca(vista, modo) {
  const lista = listaBiblioteca(vista);
  if (!lista) return;
  const nuevas = estadoApp.agregadas.slice().reverse();
  const rango = (clave) => (nuevas.includes(clave) ? nuevas.indexOf(clave) : 100 + (ordenBase[modo] || []).indexOf(clave));
  const comparar = (a, b) => {
    const serieA = datosApp.series[a.dataset.serie];
    const serieB = datosApp.series[b.dataset.serie];
    if (modo === 'Título') return serieA.titulo.localeCompare(serieB.titulo, 'es');
    if (modo === 'Creador') return serieA.creador.localeCompare(serieB.creador, 'es') || serieA.titulo.localeCompare(serieB.titulo, 'es');
    return rango(a.dataset.serie) - rango(b.dataset.serie);
  };
  buscarTodos('li.rm-item[data-serie]', lista).sort(comparar).forEach((fila) => lista.appendChild(fila));
  const botonOrden = buscarElemento('button.rm-orden', vista);
  const texto = botonOrden && obtenerUltimoNodoTexto(botonOrden);
  if (texto) texto.nodeValue = modo;
  if (botonOrden) botonOrden.setAttribute('aria-label', `${modo}, cambiar orden`);
}

function prepararBiblioteca(vista) {
  const lista = listaBiblioteca(vista);
  if (!lista) return;
  estadoApp.agregadas.forEach((clave) => {
    const yaEsta = buscarElemento(`li.rm-item[data-serie="${clave}"]`, lista);
    if (estadoApp.guardada[clave] && !yaEsta) lista.insertBefore(filaBiblioteca(clave), lista.firstElementChild);
  });
  buscarTodos('li.rm-item[data-serie]', lista).forEach((fila) => {
    if (estadoApp.guardada[fila.dataset.serie] === false) fila.remove();
    else pintarAvanceFila(fila);
  });
  if (estadoApp.ordenBiblio) ordenarBiblioteca(vista, estadoApp.ordenBiblio);
  pintarVacioBiblioteca(lista);
}

function llenarOpcionesSerie(capa, clave) {
  const serie = datosApp.series[clave];
  const [titulo, meta] = ['.cuerpo-fuerte', '.pie'].map((selector) => buscarElemento(`.rm-hoja__cabecera-texto ${selector}`, capa));
  const portada = buscarElemento('.rm-hoja__cabecera img', capa);
  if (portada) portada.setAttribute('src', serie.portada);
  if (titulo) titulo.textContent = serie.titulo;
  if (meta) meta.textContent = `${serie.creador} · ${serie.meta}`;
  buscarTodos('.rm-menu__opcion', capa).forEach((opcion) => {
    const nombre = buscarElemento('.rm-menu__texto .cuerpo-fuerte', opcion);
    const texto = nombre && nombre.textContent;
    if (texto === 'Ir a la serie') opcion.dataset.n = serie.ficha;
    if (opcion.dataset.accion === 'quitar-biblioteca') opcion.dataset.serie = clave;
    if (texto !== 'Ver perfil del creador') return;
    opcion.dataset.n = serie.perfil;
    const avatar = buscarElemento('.rm-avatar', opcion);
    const pie = buscarElemento('.rm-menu__texto .pie', opcion);
    if (avatar) avatar.replaceWith(crearNodoHtml(avatarSerie(serie, 'm')));
    if (pie) pie.textContent = serie.creador;
  });
}

function serieDeVista(vista) {
  const ruta = (vista && vista.dataset && vista.dataset.ruta) || '';
  return Object.keys(datosApp.series).find((clave) => {
    const ficha = datosApp.series[clave].ficha;
    return ficha && (ruta === ficha || ruta.indexOf(`${ficha}-`) === 0);
  }) || null;
}

function traducirCapitulo(item, traduccion) {
  const boton = buscarElemento('[data-pista]', item);
  const titulo = buscarElemento('.rm-capitulo__titulo', item);
  if (!boton || !titulo) return;
  const original = textoOriginal(titulo);
  const nuevo = traduccion && traduccion.caps[boton.dataset.pista];
  titulo.textContent = nuevo || original;
  if (boton.dataset.origEtiq === undefined) {
    boton.dataset.origEtiq = boton.dataset.etiq !== undefined ? boton.dataset.etiq : (boton.getAttribute('aria-label') || '');
  }
  const etiqueta = nuevo ? boton.dataset.origEtiq.replace(/«[^»]*»/, `«${nuevo}»`) : boton.dataset.origEtiq;
  boton.dataset.etiq = etiqueta;
  boton.setAttribute('aria-label', etiqueta);
  pintarPista(boton);
  const estado = buscarElemento('.rm-capitulo__estado', item);
  const nota = estado && buscarElemento('.rm-capitulo__solo', estado);
  if (traduccion && !nuevo && estado && !nota) estado.appendChild(crearNodoHtml('<span class="rm-capitulo__solo">&nbsp;· Solo en español</span>'));
  else if (nota && !(traduccion && !nuevo)) nota.remove();
}

function traducirFicha(vista) {
  const clave = serieDeVista(vista);
  if (!clave || !datosApp.traducciones[clave]) return;
  const traduccion = traduccionDe(clave);
  const idioma = estadoApp.idiomas[clave] || 'Español';
  buscarTodos('.rm-detalle__titulo', vista).forEach((el) => { el.textContent = traduccion ? traduccion.titulo : textoOriginal(el); });
  buscarTodos('.rm-detalle__sinopsis', vista).forEach((el) => { el.textContent = traduccion ? traduccion.sinopsis : textoOriginal(el); });
  buscarTodos('.rm-detalle__portada', vista).forEach((el) => el.setAttribute('alt', `Portada de ${tituloSerie(clave)}`));
  buscarTodos('.rm-selector-idioma', vista).forEach((boton) => {
    const texto = obtenerUltimoNodoTexto(boton);
    if (texto) texto.nodeValue = idioma;
    boton.setAttribute('aria-label', `Idioma: ${idioma}. Ver idiomas disponibles`);
  });
  buscarTodos('.rm-capitulo', vista).forEach((item) => traducirCapitulo(item, traduccion));
}

function serieDeHoja(capa) {
  const nombre = (capa && capa.dataset && capa.dataset.capaNombre) || '';
  if (nombre === 'hoja-idiomas') return 'eco';
  const clave = nombre.replace(/^hoja-idiomas-/, '');
  return datosApp.series[clave] ? clave : serieDeVista(vistaSuperior());
}

function prepararHojaIdiomas(capa) {
  const clave = serieDeHoja(capa);
  const idioma = (clave && estadoApp.idiomas[clave]) || 'Español';
  buscarTodos('[role="radio"]', capa).forEach((opcion) => {
    const nombre = buscarElemento('.cuerpo-fuerte', opcion);
    if (nombre && nombre.textContent.trim() === idioma) elegirOpcion(opcion);
  });
}

function confirmarIdioma(boton) {
  const capa = obtenerRaizVista(boton);
  const marcado = buscarElemento('[role="radio"][aria-checked="true"] .cuerpo-fuerte', capa);
  const idioma = marcado ? marcado.textContent.trim() : 'Español';
  const clave = serieDeHoja(capa);
  obtenerControladorModales().cerrarModal();
  if (!clave || idioma === (estadoApp.idiomas[clave] || 'Español')) return;
  if (idioma === 'Español') delete estadoApp.idiomas[clave];
  else estadoApp.idiomas[clave] = idioma;
  estadoApp.pila.forEach((vista) => { if (serieDeVista(vista) === clave) traducirFicha(vista); });
  if (datosApp.pistas[estadoApp.actual].serie === clave) {
    buscarTodos('[data-ahora="lista"]', nodosBase.telefono).forEach((lista) => { lista.innerHTML = ''; });
    pintarAhora(nodosBase.telefono);
    pintarAhora(nodosBase.dock);
  }
  mostrarAviso(`Idioma: ${idioma}`);
  notificarCambio();
}

function alternarGuardada(boton) {
  const clave = boton.dataset.serie;
  const activo = boton.getAttribute('aria-pressed') !== 'true';
  estadoApp.guardada[clave] = activo;
  estadoApp.agregadas = estadoApp.agregadas.filter((agregada) => agregada !== clave);
  if (activo && !(datosApp.series[clave] && datosApp.series[clave].guardada)) estadoApp.agregadas.push(clave);
  buscarTodos('[data-accion="guardar"]', nodosBase.telefono).forEach((otro) => {
    if (otro.dataset.serie === clave) pintarGuardar(otro, activo);
  });
  mostrarAviso(activo ? 'Añadida a tu biblioteca' : 'Quitada de tu biblioteca');
  notificarCambio();
}

function alternarSeguir(boton) {
  const nombre = boton.dataset.nombre;
  const activo = boton.getAttribute('aria-pressed') !== 'true';
  estadoApp.seguir[nombre] = activo;
  buscarTodos('[data-accion="seguir"]', nodosBase.telefono).forEach((otro) => {
    if (otro.dataset.nombre === nombre) pintarSeguir(otro, activo);
  });
  mostrarAviso(activo ? `Ahora sigues a ${nombre}` : `Dejaste de seguir a ${nombre}`);
  notificarCambio();
}

function descargarCapitulo(boton) {
  const numero = (/capítulo (\d+)/.exec(boton.getAttribute('aria-label')) || [])[1];
  if (boton.getAttribute('aria-pressed') === 'true') {
    boton.setAttribute('aria-pressed', 'false');
    boton.setAttribute('aria-label', `Descargar el capítulo ${numero}`);
    ponerIcono(boton, 'download');
    mostrarAviso('Descarga eliminada');
    return;
  }
  if (boton.classList.contains('pr-descargando')) return;
  boton.classList.add('pr-descargando');
  ponerIcono(boton, 'loader-circle');
  setTimeout(() => {
    boton.classList.remove('pr-descargando');
    boton.setAttribute('aria-pressed', 'true');
    boton.setAttribute('aria-label', `Descargado. Eliminar la descarga del capítulo ${numero}`);
    ponerIcono(boton, 'circle-check-big');
    mostrarAviso('Descargado para escuchar sin conexión');
  }, 1100);
}

function recalcularTotalDescargas(vista) {
  const total = buscarElemento('.rm-seccion__cabecera .rm-resumen-linea', vista);
  if (!total) return;
  const datos = buscarTodos('.rm-grupo-descarga__textos .pie', vista)
    .map((pie) => /(\d+) capítulos? · (\d+) MB/.exec(pie.textContent))
    .filter(Boolean);
  const capitulos = datos.reduce((suma, dato) => suma + Number(dato[1]), 0);
  const megas = datos.reduce((suma, dato) => suma + Number(dato[2]), 0);
  total.textContent = `${capitulos} ${capitulos === 1 ? 'capítulo' : 'capítulos'} · ${megas} MB`;
}

function eliminarDescarga(boton) {
  const item = boton.closest('li');
  const grupo = boton.closest('.rm-grupo-descarga');
  const vista = obtenerRaizVista(boton);
  plegarElemento(item)
    .then(() => {
      if (grupo && !buscarElemento('li', grupo)) return plegarElemento(grupo);
      const pie = grupo && buscarElemento('.rm-grupo-descarga__textos .pie', grupo);
      const quedan = grupo ? buscarTodos('li', grupo).length : 0;
      if (pie) {
        pie.textContent = pie.textContent.replace(/^(\d+) capítulos? · (\d+) MB/, (_, cantidad, megas) => {
          return `${quedan} ${quedan === 1 ? 'capítulo' : 'capítulos'} · ${Math.round((Number(megas) * quedan) / Number(cantidad))} MB`;
        });
      }
      return undefined;
    })
    .then(() => recalcularTotalDescargas(vista));
  mostrarAviso('Descarga eliminada');
}

function cambiarOrdenBiblioteca(boton) {
  const marcado = buscarElemento('[role="radio"][aria-checked="true"] .cuerpo-fuerte', obtenerRaizVista(boton));
  estadoApp.ordenBiblio = marcado ? marcado.textContent.trim() : 'Recientes';
  obtenerControladorModales().cerrarModal();
  const vista = vistaSuperior();
  if (vista) ordenarBiblioteca(vista, estadoApp.ordenBiblio);
}

function quitarDeBiblioteca(boton) {
  const clave = boton.dataset.serie;
  obtenerControladorModales().cerrarModal();
  estadoApp.guardada[clave] = false;
  estadoApp.agregadas = estadoApp.agregadas.filter((agregada) => agregada !== clave);
  buscarTodos('[data-accion="guardar"]', nodosBase.telefono).forEach((otro) => {
    if (otro.dataset.serie === clave) pintarGuardar(otro, false);
  });
  const vista = vistaSuperior();
  const lista = vista && listaBiblioteca(vista);
  const fila = lista && buscarElemento(`li.rm-item[data-serie="${clave}"]`, lista);
  if (fila) plegarElemento(fila).then(() => pintarVacioBiblioteca(lista));
  mostrarAviso('Quitada de tu biblioteca');
}

function avisarEstreno(boton) {
  const activo = boton.getAttribute('aria-pressed') !== 'true';
  boton.setAttribute('aria-pressed', String(activo));
  ponerIcono(boton, activo ? 'bell-ring' : 'bell');
  if (activo) mostrarAviso('Te avisaremos cuando se estrene');
}

function hidratarCatalogo(raiz) {
  buscarTodos('[data-accion="seguir"]', raiz).forEach((boton) => {
    if (boton.dataset.nombre in estadoApp.seguir) pintarSeguir(boton, estadoApp.seguir[boton.dataset.nombre]);
  });
  buscarTodos('[data-accion="guardar"]', raiz).forEach((boton) => {
    if (boton.dataset.serie in estadoApp.guardada) pintarGuardar(boton, estadoApp.guardada[boton.dataset.serie]);
  });
  traducirFicha(raiz);
  if (raiz.dataset && raiz.dataset.ruta === 'biblioteca') prepararBiblioteca(raiz);
}

export function inicializarBibliotecaCatalogo() {
  iconoMenu = extraerSvgPlantilla('.rm-boton-menu svg', 'pr-v-biblioteca');

  registrarHidratadorVista(hidratarCatalogo);
  registrarPintorAhora('guardar', (el, { pista }) => {
    el.dataset.serie = pista.serie;
    pintarGuardar(el, guardadaSerie(pista.serie));
  });

  registrarPreparadorModal(/^hoja-idiomas/, prepararHojaIdiomas);
  registrarPreparadorModal('biblioteca-orden', (capa) => {
    if (!estadoApp.ordenBiblio) return;
    buscarTodos('[role="radio"]', capa).forEach((opcion) => {
      if (buscarElemento('.cuerpo-fuerte', opcion).textContent.trim() === estadoApp.ordenBiblio) elegirOpcion(opcion);
    });
  });
  registrarPreparadorModal('biblioteca-opciones', (capa, origen) => {
    const fila = origen && origen.closest('li[data-serie]');
    const clave = origen && (origen.dataset.serie || (fila && fila.dataset.serie));
    if (clave && clave !== 'eco' && datosApp.series[clave]) llenarOpcionesSerie(capa, clave);
  });

  registrarAcciones({
    guardar: alternarGuardada,
    seguir: alternarSeguir,
    avisarme: avisarEstreno,
    descargar: descargarCapitulo,
    'eliminar-descarga': eliminarDescarga,
    'idioma-listo': confirmarIdioma,
    'orden-biblioteca': cambiarOrdenBiblioteca,
    'quitar-biblioteca': quitarDeBiblioteca
  });
}
