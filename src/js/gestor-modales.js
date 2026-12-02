import {
  animarElemento, buscarElemento, buscarTodos, clonarPlantilla, crearNodoHtml, mostrarAviso, obtenerRaizVista,
  obtenerUltimoNodoTexto, ponerIcono, soltarAnimaciones
} from '../utils/dom-animaciones.js';
import {
  actualizarContadorTexto, ejecutarConEspera, elegirOpcion, marcarZonasInteractivas, plegarElemento,
  seleccionarPestana
} from '../utils/controles-interfaz.js';
import { datosApp, estadoApp, nodosBase, registrarAcciones, registrarControladorModales } from './estado-global.js';
import { bloquearFondo, irAVista, prepararNodoRaiz, vistaSuperior, volverAtras } from './navegacion-vistas.js';
import { alternarPista, avatarSerie, notificarCambio, tituloPista, tituloSerie } from './reproductor-audio.js';
import { ponerMiResena, totalResenas } from './cuenta-perfil.js';

const preparadores = [];

export function registrarPreparadorModal(patron, preparar) {
  preparadores.push({ patron, preparar });
}

function coincidePatron(patron, nombre) {
  if (patron instanceof RegExp) return patron.test(nombre);
  return Array.isArray(patron) ? patron.includes(nombre) : patron === nombre;
}

function capaSuperior() {
  return estadoApp.capas[estadoApp.capas.length - 1];
}

function panelDe(capa) {
  return buscarElemento('.rm-hoja, .rm-lamina', capa);
}

function crearModal(nombre) {
  const definicion = datosApp.capas[nombre];
  const idPlantilla = definicion.v ? definicion.v[estadoApp.plan] : definicion.t;
  const capa = clonarPlantilla(`pr-c-${idPlantilla}`);
  capa.dataset.capaNombre = nombre;
  capa.dataset.plantilla = idPlantilla;
  prepararNodoRaiz(capa);
  preparadores.forEach(({ patron, preparar }) => {
    if (coincidePatron(patron, nombre)) preparar(capa, estadoApp.origen, nombre);
  });
  marcarZonasInteractivas(capa);
  const velo = buscarElemento('.rm-velo', capa);
  if (velo) {
    velo.addEventListener('click', () => {
      if (capaSuperior() === capa) cerrarModal();
    });
  }
  return capa;
}

export async function abrirModal(nombre) {
  if (estadoApp.abriendo) return undefined;
  estadoApp.abriendo = true;
  try {
    const capa = crearModal(nombre);
    nodosBase.capas.appendChild(capa);
    estadoApp.capas.push(capa);
    bloquearFondo();
    const panel = panelDe(capa);
    const desdeArriba = panel.classList.contains('rm-lamina');
    const velo = buscarElemento('.rm-velo', capa);
    animarElemento(velo, [{ opacity: 0 }, { opacity: 1 }], 300);
    await animarElemento(
      panel,
      [{ transform: desdeArriba ? 'translateY(-100%)' : 'translateY(100%)' }, { transform: 'translateY(0)' }],
      desdeArriba ? 450 : 420
    );
    soltarAnimaciones(panel);
    soltarAnimaciones(velo);
    return capa;
  } finally {
    estadoApp.abriendo = false;
  }
}

export async function cerrarModal() {
  const capa = estadoApp.capas.pop();
  if (!capa) return;
  capa.style.pointerEvents = 'none';
  bloquearFondo();
  const panel = panelDe(capa);
  const haciaArriba = panel.classList.contains('rm-lamina');
  await Promise.all([
    animarElemento(buscarElemento('.rm-velo', capa), [{ opacity: 1 }, { opacity: 0 }], 300),
    animarElemento(
      panel,
      [{ transform: 'translateY(0)' }, { transform: haciaArriba ? 'translateY(-100%)' : 'translateY(100%)' }],
      haciaArriba ? 450 : 420
    )
  ]);
  capa.remove();
}

export async function cambiarModal(nombre) {
  const vieja = estadoApp.capas.pop();
  if (!vieja) return abrirModal(nombre);
  estadoApp.capaAnterior = vieja.dataset.capaNombre;
  const nueva = crearModal(nombre);
  nodosBase.capas.insertBefore(nueva, vieja);
  estadoApp.capas.push(nueva);
  const veloViejo = buscarElemento('.rm-velo', vieja);
  if (veloViejo) veloViejo.style.visibility = 'hidden';
  vieja.style.pointerEvents = 'none';
  await Promise.all([
    animarElemento(panelDe(nueva), [{ opacity: 0 }, { opacity: 1 }], 250),
    animarElemento(panelDe(vieja), [{ opacity: 1 }, { opacity: 0 }], 200)
  ]);
  soltarAnimaciones(panelDe(nueva));
  vieja.remove();
  return nueva;
}

export function cerrarModalesInmediato() {
  estadoApp.capas.forEach((capa) => capa.remove());
  estadoApp.capas = [];
  bloquearFondo();
}

function prepararEdadMenor(capa) {
  if (!estadoApp.pais) return;
  const texto = buscarElemento('.rm-hoja__texto', capa);
  if (!texto) return;
  texto.textContent = `En ${estadoApp.pais.nombre}, la mayoría de edad legal es de ${estadoApp.pais.edad} años. Podrás escuchar el contenido explícito cuando la cumplas.`;
}

function prepararEdadPais(capa) {
  if (!estadoApp.pais) return;
  buscarTodos('[role="radio"]', capa).forEach((opcion) => {
    if (buscarElemento('.cuerpo-fuerte', opcion).textContent.trim() === estadoApp.pais.nombre) elegirOpcion(opcion);
  });
}

function elegirFecha(selector) {
  const nombre = buscarElemento('.rm-selector__nombre', selector).textContent.trim();
  const valor = { Día: '14', Mes: 'Mayo', Año: estadoApp.menor ? '2011' : '1998' }[nombre];
  buscarElemento('.rm-selector__fila .cuerpo-fuerte', selector).textContent = valor;
  selector.dataset.valor = valor;
  estadoApp.fecha[nombre] = valor;
}

function confirmarPais(boton) {
  const opcion = buscarElemento('[role="radio"][aria-checked="true"]', obtenerRaizVista(boton));
  if (opcion) {
    const pie = buscarElemento('.pie', opcion);
    const edad = (/(\d+)/.exec((pie && pie.textContent) || '') || [0, '18'])[1];
    estadoApp.pais = { nombre: buscarElemento('.cuerpo-fuerte', opcion).textContent.trim(), edad };
  }
  cambiarModal('edad-verificar');
}

function contarSinLeer(capa) {
  const cantidad = buscarTodos('.rm-notif--nueva', capa).length;
  const resumen = buscarElemento('.rm-lamina__resumen .metadato', capa);
  if (resumen) resumen.textContent = `${cantidad} sin leer`;
  const cuenta = buscarElemento('.rm-pestana__cuenta', capa);
  if (cuenta) {
    cuenta.textContent = String(cantidad);
    cuenta.hidden = cantidad === 0;
  }
}

function marcarTodasLeidas(boton) {
  const capa = obtenerRaizVista(boton);
  buscarTodos('.rm-notif--nueva', capa).forEach((notif) => notif.classList.remove('rm-notif--nueva'));
  buscarTodos('.rm-notif__punto', capa).forEach((punto) => punto.remove());
  contarSinLeer(capa);
  mostrarAviso('Todo marcado como leído');
}

function filtrarNotificaciones(boton) {
  seleccionarPestana(boton);
  const filtro = boton.dataset.filtro;
  const capa = obtenerRaizVista(boton);
  buscarTodos('.rm-lista > li', capa).forEach((item) => {
    const esNueva = item.matches('.rm-notif--nueva') || Boolean(buscarElemento('.rm-notif--nueva', item));
    item.hidden = (filtro === 'no-leidas' && !esNueva) || (filtro === 'episodios' && item.dataset.tipo !== 'episodio');
  });
  buscarTodos('.rm-grupo', capa).forEach((grupo) => {
    grupo.hidden = !buscarTodos('.rm-lista > li', grupo).some((item) => !item.hidden);
  });
}

function alternarLeida(boton) {
  const item = boton.closest('li');
  const notif = buscarElemento('.rm-notif', item);
  const nueva = !notif.classList.contains('rm-notif--nueva');
  notif.classList.toggle('rm-notif--nueva', nueva);
  const punto = buscarElemento('.rm-notif__punto', notif);
  if (nueva && !punto) {
    notif.insertAdjacentHTML('beforeend', '<span class="rm-notif__punto"><span class="rm-oculto">Sin leer</span></span>');
  }
  if (!nueva && punto) punto.remove();
  const texto = obtenerUltimoNodoTexto(boton);
  if (texto) texto.nodeValue = nueva ? 'Leída' : 'No leída';
  ponerIcono(boton, nueva ? 'mail-open' : 'mail');
  contarSinLeer(obtenerRaizVista(boton));
}

function eliminarNotificacion(boton) {
  const item = boton.closest('li');
  const capa = obtenerRaizVista(boton);
  const grupo = item.closest('.rm-grupo');
  plegarElemento(item).then(() => {
    contarSinLeer(capa);
    if (grupo && !buscarElemento('.rm-lista > li', grupo)) plegarElemento(grupo);
  });
}

function llenarHojaCapitulo(capa) {
  const texto = buscarElemento('.rm-hoja__texto', capa);
  const serie = datosApp.pistas[estadoApp.actual].serie;
  if (texto) texto.textContent = `${tituloPista(estadoApp.actual)} · ${tituloSerie(serie)}`;
}

function prepararMenuCapitulo(capa) {
  const pista = datosApp.pistas[estadoApp.actual];
  const serie = datosApp.series[pista.serie];
  const portada = buscarElemento('.rm-hoja__cabecera img', capa);
  if (portada) portada.setAttribute('src', serie.portada);
  buscarElemento('.rm-hoja__cabecera-texto .cuerpo-fuerte', capa).textContent = tituloPista(estadoApp.actual);
  buscarElemento('.rm-hoja__cabecera-texto .pie', capa).textContent = `${tituloSerie(pista.serie)} · ${pista.marcador}`;
  const [irSerie, irPerfil] = buscarTodos('.rm-menu__opcion[data-accion="menu-ir"]', capa);
  if (irSerie) irSerie.dataset.n = serie.ficha;
  if (!irPerfil) return;
  irPerfil.dataset.n = serie.perfil;
  const avatar = buscarElemento('.rm-avatar', irPerfil);
  if (avatar) avatar.replaceWith(crearNodoHtml(avatarSerie(serie, 'm')));
  buscarElemento('.rm-menu__texto .pie', irPerfil).textContent = serie.creador;
}

function prepararCalificar(capa) {
  llenarHojaCapitulo(capa);
  if (estadoApp.actual === 'eco-3') return;
  const campo = buscarElemento('textarea', capa);
  if (campo) {
    campo.value = '';
    campo.placeholder = 'Cuenta qué te pareció este episodio';
    actualizarContadorTexto(campo);
  }
  buscarTodos('.rm-calificar__estrella', capa).forEach((estrella) => {
    estrella.classList.remove('rm-calificar__estrella--llena');
    estrella.setAttribute('aria-checked', 'false');
  });
}

function prepararEdadVerificar(capa) {
  const pendiente = estadoApp.pendiente && datosApp.pistas[estadoApp.pendiente];
  const cabecera = buscarElemento('.rm-hoja__cabecera-texto .pie', capa);
  if (pendiente && cabecera) cabecera.textContent = `${tituloPista(estadoApp.pendiente)} · ${tituloSerie(pendiente.serie)}`;
  buscarTodos('.rm-selectores .rm-selector', capa).forEach((selector) => {
    const valor = estadoApp.fecha[buscarElemento('.rm-selector__nombre', selector).textContent.trim()];
    if (!valor) return;
    buscarElemento('.rm-selector__fila .cuerpo-fuerte', selector).textContent = valor;
    selector.dataset.valor = valor;
  });
  const selectorPais = estadoApp.pais && buscarElemento('.rm-selector--simple', capa);
  if (!selectorPais) return;
  buscarElemento('.rm-selector__fila .cuerpo-fuerte', selectorPais).textContent = estadoApp.pais.nombre;
  const nota = selectorPais.nextElementSibling;
  if (nota && nota.matches('p.pie')) nota.textContent = `Mayoría de edad legal en ${estadoApp.pais.nombre}: ${estadoApp.pais.edad} años`;
}

function prepararDesvincular(capa, origen) {
  if (!origen || origen.dataset.proveedor !== 'apple') return;
  buscarTodos('.rm-hoja__titulo, .rm-hoja__texto', capa).forEach((nodo) => {
    nodo.textContent = nodo.textContent.replace(/Google/g, 'Apple');
  });
}

function verificarEdad(boton) {
  const capa = obtenerRaizVista(boton);
  if (buscarTodos('.rm-selectores .rm-selector', capa).some((selector) => !selector.dataset.valor)) {
    mostrarAviso('Completa tu fecha de nacimiento');
    return;
  }
  ejecutarConEspera(boton, 900).then(() => {
    if (estadoApp.menor) {
      estadoApp.edadIntento = true;
      cambiarModal('edad-menor');
      return;
    }
    estadoApp.edadOk = true;
    cerrarModal();
    mostrarAviso('Edad verificada');
    if (estadoApp.pendiente) {
      alternarPista(estadoApp.pendiente);
      estadoApp.pendiente = null;
    }
  });
}

function reportarProblema(boton) {
  if (!buscarElemento('[role="radio"][aria-checked="true"]', obtenerRaizVista(boton))) {
    mostrarAviso('Elige un motivo');
    return;
  }
  cerrarModal();
  mostrarAviso('Reporte enviado');
}

function elegirEstrella(boton) {
  const estrellas = buscarTodos('.rm-calificar__estrella', boton.parentElement);
  const elegida = estrellas.indexOf(boton);
  estrellas.forEach((estrella, indice) => {
    estrella.classList.toggle('rm-calificar__estrella--llena', indice <= elegida);
    estrella.setAttribute('aria-checked', String(indice === elegida));
  });
}

async function irDesdeMenu(opcion) {
  const destino = opcion.dataset.n;
  cerrarModal();
  const tope = vistaSuperior();
  if (tope && /^reproductor/.test(tope.dataset.ruta)) await volverAtras();
  irAVista(destino);
}

function publicarResena(boton) {
  const capa = obtenerRaizVista(boton);
  const estrellas = buscarTodos('.rm-calificar__estrella--llena', capa).length;
  const campo = buscarElemento('textarea', capa);
  const texto = campo ? campo.value.trim() : '';
  if (!estrellas || !texto) {
    mostrarAviso(estrellas ? 'Escribe tu reseña' : 'Elige de 1 a 5 estrellas');
    return;
  }
  const clave = datosApp.pistas[estadoApp.actual].serie;
  estadoApp.misResenas[clave] = { n: estrellas, texto };
  cerrarModal();
  buscarTodos('[data-ahora="resenas-lista"]', nodosBase.telefono).forEach((lista) => {
    if ((lista.dataset.serie || 'eco') === clave) ponerMiResena(lista, clave);
  });
  buscarTodos('[data-ahora="resenas"]', nodosBase.telefono).forEach((nodo) => {
    nodo.textContent = `Reseñas · ${totalResenas(clave)}`;
  });
  mostrarAviso('Reseña publicada');
  notificarCambio();
}

export function inicializarGestorModales() {
  registrarControladorModales({ abrirModal, cerrarModal, cambiarModal, cerrarModalesInmediato });

  registrarPreparadorModal('edad-menor', prepararEdadMenor);
  registrarPreparadorModal('edad-pais', prepararEdadPais);
  registrarPreparadorModal('notificaciones', contarSinLeer);
  registrarPreparadorModal('reproductor-menu', prepararMenuCapitulo);
  registrarPreparadorModal('reproductor-reportar', llenarHojaCapitulo);
  registrarPreparadorModal('reproductor-calificar', prepararCalificar);
  registrarPreparadorModal('edad-verificar', prepararEdadVerificar);
  registrarPreparadorModal('ajustes-desvincular', prepararDesvincular);

  registrarAcciones({
    fecha: elegirFecha,
    'pais-listo': confirmarPais,
    'marcar-leidas': marcarTodasLeidas,
    'filtro-notif': filtrarNotificaciones,
    'notif-no-leida': alternarLeida,
    'notif-eliminar': eliminarNotificacion,
    'verificar-edad': verificarEdad,
    reportar: reportarProblema,
    estrella: elegirEstrella,
    'menu-ir': irDesdeMenu,
    'publicar-resena': publicarResena
  });
}
