import {
  buscarElemento,
  buscarTodos,
  crearIconoSvg,
  limitarValor,
  movimientoReducido
} from '../utils/dom-animaciones.js';
import { marcarZonasInteractivas } from '../utils/controles-interfaz.js';
import { escaparHtml } from '../utils/formato-fechas.js';
import {
  datosApp,
  estadoApp,
  nodosBase,
  registrarAcciones,
  registrarHidratadorVista
} from './estado-global.js';
import { pausarDestacados, reemplazarVista, vistaSuperior } from './navegacion-vistas.js';
import {
  alCambiarReproduccion,
  fraccion,
  pintarPista,
  pintarProgreso,
  restaMinutos,
  tituloPista,
  tituloSerie
} from './reproductor-audio.js';
import { guardadaSerie, sigueA, textoOriginal } from './biblioteca-catalogo.js';

const afinidadesCategoria = {
  'Ciencia Ficción': { Fantasía: 0.8, Suspenso: 0.5, 'Cultura Geek': 0.5, Educación: 0.3, Terror: 0.3 },
  Terror: { Suspenso: 0.9, Crimen: 0.6, Fantasía: 0.3 },
  Crimen: { Suspenso: 0.9, 'Noticias y Actualidad': 0.4, 'Historia y Filosofía': 0.3 },
  Fantasía: { 'Cultura Geek': 0.4, Infantil: 0.4 },
  'Cultura Geek': { Comedia: 0.5, 'Arte y Entretenimiento': 0.4 },
  Comedia: { 'Arte y Entretenimiento': 0.5, Romance: 0.3 },
  Romance: { 'Arte y Entretenimiento': 0.4 },
  'Historia y Filosofía': { Educación: 0.8, 'Noticias y Actualidad': 0.4 },
  Educación: { 'Negocios y Finanzas': 0.4, 'Salud, Fitness y Bienestar': 0.3 },
  'Negocios y Finanzas': { 'Noticias y Actualidad': 0.5 }
};
const motivosSenal = { escuchaste: 'Porque escuchaste ', guardaste: 'Porque guardaste ', calificaste: 'Porque calificaste ' };

let arrastreCarrusel = null;

function prepararDestacados(vista) {
  const carrusel = buscarElemento('.rm-destacados', vista);
  if (!carrusel || carrusel.dataset.listo) return;
  carrusel.dataset.listo = '1';
  const pista = buscarElemento('.rm-destacados__pista', carrusel);
  const segmentos = buscarTodos('.rm-destacados__segmento', carrusel);
  const fichas = buscarTodos('.rm-ficha', pista);
  let automatico = !movimientoReducido.matches;
  let actual = 0;
  let esperaScroll = null;

  const paso = () => (fichas.length > 1 ? fichas[1].offsetLeft - fichas[0].offsetLeft : pista.clientWidth);

  function marcarSegmento(indice) {
    actual = indice;
    segmentos.forEach((segmento, k) => {
      if (k === indice) segmento.setAttribute('aria-current', 'true');
      else segmento.removeAttribute('aria-current');
    });
    if (!automatico) return;
    const lleno = segmentos[indice] && buscarElemento('.rm-destacados__lleno', segmentos[indice]);
    if (!lleno) return;
    lleno.style.animation = 'none';
    void lleno.offsetWidth; // reinicia la barra desde cero
    lleno.style.animation = '';
  }

  function irAFicha(indice) {
    pista.scrollTo({ left: indice * paso(), behavior: movimientoReducido.matches ? 'auto' : 'smooth' });
    marcarSegmento(indice);
  }

  function detenerAutomatico() {
    if (!automatico) return;
    automatico = false;
    carrusel.classList.remove('rm-destacados--avanza');
    pista.setAttribute('aria-live', 'polite');
  }

  pista.addEventListener('scroll', () => {
    clearTimeout(esperaScroll);
    esperaScroll = setTimeout(() => {
      const indice = limitarValor(Math.round(pista.scrollLeft / paso()), 0, segmentos.length - 1);
      if (indice !== actual) marcarSegmento(indice);
    }, 90);
  }, { passive: true });
  carrusel.addEventListener('animationend', (evento) => {
    if (automatico && evento.animationName === 'pr-llenar') irAFicha((actual + 1) % segmentos.length);
  });
  ['pointerdown', 'keydown', 'focusin'].forEach((nombre) => carrusel.addEventListener(nombre, detenerAutomatico));
  carrusel.addEventListener('wheel', (evento) => {
    if (Math.abs(evento.deltaX) > Math.abs(evento.deltaY)) detenerAutomatico();
  }, { passive: true });
  carrusel.irAFicha = (indice) => {
    detenerAutomatico();
    irAFicha(indice);
  };
  carrusel.medirPaso = paso;
  if (automatico) {
    carrusel.classList.add('rm-destacados--avanza');
    pista.setAttribute('aria-live', 'off');
  }
  marcarSegmento(0);
  pausarDestacados();
}

function pasoDeFila(fila) {
  return fila.children.length > 1 ? fila.children[1].offsetLeft - fila.children[0].offsetLeft : fila.clientWidth;
}

function iniciarArrastreCarrusel(evento) {
  const fila = evento.pointerType === 'mouse' && evento.button === 0 && evento.target.closest
    && evento.target.closest('.rm-destacados__pista, .rm-continuar-lista');
  if (!fila || fila.closest('[inert]')) return;
  const caja = fila.getBoundingClientRect();
  arrastreCarrusel = {
    fila,
    carrusel: fila.closest('.rm-destacados'),
    x: evento.clientX,
    inicio: fila.scrollLeft,
    escala: caja.width / fila.offsetWidth || 1,
    movido: false
  };
}

function moverArrastreCarrusel(evento) {
  const arrastre = arrastreCarrusel;
  if (!arrastre) return;
  const delta = (evento.clientX - arrastre.x) / arrastre.escala;
  if (!arrastre.movido && Math.abs(delta) < 6) return;
  if (!arrastre.movido) {
    arrastre.movido = true;
    arrastre.fila.style.scrollSnapType = 'none';
  }
  arrastre.fila.scrollLeft = arrastre.inicio - delta;
}

function soltarArrastreCarrusel() {
  const arrastre = arrastreCarrusel;
  arrastreCarrusel = null;
  if (!arrastre || !arrastre.movido) return;
  estadoApp.sinClic = Date.now();
  const { fila, carrusel } = arrastre;
  const paso = carrusel && carrusel.medirPaso ? carrusel.medirPaso() : pasoDeFila(fila);
  const base = Math.round(arrastre.inicio / paso);
  const delta = fila.scrollLeft - arrastre.inicio;
  const destino = limitarValor(Math.abs(delta) > 40 ? base + (delta > 0 ? 1 : -1) : base, 0, fila.children.length - 1);
  const liberar = () => { fila.style.scrollSnapType = ''; };
  fila.addEventListener('scrollend', liberar, { once: true });
  setTimeout(liberar, 900);
  fila.scrollTo({ left: destino * paso, behavior: movimientoReducido.matches ? 'auto' : 'smooth' });
}

function enlazarArrastreCarrusel() {
  const { telefono } = nodosBase;
  telefono.addEventListener('pointerdown', iniciarArrastreCarrusel);
  telefono.addEventListener('pointermove', moverArrastreCarrusel);
  telefono.addEventListener('pointerup', soltarArrastreCarrusel);
  telefono.addEventListener('pointercancel', soltarArrastreCarrusel);
  telefono.addEventListener('dragstart', (evento) => {
    if (evento.target.closest && evento.target.closest('.rm-destacados__pista, .rm-continuar-lista')) evento.preventDefault();
  });
}

function enCurso() {
  const vistas = {};
  const lista = [];
  estadoApp.recientes.forEach((id) => {
    const pista = datosApp.pistas[id];
    if (!pista || vistas[pista.serie] || lista.length >= 4) return;
    const avance = fraccion(id);
    const suena = id === estadoApp.actual && estadoApp.sonando === id;
    if (!(suena || (avance > 0 && avance < 1))) return;
    if (estadoApp.menor && pista.explicita) return;
    vistas[pista.serie] = true;
    lista.push(id);
  });
  if (estadoApp.sonando && estadoApp.sonando === estadoApp.actual) {
    const posicion = lista.indexOf(estadoApp.actual);
    if (posicion > 0) {
      lista.splice(posicion, 1);
      lista.unshift(estadoApp.actual);
    }
  }
  return lista;
}

function tarjetaContinuar(id) {
  const pista = datosApp.pistas[id];
  const serie = datosApp.series[pista.serie];
  const tituloP = tituloPista(id);
  const tituloS = tituloSerie(pista.serie);
  const resta = restaMinutos(id);
  const porcentaje = Math.round(fraccion(id) * 100);
  const temporada = /^T(\d+) · Cap\. (\d+)$/.exec(pista.marcador);
  const capitulo = /Cap\. (\d+)/.exec(pista.marcador);
  const donde = temporada ? `temporada ${temporada[1]}, capítulo ${temporada[2]}` : `capítulo ${capitulo ? capitulo[1] : ''}`;
  let titulo = `<span class="rm-continuar__capitulo cuerpo-fuerte">${escaparHtml(tituloP)}</span>`;
  if (pista.explicita) {
    titulo = `<span class="rm-titulo-linea">${titulo}<span aria-label="Explícito" class="rm-explicito pie-fuerte" role="img">E</span></span>`;
  }
  const etiqueta = escaparHtml(`Continuar «${tituloP}», ${tituloS}, ${donde}. Quedan ${resta} minutos.`);
  return `<li><a aria-label="${etiqueta}" class="rm-continuar" data-accion="pista" data-generada=""${pista.explicita ? ' data-explicita=""' : ''} data-pista="${id}" href="#">` +
    `<span class="rm-continuar__portada"><img alt="" src="${serie.portada}"><span class="rm-continuar__icono">${crearIconoSvg('play')}</span></span>` +
    `<span class="rm-continuar__texto">${titulo}` +
    `<span class="rm-continuar__meta"><span class="rm-marcador pie-fuerte">${pista.marcador}</span><span class="rm-continuar__serie pie">${escaparHtml(tituloS)}</span>` +
    `<span class="rm-continuar__resta tiempo" data-resta="${id}">Quedan ${resta} min</span></span></span>` +
    `<span aria-label="Progreso del capítulo" aria-valuemax="100" aria-valuemin="0" aria-valuenow="${porcentaje}" class="rm-progreso" role="progressbar"><span class="rm-progreso__valor" data-progreso="${id}" style="width:${porcentaje}%"></span></span></a></li>`;
}

function pintarContinuar(vista) {
  const seccion = buscarElemento('[data-seccion-continuar]', vista);
  const lista = seccion && buscarElemento('[data-continuar]', seccion);
  if (!lista) return;
  const ids = enCurso();
  const firma = `${ids.join(',')}|${JSON.stringify(estadoApp.idiomas)}`;
  seccion.hidden = !ids.length;
  if (lista.dataset.firma === firma) return;
  lista.dataset.firma = firma;
  lista.innerHTML = ids.map(tarjetaContinuar).join('');
  lista.classList.toggle('rm-continuar-lista--una', ids.length < 2);
  lista.scrollLeft = 0;
  const cuenta = buscarElemento('[data-continuar-cuenta]', seccion);
  if (cuenta) cuenta.textContent = `${ids.length} ${ids.length === 1 ? 'episodio' : 'episodios'}`;
  buscarTodos('[data-pista]', lista).forEach(pintarPista);
  pintarProgreso(lista);
  marcarZonasInteractivas(lista);
}

function traducirContinuar(vista) {
  buscarTodos('.rm-continuar[data-pista]:not([data-generada])', vista).forEach((enlace) => {
    const id = enlace.dataset.pista;
    const pista = datosApp.pistas[id];
    if (!pista || !datosApp.traducciones[pista.serie]) return;
    const capitulo = buscarElemento('.rm-continuar__capitulo', enlace);
    const serie = buscarElemento('.rm-continuar__serie', enlace);
    if (capitulo) {
      textoOriginal(capitulo);
      capitulo.textContent = tituloPista(id);
    }
    if (serie) {
      textoOriginal(serie);
      serie.textContent = tituloSerie(pista.serie);
    }
    if (enlace.dataset.origEtiq === undefined) {
      enlace.dataset.origEtiq = enlace.dataset.etiq !== undefined ? enlace.dataset.etiq : (enlace.getAttribute('aria-label') || '');
    }
    const etiqueta = enlace.dataset.origEtiq
      .split(`«${pista.titulo}»`).join(`«${tituloPista(id)}»`)
      .split(datosApp.series[pista.serie].titulo).join(tituloSerie(pista.serie));
    enlace.dataset.etiq = etiqueta;
    enlace.setAttribute('aria-label', etiqueta);
    pintarPista(enlace);
  });
}

function afinidad(a, b) {
  if (a === b) return 1;
  return (afinidadesCategoria[a] && afinidadesCategoria[a][b]) || (afinidadesCategoria[b] && afinidadesCategoria[b][a]) || 0;
}

function serieEscuchada(clave) {
  return datosApp.series[clave].caps.some((id) => {
    return datosApp.pistas[id] && (fraccion(id) > 0 || (id === estadoApp.actual && estadoApp.sonando === id));
  });
}

function serieSoloExplicita(clave) {
  return datosApp.series[clave].caps.every((id) => !datosApp.pistas[id] || datosApp.pistas[id].explicita);
}

function senalesRecomendacion() {
  const porSerie = {};
  const sumar = (clave, peso, tipo) => {
    const serie = datosApp.series[clave];
    if (!serie || serie.perfil === 'perfil-propio') return;
    if (!porSerie[clave] || peso > porSerie[clave].peso) porSerie[clave] = { clave, peso, tipo };
  };
  Object.keys(datosApp.series).forEach((clave) => {
    if (serieEscuchada(clave)) sumar(clave, 3, 'escuchaste');
    if (guardadaSerie(clave)) sumar(clave, 2, 'guardaste');
  });
  Object.keys(estadoApp.misResenas).forEach((clave) => sumar(clave, 1 + (2 * estadoApp.misResenas[clave].n) / 5, 'calificaste'));
  return Object.values(porSerie);
}

function recomendar(cantidad) {
  const senales = senalesRecomendacion();
  const candidatas = [];
  Object.keys(datosApp.series).forEach((clave) => {
    const serie = datosApp.series[clave];
    if (serie.perfil === 'perfil-propio' || serieEscuchada(clave) || guardadaSerie(clave)) return;
    if (estadoApp.menor && serieSoloExplicita(clave)) return;
    let puntos = 0;
    let mejor = 0;
    let motivo = null;
    senales.forEach((senal) => {
      const aporte = afinidad(datosApp.series[senal.clave].cat, serie.cat) * senal.peso;
      puntos += aporte;
      if (aporte > mejor) {
        mejor = aporte;
        motivo = motivosSenal[senal.tipo] + tituloSerie(senal.clave);
      }
    });
    if (sigueA(serie.creador)) {
      puntos += 4;
      motivo = `Porque sigues a ${serie.creador}`;
    }
    const valor = parseFloat(String(serie.valor).replace(',', '.')) || 0;
    puntos += (valor - 4.5) * 2 + Math.log(Math.max(1, serie.resenas)) / Math.LN10 / 2;
    candidatas.push({ clave, puntos, motivo: motivo || 'Popular en Rumoria', valor });
  });
  candidatas.sort((a, b) => b.puntos - a.puntos || b.valor - a.valor);
  const porCategoria = {};
  return candidatas.filter((candidata) => {
    const categoria = datosApp.series[candidata.clave].cat;
    if ((porCategoria[categoria] || 0) >= 2) return false;
    porCategoria[categoria] = (porCategoria[categoria] || 0) + 1;
    return true;
  }).slice(0, cantidad);
}

function filaRecomendada({ clave, motivo }) {
  const serie = datosApp.series[clave];
  const titulo = tituloSerie(clave);
  return `<a aria-label="${escaparHtml(`${titulo}, de ${serie.creador}, ${serie.valor} estrellas. ${motivo}.`)}" class="rm-fila" data-ir="${serie.ficha}" href="#">` +
    `<img alt="" class="rm-fila__portada" src="${serie.portada}">` +
    `<span class="rm-fila__texto"><span class="rm-fila__motivo pie-fuerte">${escaparHtml(motivo)}</span>` +
    `<span class="titulo-serie">${escaparHtml(titulo)}</span>` +
    `<span class="rm-fila__meta metadato"><span class="rm-valoracion metadato-fuerte">${crearIconoSvg('star')}${serie.valor}</span> · ${escaparHtml(serie.creador)} · ${escaparHtml(serie.cat)}</span></span>` +
    '<svg aria-hidden="true" class="rm-icono rm-fila__flecha" focusable="false" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"></path></svg></a>';
}

function pintarRecomendados(vista) {
  const seccion = buscarElemento('[data-seccion-recomendados]', vista);
  const panel = seccion && buscarElemento('[data-recomendados]', seccion);
  if (!panel) return;
  const recomendadas = recomendar(4);
  const firma = `${recomendadas.map((r) => `${r.clave}:${r.motivo}`).join('|')}|${JSON.stringify(estadoApp.idiomas)}`;
  seccion.hidden = !recomendadas.length;
  if (panel.dataset.firma === firma) return;
  panel.dataset.firma = firma;
  panel.innerHTML = recomendadas.map(filaRecomendada).join('');
  marcarZonasInteractivas(panel);
}

function refrescarInicio() {
  estadoApp.pila.forEach((vista) => {
    traducirContinuar(vista);
    if (vista.dataset.ruta === 'inicio') {
      pintarContinuar(vista);
      pintarRecomendados(vista);
    }
  });
}

function hidratarInicio(raiz) {
  if (raiz.dataset && raiz.dataset.ruta === 'inicio') {
    prepararDestacados(raiz);
    pintarContinuar(raiz);
    pintarRecomendados(raiz);
  }
  traducirContinuar(raiz);
}

function abrirBusqueda() {
  reemplazarVista('busqueda').then(() => {
    const campo = buscarElemento('input.rm-campo__entrada', vistaSuperior());
    if (!campo) return;
    campo.focus({ preventScroll: true });
    campo.setSelectionRange(campo.value.length, campo.value.length);
  });
}

export function inicializarInicioRecomendaciones() {
  registrarHidratadorVista(hidratarInicio);
  alCambiarReproduccion(refrescarInicio);
  enlazarArrastreCarrusel();

  registrarAcciones({
    destacado: (boton) => {
      const carrusel = boton.closest('.rm-destacados');
      if (carrusel && carrusel.irAFicha) carrusel.irAFicha(Number(boton.dataset.n));
    },
    buscar: abrirBusqueda
  });
}
