import {
  capasApp,
  gruposNavegacion,
  iconosSvg,
  plantillaTarjetaAudio,
  rutaFotoPropia,
  rutasApp
} from './config-rutas.js';

// adelantamos el reloj veinte veces para probar el reproductor sin esperar minutos reales
export const factorSimulacion = 20;
export const mensajeNoEnlazado = 'No enlazado en el prototipo';
export const velocidadesAudio = [0.8, 1, 1.25, 1.5, 2];
export const temporizadoresAudio = ['Apagado', '15 min', '30 min', 'Fin del cap.'];
export const etiquetasPlan = {
  gratuito: 'Plan Gratuito',
  oyente: 'Premium Oyente',
  total: 'Premium Total'
};

function crearEstadoInicial(plan = 'gratuito') {
  return {
    plan,
    pila: [],
    capas: [],
    terminos: false,
    edadOk: false,
    edadIntento: false,
    menor: false,
    sonando: null,
    pos: 413,
    total: 712,
    vel: 1,
    temp: 0,
    pendiente: null,
    origen: null,
    encuesta: { resp: {}, n: 1, volverDecl: false },
    ultimaOyente: 'inicio',
    primeraEntrada: true,
    seguir: {},
    guardada: {},
    vinculos: {},
    ocupado: false,
    abriendo: false,
    splash: null,
    dockActivo: false,
    actual: 'eco-3',
    posiciones: {},
    flags: {},
    pais: null,
    fecha: {},
    eliminadas: {},
    enviadas: {},
    agregadas: [],
    ordenBiblio: null,
    foto: null,
    fotoSubida: false,
    deshacer: [],
    rehacer: [],
    linea: null,
    personaje: null,
    vocesPropias: [],
    vozNueva: null,
    vozVolver: null,
    capaAnterior: null,
    filtroCap: null,
    cobro: null,
    versionEnviada: false,
    barraEditor: null,
    barraMejora: null,
    miniCerrado: false,
    idiomas: {},
    idiomaAdmin: {},
    tradRevision: {},
    misResenas: {},
    subirTrad: null,
    prog: null,
    progVolver: false,
    cal: null,
    sinClic: 0,
    temaElegido: 'auto',
    recientes: ['eco-3', 'noche-1']
  };
}

export const estadoApp = crearEstadoInicial();

export const datosApp = {
  rutas: rutasApp,
  capas: capasApp,
  grupos: gruposNavegacion,
  iconos: iconosSvg,
  archivo: plantillaTarjetaAudio,
  fotoPropia: rutaFotoPropia,
  series: {},
  pistas: {},
  resenas: {},
  traducciones: {},
  sugeridas: {},
  encuesta: []
};

export const nodosBase = {
  telefono: null,
  vistas: null,
  capas: null,
  dock: null,
  barraEstado: null,
  avisos: null,
  carga: null,
  marco: null,
  indice: null
};

const hidratadoresVista = [];
const accionesRegistradas = {};
const observadoresEntrada = [];
const observadoresTeclado = [];
const ciclosRutaDirecta = [];
let controladorModales = {
  abrirModal: () => Promise.resolve(),
  cerrarModal: () => Promise.resolve(),
  cambiarModal: () => Promise.resolve(),
  cerrarModalesInmediato: () => {}
};

export function inicializarEstadoGlobal(datosPrueba = {}) {
  Object.assign(datosApp, datosPrueba);
  nodosBase.telefono = document.getElementById('pr-telefono');
  nodosBase.vistas = document.getElementById('pr-vistas');
  nodosBase.capas = document.getElementById('pr-capas');
  nodosBase.dock = document.getElementById('pr-dock');
  nodosBase.barraEstado = document.getElementById('pr-estado');
  nodosBase.avisos = document.getElementById('pr-avisos');
  nodosBase.carga = document.getElementById('pr-carga');
  nodosBase.marco = document.getElementById('pr-marco');
  nodosBase.indice = document.getElementById('pr-indice');

  if (datosApp.pistas[estadoApp.actual]) {
    estadoApp.total = datosApp.pistas[estadoApp.actual].seg;
  }
}

export function obtenerNodosBase() {
  return nodosBase;
}

export function reiniciarEstadoApp(plan = 'gratuito', menor = false) {
  const temaActual = estadoApp.temaElegido;
  // mutamos el mismo objeto para no romper las referencias importadas en otros modulos
  Object.keys(estadoApp).forEach((clave) => {
    delete estadoApp[clave];
  });
  Object.assign(estadoApp, crearEstadoInicial(plan));
  estadoApp.menor = menor;
  estadoApp.temaElegido = temaActual;
  if (datosApp.pistas['eco-3']) {
    estadoApp.total = datosApp.pistas['eco-3'].seg;
  }
}

export function registrarHidratadorVista(hidratador) {
  hidratadoresVista.push(hidratador);
}

export function ejecutarHidratadoresVista(raiz) {
  hidratadoresVista.forEach((hidratador) => {
    try {
      hidratador(raiz);
    } catch (error) {
      console.error('Error en hidratador de la vista:', raiz.dataset.ruta, error);
    }
  });
}

export function registrarAcciones(mapaAcciones) {
  Object.assign(accionesRegistradas, mapaAcciones);
}

export function tieneAccion(nombre) {
  return Boolean(accionesRegistradas[nombre]);
}

export function ejecutarAccion(nombre, elemento, evento) {
  if (accionesRegistradas[nombre]) accionesRegistradas[nombre](elemento, evento);
}

export function registrarControladorModales(controlador) {
  controladorModales = { ...controladorModales, ...controlador };
}

export function obtenerControladorModales() {
  return controladorModales;
}

export function registrarObservadorEntrada(manejador) {
  observadoresEntrada.push(manejador);
}

export function ejecutarObservadoresEntrada(evento) {
  observadoresEntrada.forEach((manejador) => manejador(evento));
}

export function registrarObservadorTeclado(manejador) {
  observadoresTeclado.push(manejador);
}

export function ejecutarObservadoresTeclado(evento) {
  return observadoresTeclado.some((manejador) => Boolean(manejador(evento)));
}

export function registrarCicloRutaDirecta(ciclo) {
  ciclosRutaDirecta.push(ciclo);
}

export function ejecutarAntesRutaDirecta() {
  ciclosRutaDirecta.forEach((ciclo) => {
    if (ciclo.antes) ciclo.antes();
  });
}

export function ejecutarDespuesRutaDirecta(nombreRuta, modoBase) {
  ciclosRutaDirecta.forEach((ciclo) => {
    if (ciclo.despues) ciclo.despues(nombreRuta, modoBase);
  });
}
