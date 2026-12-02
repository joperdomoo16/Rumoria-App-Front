import {
  animarElemento, buscarElemento, buscarTodos, crearNodoHtml, extraerSvgPlantilla, limitarValor,
  movimientoReducido, mostrarAviso, obtenerUltimoNodoTexto, ponerIcono, soltarAnimaciones
} from '../utils/dom-animaciones.js';
import { marcarZonasInteractivas } from '../utils/controles-interfaz.js';
import {
  escaparHtml, formatearDuracion, formatearMinutosCortos, formatearMinutosSegundos
} from '../utils/formato-fechas.js';
import {
  datosApp, estadoApp, factorSimulacion, nodosBase, obtenerControladorModales, registrarAcciones,
  registrarHidratadorVista, temporizadoresAudio, velocidadesAudio
} from './estado-global.js';
import { pintarMini } from './navegacion-vistas.js';

let relojAvance = null;
let iconoSiguiente = '';
const observadoresReproduccion = [];
const pintoresAhora = {};

export const alCambiarReproduccion = (observador) => observadoresReproduccion.push(observador);
export const notificarCambio = () => observadoresReproduccion.forEach((observador) => observador());
export const registrarPintorAhora = (nombre, pintor) => { pintoresAhora[nombre] = pintor; };

export function traduccionDe(clave) {
  const idioma = estadoApp.idiomas[clave];
  return (idioma && datosApp.traducciones[clave] && datosApp.traducciones[clave][idioma]) || null;
}

export function tituloSerie(clave) {
  const traduccion = traduccionDe(clave);
  return traduccion ? traduccion.titulo : datosApp.series[clave].titulo;
}

export function tituloPista(id) {
  const pista = datosApp.pistas[id];
  const traduccion = pista && traduccionDe(pista.serie);
  return (traduccion && traduccion.caps[id]) || (pista ? pista.titulo : '');
}

export function avatarSerie(serie, tamano) {
  const sufijo = tamano ? ` rm-avatar--${tamano}` : '';
  const propio = serie.perfil === 'perfil-propio';
  const foto = propio && estadoApp.foto ? estadoApp.foto : serie.foto;
  if (foto) {
    const marcaPropia = propio ? ' data-avatar-propio=""' : '';
    return `<span class="rm-avatar${sufijo} rm-avatar--img" aria-hidden="true"><img alt=""${marcaPropia} src="${foto}"></span>`;
  }
  const claseIniciales = tamano === 's' || tamano === 'm' ? 'iniciales-s' : 'iniciales';
  return `<span class="rm-avatar${sufijo} ${claseIniciales}" aria-hidden="true">${serie.ini}</span>`;
}

function vecinoDe(id, paso) {
  const pista = datosApp.pistas[id];
  const serie = pista && datosApp.series[pista.serie];
  if (!serie) return null;
  for (let k = serie.caps.indexOf(id) + paso; k >= 0 && k < serie.caps.length; k += paso) {
    const candidata = datosApp.pistas[serie.caps[k]];
    if (candidata && !candidata.proximo) return serie.caps[k];
  }
  return null;
}

const siguienteDe = (id) => vecinoDe(id, 1);
const anteriorDe = (id) => vecinoDe(id, -1);

export function fraccion(id) {
  if (id === 'ahora' || id === estadoApp.actual) return estadoApp.pos / estadoApp.total;
  const pista = datosApp.pistas[id];
  if (!pista) return 0;
  return (id in estadoApp.posiciones ? estadoApp.posiciones[id] : pista.pos) / pista.seg;
}

export function restaMinutos(id) {
  return Math.max(1, Math.round((datosApp.pistas[id].seg * (1 - fraccion(id))) / 60));
}

export function pintarPista(boton) {
  const suena = estadoApp.sonando === boton.dataset.pista;
  if (boton.dataset.etiq === undefined) boton.dataset.etiq = boton.getAttribute('aria-label') || '';
  const etiqueta = boton.dataset.etiq;
  if (etiqueta) {
    const pausa = /^Reproducir desde/.test(etiqueta) ? 'Pausar' : etiqueta.replace(/^(Reanudar|Reproducir|Volver a escuchar|Escuchar)/, 'Pausar');
    boton.setAttribute('aria-label', suena ? pausa : etiqueta);
  }
  if (boton.hasAttribute('data-estado')) boton.setAttribute('data-estado', suena ? 'reproduciendo' : 'pausa');
  if (boton.tagName !== 'BUTTON') return;

  const iconoPlay = boton.querySelector('[data-icono="reproducir"]');
  const iconoPausa = boton.querySelector('[data-icono="pausar"]');
  if (iconoPlay && iconoPausa) [iconoPlay.hidden, iconoPausa.hidden] = [suena, !suena];
  else ponerIcono(boton, suena ? 'pause' : 'play');
  if (!boton.classList.contains('rm-boton')) return;
  const texto = obtenerUltimoNodoTexto(boton);
  if (!texto) return;
  if (boton.dataset.texto === undefined) boton.dataset.texto = texto.nodeValue;
  texto.nodeValue = suena ? 'Pausar' : boton.dataset.texto;
}

function pintarEstadoTexto(raiz) {
  const suena = estadoApp.sonando && estadoApp.sonando === estadoApp.actual;
  buscarTodos('[data-estado-texto]', raiz).forEach((nodo) => { nodo.textContent = suena ? 'Reproduciendo' : 'En pausa'; });
}

export function pintarProgreso(raiz) {
  const porcentaje = `${((estadoApp.pos / estadoApp.total) * 100).toFixed(2)}%`;
  buscarTodos('[data-resta]', raiz).forEach((nodo) => {
    if (datosApp.pistas[nodo.dataset.resta]) nodo.textContent = `Quedan ${restaMinutos(nodo.dataset.resta)} min`;
  });
  buscarTodos('[data-progreso]', raiz).forEach((barra) => {
    const avance = fraccion(barra.dataset.progreso);
    barra.style.width = `${(avance * 100).toFixed(2)}%`;
    const medidor = barra.closest('[role="progressbar"]');
    if (medidor) medidor.setAttribute('aria-valuenow', String(Math.round(avance * 100)));
  });
  buscarTodos('.rm-deslizador[data-accion="posicion"]', raiz).forEach((deslizador) => {
    const valor = buscarElemento('.rm-deslizador__valor', deslizador);
    const pulgar = buscarElemento('.rm-deslizador__pulgar', deslizador);
    if (valor) valor.style.width = porcentaje;
    if (pulgar) pulgar.style.left = porcentaje;
    deslizador.setAttribute('aria-valuenow', String(Math.round(estadoApp.pos)));
    deslizador.setAttribute('aria-valuetext', `${formatearDuracion(estadoApp.pos)} de ${formatearDuracion(estadoApp.total)}`);
  });
  buscarTodos('.rm-tiempos', raiz).forEach((tiempos) => {
    const actual = buscarElemento('.rm-tiempos__actual', tiempos);
    if (actual) actual.textContent = formatearMinutosSegundos(estadoApp.pos);
    const resto = tiempos.lastElementChild && obtenerUltimoNodoTexto(tiempos.lastElementChild);
    if (resto) resto.nodeValue = `−${formatearMinutosSegundos(estadoApp.total - estadoApp.pos)}`;
  });
}

function pintarVelocidad(boton) {
  const texto = `${String(estadoApp.vel).replace('.', ',')}×`;
  boton.setAttribute('aria-label', `Velocidad: ${texto}`);
  const icono = buscarElemento('.rm-accion__icono', boton);
  if (icono) icono.textContent = texto;
}

function pintarTemporizador(boton) {
  const texto = temporizadoresAudio[estadoApp.temp];
  boton.setAttribute('aria-label', `Temporizador: ${estadoApp.temp ? texto : 'apagado'}`);
  const etiqueta = buscarElemento('.rm-accion__etiqueta', boton);
  if (etiqueta) etiqueta.textContent = texto;
}

function repintarReproduccion() {
  [nodosBase.telefono, nodosBase.dock].forEach((raiz) => {
    buscarTodos('[data-pista]', raiz).forEach(pintarPista);
    pintarProgreso(raiz);
  });
}

export function detenerAvance() {
  clearInterval(relojAvance);
  relojAvance = null;
}

function iniciarAvance() {
  if (relojAvance) return;
  relojAvance = setInterval(() => {
    estadoApp.pos = Math.min(estadoApp.total, estadoApp.pos + 0.25 * factorSimulacion * estadoApp.vel);
    pintarProgreso(nodosBase.telefono);
    pintarProgreso(nodosBase.dock);
    if (estadoApp.pos >= estadoApp.total) alternarPista(estadoApp.actual);
  }, 250);
}

function marcarReciente(id) {
  estadoApp.recientes = [id, ...estadoApp.recientes.filter((reciente) => reciente !== id)];
}

function cambiarActual(id) {
  if (!datosApp.pistas[id] || id === estadoApp.actual) return;
  estadoApp.posiciones[estadoApp.actual] = estadoApp.pos;
  estadoApp.actual = id;
  const pista = datosApp.pistas[id];
  estadoApp.total = pista.seg;
  estadoApp.pos = id in estadoApp.posiciones ? estadoApp.posiciones[id] : pista.pos;
  pintarAhora(nodosBase.telefono);
  pintarAhora(nodosBase.dock);
  marcarReciente(id);
  notificarCambio();
}

export function alternarPista(id) {
  if (datosApp.pistas[id] && id !== estadoApp.actual) {
    cambiarActual(id);
    estadoApp.sonando = null;
  }
  estadoApp.sonando = estadoApp.sonando === id ? null : id;

  if (estadoApp.miniCerrado && estadoApp.sonando && datosApp.pistas[estadoApp.sonando]) {
    estadoApp.miniCerrado = false;
    pintarMini();
    const envoltorio = buscarElemento('.rm-mini', nodosBase.dock).parentElement;
    if (!nodosBase.dock.hidden && !movimientoReducido.matches) {
      const entrada = [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }];
      animarElemento(envoltorio, entrada, 220).then(() => soltarAnimaciones(envoltorio));
    }
  }

  repintarReproduccion();
  pintarEstadoTexto(nodosBase.telefono);
  if (estadoApp.sonando && estadoApp.sonando === estadoApp.actual) iniciarAvance();
  else detenerAvance();
  notificarCambio();
}

function pedirEdad(id, origen) {
  estadoApp.pendiente = id;
  estadoApp.origen = origen;
  obtenerControladorModales().abrirModal(estadoApp.menor && estadoApp.edadIntento ? 'edad-menor' : 'edad-verificar');
}

function saltarA(id, origen) {
  if (datosApp.pistas[id].explicita && !estadoApp.edadOk) {
    pedirEdad(id, origen);
    return;
  }
  const sonaba = Boolean(estadoApp.sonando);
  detenerAvance();
  estadoApp.sonando = null;
  cambiarActual(id);
  if (sonaba) {
    alternarPista(id);
    return;
  }
  repintarReproduccion();
  pintarEstadoTexto(nodosBase.telefono);
}

function pintarVecino(elemento, vecino, etiquetaCon, avisoSin, etiquetaSin) {
  if (vecino) {
    elemento.removeAttribute('aria-disabled');
    delete elemento.dataset.aviso;
  } else {
    elemento.setAttribute('aria-disabled', 'true');
    elemento.dataset.aviso = avisoSin;
  }
  elemento.setAttribute('aria-label', vecino ? `${etiquetaCon}: ${tituloPista(vecino)}` : etiquetaSin);
}

function pintarLista(contenedor, siguiente) {
  const previa = siguiente && buscarElemento(`[data-pista="${siguiente}"]`, contenedor);
  if (previa && previa.textContent.trim() === tituloPista(siguiente)) return;
  const pista = siguiente && datosApp.pistas[siguiente];
  if (!pista) {
    contenedor.innerHTML =
      '<p class="metadato" style="padding: var(--espacio-3) 0; color: var(--tinta-suave)">Es el último capítulo publicado. Te avisaremos cuando haya uno nuevo.</p>';
    return;
  }
  const serie = datosApp.series[pista.serie];
  const explicita = pista.explicita ? ' data-explicita=""' : '';
  const titulo = escaparHtml(tituloPista(siguiente));
  contenedor.innerHTML =
    `<div class="rm-item"><img alt="" class="rm-item__portada" src="${serie.portada}">` +
    `<span class="rm-item__texto"><a class="rm-item__enlace rm-item__titulo cuerpo-fuerte" data-accion="pista" data-pista="${siguiente}"${explicita} href="#">${titulo}</a>` +
    `<span class="rm-item__linea"><span class="rm-marcador pie-fuerte">${pista.marcador}</span><span class="tiempo">${formatearMinutosCortos(pista.seg)}</span></span></span>` +
    `<button aria-label="Reproducir «${titulo}»" class="rm-boton-icono" data-accion="pista" data-pista="${siguiente}"${explicita} type="button">${iconoSiguiente}</button></div>`;
  marcarZonasInteractivas(contenedor);
}

const pintoresBase = {
  serie: (el, { tituloS }) => { el.textContent = tituloS; },
  portada: (el, { serie, tituloS }) => {
    el.setAttribute('src', serie.portada);
    if (el.getAttribute('alt')) el.setAttribute('alt', `Portada de ${tituloS}`);
  },
  titulo: (el, { tituloP }) => { el.textContent = tituloP; },
  contexto: (el, { pista, tituloS }) => { el.textContent = `${tituloS} · ${pista.marcador}`; },
  marcador: (el, { pista }) => { el.textContent = pista.marcador; },
  creador: (el, { serie }) => { el.textContent = serie.creador; },
  avatar: (el, { pista, serie }) => {
    if (el.dataset.de === pista.serie) return;
    const avatar = crearNodoHtml(avatarSerie(serie, 's'));
    avatar.dataset.ahora = 'avatar';
    avatar.dataset.de = pista.serie;
    el.replaceWith(avatar);
  },
  pista: (el, { id, tituloP }) => {
    el.dataset.pista = id;
    el.dataset.etiq = `${estadoApp.pos > 0 ? 'Reanudar' : 'Reproducir'} «${tituloP}»`;
    pintarPista(el);
  },
  mini: (el, { pista, tituloS, tituloP }) => el.setAttribute('aria-label', `Abrir el reproductor: «${tituloP}», ${tituloS}, ${pista.marcador}`),
  anterior: (el, { anterior }) => pintarVecino(el, anterior, 'Capítulo anterior', 'Es el primer capítulo', 'No hay capítulos anteriores'),
  siguiente: (el, { siguiente }) => {
    pintarVecino(el, siguiente, 'Siguiente capítulo', 'Es el último capítulo publicado', 'No hay más capítulos publicados');
  },
  estado: (el, { id, pista, serie }) => {
    const suena = estadoApp.sonando && estadoApp.sonando === id;
    el.innerHTML =
      `<span data-estado-texto>${suena ? 'Reproduciendo' : 'En pausa'}</span>` +
      `${serie.binaural ? ' · Audio binaural' : ''} · <span class="tiempo">${formatearMinutosSegundos(pista.seg)}</span>`;
  },
  lista: (el, { siguiente }) => pintarLista(el, siguiente)
};

function ajustarBotonIdioma(raiz, pista) {
  buscarTodos('.rm-reproductor .rm-accion', raiz).forEach((boton) => {
    if (!/idioma del audio/.test(boton.getAttribute('aria-label') || '')) return;
    const nombreCapa = `hoja-idiomas-${pista.serie}`;
    const capa = pista.serie === 'eco' ? 'hoja-idiomas' : (datosApp.capas[nombreCapa] ? nombreCapa : '');
    if (capa) { boton.dataset.capa = capa; delete boton.dataset.aviso; }
    else { delete boton.dataset.capa; boton.dataset.aviso = 'Esta serie solo está en español'; }
  });
}

export function pintarAhora(raiz) {
  if (!raiz || !datosApp.pistas || !datosApp.pistas[estadoApp.actual]) return;
  const id = estadoApp.actual;
  const pista = datosApp.pistas[id];
  const serie = datosApp.series[pista.serie];
  const contexto = { id, pista, serie, tituloS: tituloSerie(pista.serie), tituloP: tituloPista(id), siguiente: siguienteDe(id), anterior: anteriorDe(id) };
  const nodos = (raiz.matches && raiz.matches('[data-ahora]') ? [raiz] : []).concat(buscarTodos('[data-ahora]', raiz));
  nodos.forEach((el) => {
    const pintor = pintoresBase[el.dataset.ahora] || pintoresAhora[el.dataset.ahora];
    if (pintor) pintor(el, contexto);
  });
  ajustarBotonIdioma(raiz, pista);
}

function hidratarReproductor(raiz) {
  buscarTodos('[data-pista]', raiz).forEach(pintarPista);
  buscarTodos('[data-accion="velocidad"]', raiz).forEach(pintarVelocidad);
  buscarTodos('[data-accion="temporizador"]', raiz).forEach(pintarTemporizador);
  pintarProgreso(raiz);
  pintarEstadoTexto(raiz);
  if (raiz.hasAttribute('data-ahora') || buscarElemento('[data-ahora]', raiz)) pintarAhora(raiz);
}

function alternarMiniCerrado() {
  estadoApp.sonando = null;
  detenerAvance();
  repintarReproduccion();
  pintarEstadoTexto(nodosBase.telefono);
  estadoApp.miniCerrado = true;
  const envoltorio = buscarElemento('.rm-mini', nodosBase.dock).parentElement;
  const salida = movimientoReducido.matches
    ? Promise.resolve()
    : animarElemento(envoltorio, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(16px)' }], 180);
  salida.then(() => { if (estadoApp.miniCerrado) pintarMini(); });
  notificarCambio();
}

export function inicializarReproductorAudio() {
  iconoSiguiente = extraerSvgPlantilla('.rm-reproductor__siguiente button svg', 'pr-v-reproductor');
  registrarHidratadorVista(hidratarReproductor);

  registrarAcciones({
    reproducir: (boton) => alternarPista(boton.dataset.pista || estadoApp.actual),
    pista: (boton) => {
      const id = boton.dataset.pista;
      if (boton.hasAttribute('data-explicita') && !estadoApp.edadOk && estadoApp.sonando !== id) {
        pedirEdad(id, boton);
        return;
      }
      alternarPista(id);
    },
    'cerrar-mini': alternarMiniCerrado,
    salto: (boton) => {
      estadoApp.pos = limitarValor(estadoApp.pos + Number(boton.dataset.delta), 0, estadoApp.total);
      pintarProgreso(nodosBase.telefono);
    },
    posicion: (deslizador, evento) => {
      const caja = deslizador.getBoundingClientRect();
      estadoApp.pos = limitarValor((evento.clientX - caja.left) / caja.width, 0, 1) * estadoApp.total;
      pintarProgreso(nodosBase.telefono);
    },
    velocidad: () => {
      const indice = velocidadesAudio.indexOf(estadoApp.vel);
      estadoApp.vel = velocidadesAudio[(indice + 1) % velocidadesAudio.length];
      buscarTodos('[data-accion="velocidad"]', nodosBase.telefono).forEach(pintarVelocidad);
    },
    temporizador: () => {
      estadoApp.temp = (estadoApp.temp + 1) % temporizadoresAudio.length;
      buscarTodos('[data-accion="temporizador"]', nodosBase.telefono).forEach(pintarTemporizador);
      mostrarAviso(estadoApp.temp ? `Temporizador: ${temporizadoresAudio[estadoApp.temp]}` : 'Temporizador apagado');
    },
    anterior: (boton) => {
      const anterior = anteriorDe(estadoApp.actual);
      if (anterior) saltarA(anterior, boton);
      else mostrarAviso('Es el primer capítulo');
    },
    siguiente: (boton) => {
      const siguiente = siguienteDe(estadoApp.actual);
      if (siguiente) saltarA(siguiente, boton);
      else mostrarAviso('Es el último capítulo publicado');
    }
  });
}
