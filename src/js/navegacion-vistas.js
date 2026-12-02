import {
  aislarIdsUnicos, animarElemento, aplicarBrillo, buscarElemento,
  buscarTodos, clonarPlantilla, movimientoReducido, soltarAnimaciones
} from '../utils/dom-animaciones.js';
import { activarControlesBase, marcarZonasInteractivas } from '../utils/controles-interfaz.js';
import {
  datosApp, ejecutarAntesRutaDirecta, ejecutarDespuesRutaDirecta,
  ejecutarHidratadoresVista, estadoApp, nodosBase, obtenerControladorModales
} from './estado-global.js';

export function vistaSuperior() {
  return estadoApp.pila[estadoApp.pila.length - 1];
}

export function definicionRuta(nombreRuta) {
  return datosApp.rutas[nombreRuta];
}

export function plantillaDeRuta(definicion) {
  if (definicion.alt) {
    const claveActiva = Object.keys(definicion.alt).find((clave) => estadoApp.flags[clave]);
    if (claveActiva) return definicion.alt[claveActiva];
  }
  return definicion.v ? definicion.v[estadoApp.plan] : definicion.t;
}

export function prepararNodoRaiz(raiz) {
  aislarIdsUnicos(raiz);
  ejecutarHidratadoresVista(raiz);
  activarControlesBase(raiz);
  marcarZonasInteractivas(raiz);
  buscarTodos('.rm-insignia-premium--total', raiz).forEach((insignia) => {
    aplicarBrillo(insignia, 'rm-insignia-premium--brillo', 520, () => raiz === vistaSuperior());
  });
}

export function crearVista(nombreRuta) {
  const definicion = definicionRuta(nombreRuta);
  const idPlantilla = plantillaDeRuta(definicion);
  const seccion = document.createElement('section');
  seccion.className = 'pr-vista';
  seccion.dataset.ruta = nombreRuta;
  seccion.dataset.plantilla = idPlantilla;
  seccion.setAttribute('aria-label', definicion.nombre);
  seccion.appendChild(clonarPlantilla(`pr-v-${idPlantilla}`));
  prepararNodoRaiz(seccion);
  seccion.addEventListener('scroll', () => {
    if (seccion === vistaSuperior()) actualizarBarraEstado();
  }, { passive: true });
  return seccion;
}

export function medirDock() {
  if (!nodosBase.dock || nodosBase.dock.hidden) return;
  const alto = nodosBase.dock.offsetHeight;
  if (alto) nodosBase.telefono.style.setProperty('--pr-dock-alto', `${alto}px`);
}

export function pintarMini() {
  const mini = nodosBase.dock && buscarElemento('.rm-mini', nodosBase.dock);
  if (!mini) return;
  const envoltorio = mini.parentElement;
  if (!estadoApp.miniCerrado && envoltorio.hidden) soltarAnimaciones(envoltorio);
  envoltorio.hidden = Boolean(estadoApp.miniCerrado);
  buscarTodos('.rm-nav', nodosBase.dock).forEach((barra) => {
    barra.classList.toggle('rm-nav--sola', Boolean(estadoApp.miniCerrado));
  });
  medirDock();
}

export function pausarDestacados() {
  if (!nodosBase.vistas) return;
  buscarTodos('.rm-destacados', nodosBase.vistas).forEach((carrusel) => {
    const vista = carrusel.closest('.pr-vista');
    const quieto = document.hidden || estadoApp.capas.length > 0 || Boolean(vista && vista.inert);
    carrusel.classList.toggle('rm-destacados--quieto', quieto);
  });
}

document.addEventListener('visibilitychange', pausarDestacados);

export function bloquearFondo() {
  const hayModal = estadoApp.capas.length > 0;
  estadoApp.pila.forEach((vista, indice) => {
    vista.inert = hayModal || indice < estadoApp.pila.length - 1;
  });
  if (nodosBase.dock) nodosBase.dock.inert = hayModal || !estadoApp.dockActivo;
  pausarDestacados();
}

export function ordenarPila() {
  const { dock } = nodosBase;
  estadoApp.pila.forEach((vista, indice) => {
    vista.style.zIndex = String(10 + indice * 2);
  });

  let indiceConDock = -1;
  for (let indice = estadoApp.pila.length - 1; indice >= 0; indice -= 1) {
    if (definicionRuta(estadoApp.pila[indice].dataset.ruta).dock) {
      indiceConDock = indice;
      break;
    }
  }

  estadoApp.dockActivo = indiceConDock >= 0 && indiceConDock === estadoApp.pila.length - 1;
  if (indiceConDock < 0) {
    dock.hidden = true;
    bloquearFondo();
    return;
  }

  dock.hidden = false;
  pintarMini();
  dock.style.zIndex = String(10 + indiceConDock * 2 + 1);

  const rutaBase = definicionRuta(estadoApp.pila[0].dataset.ruta);
  const modo = rutaBase.modo || 'oyente';
  buscarTodos('.pr-dock__nav', dock).forEach((nav) => {
    nav.hidden = nav.dataset.modo !== modo;
  });

  buscarTodos('.rm-nav__item', dock).forEach((enlace) => {
    const activo = enlace.dataset.item === rutaBase.tab;
    if (activo) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
    const etiqueta = enlace.querySelector('.pie, .pie-fuerte');
    if (etiqueta) etiqueta.className = activo ? 'pie-fuerte' : 'pie';
  });

  medirDock();
  bloquearFondo();
}

export function actualizarBarraEstado() {
  const vista = vistaSuperior();
  if (!vista || !nodosBase.barraEstado) return;
  const desplazamiento = vista.scrollTop;
  const portada = vista.querySelector('.rm-portada-serie');
  const sobreImagen = portada && desplazamiento < portada.offsetHeight - 50;
  nodosBase.barraEstado.classList.toggle('pr-estado--claro', Boolean(sobreImagen));
  nodosBase.barraEstado.classList.toggle('pr-estado--velado', !sobreImagen && desplazamiento > 2);
}

function sincronizarHistorial() {
  const vista = vistaSuperior();
  if (!vista) return;
  try {
    window.history.replaceState(null, '', `#${vista.dataset.ruta}`);
  } catch {
    // ignoramos el fallo si se abre el html directo sin servidor local
  }
  if (nodosBase.indice && nodosBase.indice.value !== vista.dataset.ruta) {
    nodosBase.indice.value = vista.dataset.ruta;
  }
}

function ocultarVistaInferior(vista, desplazada) {
  vista.inert = true;
  vista.style.visibility = 'hidden';
  if (desplazada) {
    vista.style.transform = 'translateX(-28%)';
    vista.style.opacity = '.4';
  }
}

function restaurarVista(vista) {
  vista.style.transform = '';
  vista.style.opacity = '';
  vista.style.visibility = '';
  soltarAnimaciones(vista);
}

export async function irAVista(nombreRuta, opciones = {}) {
  if (estadoApp.ocupado) return;
  estadoApp.ocupado = true;
  try {
    const definicion = definicionRuta(nombreRuta);
    const anterior = vistaSuperior();
    const nueva = crearVista(nombreRuta);
    const movimiento = opciones.mov || definicion.mov || 'derecha';
    nueva.dataset.mov = movimiento;
    nodosBase.vistas.appendChild(nueva);
    estadoApp.pila.push(nueva);
    ordenarPila();
    actualizarBarraEstado();

    if (movimiento === 'derecha') {
      nueva.classList.add('pr-vista--entrando');
      await Promise.all([
        animarElemento(nueva, [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], 450),
        anterior ? animarElemento(anterior, [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-28%)', opacity: 0.4 }], 450) : null
      ]);
      nueva.classList.remove('pr-vista--entrando');
    } else if (movimiento === 'abajo') {
      await animarElemento(nueva, [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], definicion.dur || 500);
    } else {
      await animarElemento(nueva, [{ opacity: 0 }, { opacity: 1 }], opciones.dur || 300);
    }

    soltarAnimaciones(nueva);
    if (anterior) {
      ocultarVistaInferior(anterior, movimiento === 'derecha');
      soltarAnimaciones(anterior);
    }
    bloquearFondo();
  } finally {
    estadoApp.ocupado = false;
    sincronizarHistorial();
  }
}

export async function volverAtras() {
  if (estadoApp.ocupado) return undefined;
  if (estadoApp.capas.length) return obtenerControladorModales().cerrarModal();
  if (estadoApp.pila.length < 2) {
    const padre = definicionRuta(vistaSuperior().dataset.ruta).padre;
    return padre ? irDirecto(padre) : undefined;
  }

  estadoApp.ocupado = true;
  try {
    const saliente = estadoApp.pila.pop();
    const entrante = vistaSuperior();
    const definicion = definicionRuta(saliente.dataset.ruta);
    const movimiento = saliente.dataset.mov || definicion.mov || 'derecha';
    entrante.style.visibility = '';

    if (movimiento === 'derecha') {
      await Promise.all([
        animarElemento(saliente, [{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], 450),
        animarElemento(entrante, [{ transform: 'translateX(-28%)', opacity: 0.4 }, { transform: 'translateX(0)', opacity: 1 }], 450)
      ]);
    } else if (movimiento === 'abajo') {
      await animarElemento(saliente, [{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], definicion.dur || 500);
    } else {
      await animarElemento(saliente, [{ opacity: 1 }, { opacity: 0 }], 250);
    }

    restaurarVista(entrante);
    saliente.remove();
    ordenarPila();
    actualizarBarraEstado();
  } finally {
    estadoApp.ocupado = false;
    sincronizarHistorial();
  }
  return undefined;
}

export async function volverAVista(nombreRuta) {
  let posicion = -1;
  for (let indice = estadoApp.pila.length - 1; indice >= 0; indice -= 1) {
    if (estadoApp.pila[indice].dataset.ruta === nombreRuta) {
      posicion = indice;
      break;
    }
  }
  if (posicion < 0) return cambiarRaiz(nombreRuta);
  if (posicion === estadoApp.pila.length - 1) return undefined;

  const arriba = vistaSuperior();
  estadoApp.pila.slice(posicion + 1, estadoApp.pila.length - 1).forEach((intermedia) => intermedia.remove());
  estadoApp.pila = estadoApp.pila.slice(0, posicion + 1).concat([arriba]);

  const destino = estadoApp.pila[posicion];
  const desplazada = (arriba.dataset.mov || 'derecha') === 'derecha';
  destino.style.transform = desplazada ? 'translateX(-28%)' : '';
  destino.style.opacity = desplazada ? '.4' : '';
  ordenarPila();
  return volverAtras();
}

export async function reemplazarVista(nombreRuta, opciones = {}) {
  if (estadoApp.ocupado) return;
  estadoApp.ocupado = true;
  try {
    const anterior = vistaSuperior();
    const nueva = crearVista(nombreRuta);
    nueva.dataset.mov = anterior ? anterior.dataset.mov || 'derecha' : 'fundido';
    if (anterior) nueva.style.zIndex = anterior.style.zIndex;
    nodosBase.vistas.appendChild(nueva);
    estadoApp.pila[estadoApp.pila.length - 1] = nueva;
    ordenarPila();
    actualizarBarraEstado();

    await animarElemento(nueva, [{ opacity: 0 }, { opacity: 1 }], opciones.dur || 250);
    soltarAnimaciones(nueva);
    if (anterior) anterior.remove();
    bloquearFondo();
  } finally {
    estadoApp.ocupado = false;
    sincronizarHistorial();
  }
}

export async function cambiarRaiz(nombreRuta, opciones = {}) {
  if (estadoApp.ocupado) return;
  estadoApp.ocupado = true;
  try {
    obtenerControladorModales().cerrarModalesInmediato();
    const anteriores = estadoApp.pila.slice();
    const dockEstabaVisible = !nodosBase.dock.hidden;
    const nueva = crearVista(nombreRuta);
    nueva.dataset.mov = 'fundido';
    anteriores.forEach((vista) => {
      vista.style.zIndex = '1';
      vista.inert = true;
    });

    nodosBase.vistas.appendChild(nueva);
    estadoApp.pila = [nueva];
    ordenarPila();
    actualizarBarraEstado();

    const duracion = opciones.dur === undefined ? 300 : opciones.dur;
    if (duracion) {
      const animaciones = [animarElemento(nueva, [{ opacity: 0 }, { opacity: 1 }], duracion)];
      if (!dockEstabaVisible && !nodosBase.dock.hidden) {
        animaciones.push(animarElemento(nodosBase.dock, [{ opacity: 0 }, { opacity: 1 }], duracion));
      }
      await Promise.all(animaciones);
    }

    soltarAnimaciones(nueva);
    soltarAnimaciones(nodosBase.dock);
    anteriores.forEach((vista) => vista.remove());
    bloquearFondo();
  } finally {
    estadoApp.ocupado = false;
    sincronizarHistorial();
  }
}

export async function cambiarPestana(nombreRuta) {
  const base = estadoApp.pila[0];
  if (estadoApp.pila.length === 1 && base && base.dataset.ruta === nombreRuta && !estadoApp.capas.length) {
    base.scrollTo({ top: 0, behavior: movimientoReducido.matches ? 'auto' : 'smooth' });
    return undefined;
  }
  if (definicionRuta(nombreRuta).modo === 'oyente') estadoApp.ultimaOyente = nombreRuta;
  return cambiarRaiz(nombreRuta, { dur: 200 });
}

export async function irDirecto(nombreRuta) {
  if (estadoApp.ocupado) return;
  estadoApp.ocupado = true;
  try {
    ejecutarAntesRutaDirecta();
    obtenerControladorModales().cerrarModalesInmediato();
    const cadena = [];
    for (let cursor = nombreRuta; cursor; cursor = definicionRuta(cursor).padre) cadena.unshift(cursor);

    if (cadena.some((item) => definicionRuta(item).modo === 'creador')) estadoApp.terminos = true;
    if (nombreRuta === 'encuesta-pregunta' && !estadoApp.encuesta.n) estadoApp.encuesta.n = 1;
    if (nombreRuta === 'encuesta-declaracion' && !Object.keys(estadoApp.encuesta.resp).length) {
      estadoApp.encuesta.resp = { 1: true, 2: true, 3: true, 4: true, 5: true };
    }
    const modoBase = definicionRuta(cadena[0]).modo;
    if (modoBase === 'oyente') estadoApp.ultimaOyente = cadena[0];

    const anteriores = estadoApp.pila.slice();
    anteriores.forEach((vista) => {
      vista.style.zIndex = '1';
      vista.inert = true;
    });

    const nuevas = cadena.map((item, indice) => {
      const vista = crearVista(item);
      vista.dataset.mov = indice === 0 ? 'fundido' : definicionRuta(item).mov || 'derecha';
      nodosBase.vistas.appendChild(vista);
      return vista;
    });
    nuevas.forEach((vista, indice) => {
      if (indice < nuevas.length - 1) ocultarVistaInferior(vista, nuevas[indice + 1].dataset.mov === 'derecha');
    });

    estadoApp.pila = nuevas;
    ordenarPila();
    actualizarBarraEstado();

    await animarElemento(vistaSuperior(), [{ opacity: 0 }, { opacity: 1 }], 200);
    soltarAnimaciones(vistaSuperior());
    anteriores.forEach((vista) => vista.remove());
    bloquearFondo();

    ejecutarDespuesRutaDirecta(nombreRuta, modoBase);
  } finally {
    estadoApp.ocupado = false;
    sincronizarHistorial();
  }
}
