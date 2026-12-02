import { cargarRecursosIniciales } from '../utils/cargador-recursos.js';
import { buscarElemento, buscarTodos, configurarIconos } from '../utils/dom-animaciones.js';
import { marcarZonasInteractivas } from '../utils/controles-interfaz.js';
import { iconosSvg, rutasApp } from './config-rutas.js';
import { inicializarEstadoGlobal, obtenerNodosBase } from './estado-global.js';
import { irDirecto, medirDock } from './navegacion-vistas.js';
import { pintarAhora, pintarPista, pintarProgreso } from './reproductor-audio.js';
import { inicializarTema } from './cuenta-perfil.js';
import {
  enlazarEventosGlobales,
  enlazarPanelSimulador,
  escalarMarco,
  registrarModulosDominio
} from './delegacion-eventos.js';

async function iniciarAplicacion() {
  configurarIconos(iconosSvg);

  const escenario = buscarElemento('.pr-escenario');
  const telefono = document.getElementById('pr-telefono');
  const datosPrueba = await cargarRecursosIniciales({ escenario, telefono });

  inicializarEstadoGlobal(datosPrueba);
  registrarModulosDominio();
  inicializarTema();

  const { dock, carga } = obtenerNodosBase();
  dock.removeAttribute('hidden');
  dock.hidden = true;
  if (carga) carga.hidden = true;
  pintarAhora(dock);
  buscarTodos('[data-pista]', dock).forEach(pintarPista);
  marcarZonasInteractivas(dock);
  pintarProgreso(dock);

  enlazarEventosGlobales();
  enlazarPanelSimulador();
  escalarMarco();

  const rutaHash = decodeURIComponent(window.location.hash.slice(1));
  await irDirecto(rutasApp[rutaHash] ? rutaHash : 'splash');

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      medirDock();
      escalarMarco();
    });
  }
}

iniciarAplicacion();
