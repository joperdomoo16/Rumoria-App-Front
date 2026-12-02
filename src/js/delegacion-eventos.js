import { buscarElemento, buscarTodos, limitarValor, mostrarAviso } from '../utils/dom-animaciones.js';
import {
  actualizarContadorTexto,
  avisarControlBloqueado,
  elegirEnGrupo,
  elegirOpcion,
  validarTituloCapitulo
} from '../utils/controles-interfaz.js';
import {
  datosApp,
  ejecutarAccion,
  ejecutarObservadoresEntrada,
  ejecutarObservadoresTeclado,
  estadoApp,
  mensajeNoEnlazado,
  nodosBase,
  registrarAcciones,
  reiniciarEstadoApp,
  tieneAccion
} from './estado-global.js';
import {
  cambiarPestana,
  cambiarRaiz,
  irAVista,
  irDirecto,
  reemplazarVista,
  vistaSuperior,
  volverAtras
} from './navegacion-vistas.js';
import { abrirModal, cambiarModal, cerrarModal, cerrarModalesInmediato, inicializarGestorModales } from './gestor-modales.js';
import { detenerAvance, inicializarReproductorAudio, pintarAhora, pintarPista, pintarProgreso } from './reproductor-audio.js';
import { inicializarInicioRecomendaciones } from './inicio-recomendaciones.js';
import { inicializarBibliotecaCatalogo } from './biblioteca-catalogo.js';
import { cancelarSplash, inicializarCuentaPerfil, ponerPlan } from './cuenta-perfil.js';
import { inicializarSeriesCreador } from './series-creador.js';
import { inicializarTraduccionesBilletera } from './traducciones-billetera.js';
import { inicializarEstudioVoces } from './estudio-voces.js';
import { inicializarEditorMultipista } from './editor-multipista.js';

const selectorInteractivo = [
  '[data-accion]', '[data-ir]', '[data-tab]', '[data-capa]', '[data-capa-cambiar]',
  '[data-reemplazar]', '[data-raiz]', '[data-atras]', '[data-cerrar]', '[data-aviso]',
  'a', 'button', '[role="switch"]', '[role="radio"]', '[role="tab"]'
].join(', ');

export function registrarModulosDominio() {
  // cuenta-perfil va primero para que el hidratador del plan pinte antes que los demas
  inicializarCuentaPerfil();
  inicializarGestorModales();
  inicializarReproductorAudio();
  inicializarInicioRecomendaciones();
  inicializarBibliotecaCatalogo();
  inicializarSeriesCreador();
  inicializarTraduccionesBilletera();
  inicializarEstudioVoces();
  inicializarEditorMultipista();

  registrarAcciones({
    nada: () => {},
    'saltar-splash': () => {
      cancelarSplash();
      cambiarRaiz('acceso', { dur: 500 });
    },
    'abrir-reproductor': () => irAVista('reproductor'),
    'cerrar-ir': (elemento) => {
      cerrarModal();
      if (!vistaSuperior() || vistaSuperior().dataset.ruta !== elemento.dataset.n) {
        irAVista(elemento.dataset.n);
      }
    },
    'cerrar-tab': (elemento) => {
      cerrarModal();
      cambiarPestana(elemento.dataset.n);
    },
    mas: (boton) => {
      const expandido = boton.getAttribute('aria-expanded') !== 'true';
      boton.setAttribute('aria-expanded', String(expandido));
      boton.textContent = expandido ? 'Menos' : 'Más';
    },
    'cerrar-aviso': (boton) => {
      cerrarModal();
      mostrarAviso(boton.dataset.n);
    }
  });
}

function manejarControlGenerico(elemento) {
  if (elemento.matches('[role="switch"]')) {
    const encendido = elemento.getAttribute('aria-checked') !== 'true';
    elemento.setAttribute('aria-checked', String(encendido));
    if (elemento.getAttribute('aria-label') === 'Perfil público') estadoApp.flags.privado = !encendido;
    return true;
  }
  if (elemento.matches('[role="radio"]')) {
    elegirOpcion(elemento);
    return true;
  }
  if (elemento.matches('.rm-acordeon__boton')) {
    const abierto = elemento.getAttribute('aria-expanded') === 'true';
    elemento.setAttribute('aria-expanded', String(!abierto));
    const panel = buscarElemento('.rm-acordeon__panel', elemento.parentElement);
    if (panel) panel.hidden = abierto;
    return true;
  }
  if (elemento.matches('.rm-chips--fila .rm-chip[aria-pressed]')) {
    elegirEnGrupo(elemento, elemento.closest('ul'));
    return true;
  }
  if (elemento.matches('button[aria-pressed]')) {
    elemento.setAttribute('aria-pressed', String(elemento.getAttribute('aria-pressed') !== 'true'));
    return true;
  }
  return elemento.matches('[data-alternar-clave], [data-habilita]');
}

function alTocarTelefono(evento) {
  // descartamos el clic fantasma justo despues de soltar un arrastre en el carrusel o el editor
  if (estadoApp.sinClic && Date.now() - estadoApp.sinClic < 350) {
    estadoApp.sinClic = 0;
    evento.preventDefault();
    return;
  }

  const elemento = evento.target.closest(selectorInteractivo);
  if (!elemento || !elemento.closest('.pr-telefono') || elemento.closest('[inert]')) return;

  if (elemento.tagName === 'A') evento.preventDefault();
  if (elemento.matches('input, textarea, select') && !elemento.dataset.accion) return;

  if (elemento.getAttribute('aria-disabled') === 'true') {
    evento.preventDefault();
    avisarControlBloqueado(elemento);
    return;
  }
  if (elemento.hasAttribute('data-estatico')) {
    mostrarAviso(mensajeNoEnlazado);
    return;
  }

  const datos = elemento.dataset;
  if (datos.accion) {
    if (tieneAccion(datos.accion)) ejecutarAccion(datos.accion, elemento, evento);
    return;
  }

  let ejecutado = false;
  if (datos.capaCambiar) {
    cambiarModal(datos.capaCambiar);
    ejecutado = true;
  } else if (elemento.hasAttribute('data-cerrar')) {
    cerrarModal();
    ejecutado = true;
  }
  if (datos.capa) {
    estadoApp.origen = elemento;
    abrirModal(datos.capa);
    ejecutado = true;
  }
  if (elemento.hasAttribute('data-atras')) {
    volverAtras();
    ejecutado = true;
  }
  if (datos.ir) {
    irAVista(datos.ir);
    ejecutado = true;
  }
  if (datos.tab) {
    cambiarPestana(datos.tab);
    ejecutado = true;
  }
  if (datos.reemplazar) {
    reemplazarVista(datos.reemplazar);
    ejecutado = true;
  }
  if (datos.raiz) {
    cambiarRaiz(datos.raiz);
    ejecutado = true;
  }
  if (datos.aviso !== undefined) {
    mostrarAviso(datos.aviso);
    ejecutado = true;
  }

  if (!ejecutado && !manejarControlGenerico(elemento)) mostrarAviso(mensajeNoEnlazado);
}

export function enlazarEventosGlobales() {
  const { telefono } = nodosBase;
  document.body.addEventListener('click', alTocarTelefono);

  telefono.addEventListener('input', (evento) => {
    const campo = evento.target;
    if (campo.matches('.rm-campo input, .rm-campo textarea')) actualizarContadorTexto(campo);
    if (/^sc-titulo/.test(campo.id)) validarTituloCapitulo(campo);
    ejecutarObservadoresEntrada(evento);
  });

  telefono.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && estadoApp.capas.length) {
      evento.preventDefault();
      cerrarModal();
      return;
    }
    if (ejecutarObservadoresTeclado(evento)) return;
    const objetivo = evento.target;
    if ((evento.key === 'Enter' || evento.key === ' ') && objetivo.matches('[role="button"]:not(button)')) {
      evento.preventDefault();
      objetivo.click();
    }
  });

  telefono.addEventListener('submit', (evento) => evento.preventDefault());
}

function construirIndicePantallas() {
  const { indice } = nodosBase;
  if (!indice) return;

  const porGrupo = {};
  datosApp.grupos.forEach((grupo) => { porGrupo[grupo] = []; });
  Object.keys(datosApp.rutas).forEach((claveRuta) => {
    const info = datosApp.rutas[claveRuta];
    porGrupo[info.grupo].push([info.nombre, claveRuta]);
  });

  let opcionesHtml = '';
  datosApp.grupos.forEach((grupo) => {
    const items = porGrupo[grupo].map(([nombre, claveRuta]) => `<option value="${claveRuta}">${nombre}</option>`).join('');
    opcionesHtml += `<optgroup label="${grupo}">${items}</optgroup>`;
  });

  const opcionesCapas = Object.keys(datosApp.capas)
    .map((claveCapa) => `<option value="capa:${claveCapa}">${datosApp.capas[claveCapa].nombre}</option>`)
    .join('');
  indice.innerHTML = `${opcionesHtml}<optgroup label="Hojas y capas">${opcionesCapas}</optgroup>`;
}

export function escalarMarco() {
  const { marco } = nodosBase;
  if (!marco || !marco.parentElement) return;
  const esEstrecho = window.matchMedia('(max-width: 860px)').matches;
  const anchoDisponible = marco.parentElement.clientWidth - 32;
  const altoDisponible = window.innerHeight - 48;
  const factor = esEstrecho ? anchoDisponible / 444 : Math.min(anchoDisponible / 444, altoDisponible / 942);
  document.documentElement.style.setProperty('--pr-escala', limitarValor(factor, 0.3, 1).toFixed(4));
}

export function enlazarPanelSimulador() {
  construirIndicePantallas();

  if (nodosBase.indice) {
    nodosBase.indice.addEventListener('change', () => {
      const seleccion = nodosBase.indice.value;
      if (seleccion.startsWith('capa:')) {
        const nombreCapa = seleccion.slice(5);
        irDirecto(datosApp.capas[nombreCapa].base).then(() => {
          estadoApp.origen = null;
          abrirModal(nombreCapa);
        });
      } else {
        irDirecto(seleccion);
      }
    });
  }

  buscarTodos('#pr-planes [data-plan]').forEach((boton) => {
    boton.addEventListener('click', () => ponerPlan(boton.dataset.plan));
  });

  const casillaZonas = document.getElementById('pr-zonas');
  if (casillaZonas) {
    casillaZonas.addEventListener('change', (evento) => {
      nodosBase.telefono.classList.toggle('pr-zonas', evento.target.checked);
    });
  }

  const casillaMenor = document.getElementById('pr-menor');
  if (casillaMenor) {
    casillaMenor.addEventListener('change', (evento) => {
      estadoApp.menor = evento.target.checked;
      estadoApp.edadOk = false;
      estadoApp.edadIntento = false;
      estadoApp.fecha = {};
    });
  }

  const botonReiniciar = document.getElementById('pr-reiniciar');
  if (botonReiniciar) {
    botonReiniciar.addEventListener('click', () => {
      const planActual = estadoApp.plan;
      const menorActual = estadoApp.menor;
      detenerAvance();
      if (nodosBase.avisos) nodosBase.avisos.innerHTML = '';
      cerrarModalesInmediato();
      estadoApp.pila.forEach((vista) => vista.remove());
      reiniciarEstadoApp(planActual, menorActual);

      pintarAhora(nodosBase.dock);
      buscarTodos('[data-pista]', nodosBase.dock).forEach(pintarPista);
      pintarProgreso(nodosBase.dock);
      irDirecto('splash');
    });
  }

  window.addEventListener('hashchange', () => {
    const rutaHash = decodeURIComponent(window.location.hash.slice(1));
    if (datosApp.rutas[rutaHash] && (!vistaSuperior() || vistaSuperior().dataset.ruta !== rutaHash)) {
      irDirecto(rutaHash);
    }
  });

  window.addEventListener('resize', escalarMarco);
}
