import {
  animarElemento, buscarElemento, buscarTodos, crearNodoHtml, limitarValor, movimientoReducido,
  mostrarAviso, obtenerRaizVista, obtenerUltimoNodoTexto
} from '../utils/dom-animaciones.js';
import { ejecutarConEspera, elegirOpcion, marcarControl, marcarZonasInteractivas } from '../utils/controles-interfaz.js';
import { escaparHtml, generarEstrellasHtml } from '../utils/formato-fechas.js';
import {
  datosApp, estadoApp, etiquetasPlan, nodosBase, obtenerControladorModales, registrarAcciones,
  registrarCicloRutaDirecta, registrarHidratadorVista
} from './estado-global.js';
import {
  actualizarBarraEstado, cambiarRaiz, crearVista, definicionRuta, ordenarPila, plantillaDeRuta,
  reemplazarVista, vistaSuperior, volverAtras
} from './navegacion-vistas.js';
import { registrarPintorAhora } from './reproductor-audio.js';

const iconoChispa = '<svg class="rm-icono rm-marca-creador__icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/></svg>';
const clasesMarca = ['gratuito', 'oyente', 'total', 'brillo'].map((sufijo) => `rm-marca-creador--${sufijo}`);
const consultaOscuro = window.matchMedia('(prefers-color-scheme: dark)');
let relojBrillo = null;

let resenasEco = '';

export function totalResenas(clave) {
  return datosApp.series[clave].resenas + (estadoApp.misResenas[clave] ? 1 : 0);
}

function articuloResena(resena) {
  return `<article class="rm-resena"><div class="rm-resena__cabecera"><span aria-hidden="true" class="rm-avatar rm-avatar--m rm-avatar--img"><img alt="" src="${resena.foto}"></span>` +
    `<span class="rm-resena__quien"><span class="cuerpo-fuerte">${escaparHtml(resena.nombre)}</span><span class="pie">${resena.cuando}</span></span>${generarEstrellasHtml(resena.n)}</div>` +
    `<p class="rm-resena__texto cuerpo">${escaparHtml(resena.texto)}</p></article>`;
}

export function ponerMiResena(contenedor, clave) {
  buscarTodos('.rm-resena--mia', contenedor).forEach((articulo) => articulo.remove());
  const cuantas = buscarElemento('.rm-resumen-resenas__nota .pie', contenedor);
  if (cuantas) cuantas.textContent = `${totalResenas(clave)} reseñas`;
  const resena = estadoApp.misResenas[clave];
  if (!resena) return;
  const articulo = crearNodoHtml(
    `<article class="rm-resena rm-resena--mia"><div class="rm-resena__cabecera"><span aria-hidden="true" class="rm-avatar rm-avatar--m rm-avatar--img"><img alt="" data-avatar-propio="" src="${estadoApp.foto || 'img/retrato-21.webp'}"></span>` +
    `<span class="rm-resena__quien"><span class="cuerpo-fuerte">Tú</span><span class="pie">Ahora</span></span>${generarEstrellasHtml(resena.n)}</div>` +
    `<p class="rm-resena__texto cuerpo">${escaparHtml(resena.texto)}</p></article>`
  );
  const resumen = buscarElemento('.rm-resumen-resenas', contenedor);
  if (resumen) resumen.after(articulo);
  else contenedor.prepend(articulo);
}

function pintarResenasAhora(contenedor, { pista, serie }) {
  const clave = pista.serie;
  if (!contenedor.dataset.serie) contenedor.dataset.serie = 'eco';
  if (contenedor.dataset.serie !== clave) {
    contenedor.dataset.serie = clave;
    if (clave === 'eco') {
      contenedor.innerHTML = resenasEco;
    } else {
      const numero = buscarElemento('.rm-resumen-resenas__nota .rm-numero', contenedor);
      const cuantas = buscarElemento('.rm-resumen-resenas__nota .pie', contenedor);
      const estrellas = buscarElemento('.rm-resumen-resenas__texto .rm-estrellas', contenedor);
      if (numero) numero.textContent = serie.valor;
      if (cuantas) cuantas.textContent = `${serie.resenas} reseñas`;
      if (estrellas) estrellas.replaceWith(crearNodoHtml(generarEstrellasHtml(serie.valor)));
      buscarTodos('article.rm-resena', contenedor).forEach((articulo) => articulo.remove());
      (datosApp.resenas[clave] || []).forEach((resena) => contenedor.appendChild(crearNodoHtml(articuloResena(resena))));
    }
    marcarZonasInteractivas(contenedor);
  }
  ponerMiResena(contenedor, clave);
}

function alternarUtil(boton) {
  const activo = boton.getAttribute('aria-pressed') !== 'true';
  boton.setAttribute('aria-pressed', String(activo));
  const texto = obtenerUltimoNodoTexto(boton);
  if (texto) texto.nodeValue = activo ? 'Útil' : 'Marcar útil';
}

export function aplicarPlan(raiz) {
  buscarTodos('.rm-marca-creador', raiz).forEach((marca) => {
    marca.classList.remove(...clasesMarca);
    marca.classList.add(`rm-marca-creador--${estadoApp.plan}`);
    if (!buscarElemento('.rm-marca-creador__texto', marca)) {
      const texto = document.createElement('span');
      texto.className = 'rm-marca-creador__texto';
      texto.textContent = 'Creador';
      buscarTodos('.rm-marca-creador__icono', marca).forEach((icono) => icono.remove());
      marca.textContent = '';
      marca.appendChild(texto);
    }
    const icono = buscarElemento('.rm-marca-creador__icono', marca);
    if (estadoApp.plan === 'total' && !icono) marca.insertAdjacentHTML('afterbegin', iconoChispa);
    else if (estadoApp.plan !== 'total' && icono) icono.remove();
  });
  buscarTodos('.rm-cuenta span', raiz).forEach((etiqueta) => {
    if (/^(Plan Gratuito|Premium Oyente|Premium Total)$/.test(etiqueta.textContent.trim())) {
      etiqueta.textContent = etiquetasPlan[estadoApp.plan];
    }
  });
}

export function brilloCreador(espera) {
  clearTimeout(relojBrillo);
  if (movimientoReducido.matches || estadoApp.plan !== 'total') return;
  relojBrillo = setTimeout(() => {
    const base = estadoApp.pila[0];
    if (!base || definicionRuta(base.dataset.ruta).modo !== 'creador') return;
    buscarTodos('.rm-marca-creador', vistaSuperior() || base).forEach((marca) => {
      clearTimeout(marca.finBrillo);
      marca.classList.remove('rm-marca-creador--brillo');
      void marca.offsetWidth;
      marca.classList.add('rm-marca-creador--brillo');
      marca.finBrillo = setTimeout(() => marca.classList.remove('rm-marca-creador--brillo'), 1600);
    });
  }, espera);
}

export function ponerPlan(plan) {
  if (plan === estadoApp.plan) return;
  estadoApp.plan = plan;
  nodosBase.telefono.dataset.plan = plan;
  buscarTodos('#pr-planes [data-plan]').forEach((boton) => {
    boton.setAttribute('aria-checked', String(boton.dataset.plan === plan));
  });
  obtenerControladorModales().cerrarModalesInmediato();
  estadoApp.pila.forEach((vista, indice) => {
    if (plantillaDeRuta(definicionRuta(vista.dataset.ruta)) === vista.dataset.plantilla) {
      aplicarPlan(vista);
      return;
    }
    const nueva = crearVista(vista.dataset.ruta);
    ['transform', 'opacity', 'visibility', 'zIndex'].forEach((propiedad) => {
      nueva.style[propiedad] = vista.style[propiedad];
    });
    nueva.dataset.mov = vista.dataset.mov;
    const scroll = vista.scrollTop;
    nodosBase.vistas.replaceChild(nueva, vista);
    estadoApp.pila[indice] = nueva;
    nueva.scrollTop = scroll;
  });
  aplicarPlan(nodosBase.dock);
  ordenarPila();
  actualizarBarraEstado();
  brilloCreador(120);
}

export function cancelarSplash() {
  clearTimeout(estadoApp.splash);
  estadoApp.splash = null;
}

function programarSplash() {
  cancelarSplash();
  const vista = vistaSuperior();
  const emblema = vista && !movimientoReducido.matches && buscarElemento('.rm-splash', vista);
  if (emblema) {
    animarElemento(emblema.firstElementChild, [{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'scale(1)' }], 1000, { delay: 60 });
    if (emblema.lastElementChild) {
      animarElemento(emblema.lastElementChild, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], 800, { delay: 310 });
    }
  }
  estadoApp.splash = setTimeout(() => {
    const tope = vistaSuperior();
    if (tope && tope.dataset.ruta === 'splash') cambiarRaiz('acceso', { dur: 500 });
  }, 2400);
}

function aplicarTema() {
  const { telefono } = nodosBase;
  const elegido = estadoApp.temaElegido;
  telefono.dataset.theme = elegido === 'auto' ? (consultaOscuro.matches ? 'oscuro' : 'claro') : elegido;
  buscarTodos('#pr-temas [data-tema]').forEach((boton) => {
    boton.setAttribute('aria-checked', String(boton.dataset.tema === elegido));
  });
  buscarTodos('[data-accion="tema"]', telefono).forEach((boton) => marcarControl(boton, boton.dataset.n === elegido));
}

function ponerTema(tema) {
  estadoApp.temaElegido = tema;
  aplicarTema();
}

export function inicializarTema() {
  consultaOscuro.addEventListener('change', () => {
    if (estadoApp.temaElegido === 'auto') aplicarTema();
  });
  buscarTodos('#pr-temas [data-tema]').forEach((boton) => {
    boton.addEventListener('click', () => ponerTema(boton.dataset.tema));
  });
  aplicarTema();
}

function pintarVinculo(fila, vinculada) {
  const proveedor = fila.dataset.proveedor;
  const detalle = buscarElemento('.rm-fila-ajuste__texto .metadato', fila);
  if (detalle) {
    const texto = proveedor === 'google' ? 'Vinculada · alex.rivera@gmail.com' : 'Vinculada · Correo oculto con Apple';
    detalle.textContent = vinculada ? texto : 'No vinculada';
  }
  const boton = buscarElemento('.rm-fila-ajuste__fin button.rm-boton', fila);
  if (!boton) return;
  boton.textContent = vinculada ? 'Desvincular' : 'Vincular';
  if (vinculada) {
    delete boton.dataset.accion;
    boton.dataset.capa = 'ajustes-desvincular';
  } else {
    delete boton.dataset.capa;
    boton.dataset.accion = 'vincular';
  }
  boton.dataset.proveedor = proveedor;
}

function repintarVinculos(proveedor, vinculada) {
  buscarTodos(`.rm-fila-ajuste[data-proveedor="${proveedor}"]`, nodosBase.telefono).forEach((fila) => {
    pintarVinculo(fila, vinculada);
    marcarZonasInteractivas(fila);
  });
}

function ponerFotoSubida(vista, marcarla) {
  const subir = buscarElemento('.rm-avatar-opcion--subir', vista);
  if (!subir) return;
  let opcion = buscarElemento('.rm-avatar-opcion[data-foto-propia]', vista);
  if (!opcion) {
    opcion = crearNodoHtml(`<button aria-checked="false" aria-label="Tu foto" class="rm-avatar-opcion" data-foto-propia="" role="radio" type="button"><img alt="" src="${datosApp.fotoPropia}"></button>`);
    subir.after(opcion);
  }
  if (marcarla) elegirOpcion(opcion);
  marcarZonasInteractivas(vista);
}

function pintarAvatarPropio(raiz) {
  if (estadoApp.foto) {
    buscarTodos('img[data-avatar-propio]', raiz).forEach((imagen) => imagen.setAttribute('src', estadoApp.foto));
  }
  if (estadoApp.fotoSubida && raiz.dataset && raiz.dataset.ruta === 'avatar') {
    ponerFotoSubida(raiz, estadoApp.foto === datosApp.fotoPropia);
  }
}

function pintarZoomFoto(vista, deslizador, valor) {
  const porcentaje = `${(((valor - 100) / 200) * 100).toFixed(1)}%`;
  const relleno = buscarElemento('.rm-deslizador__valor', deslizador);
  const pulgar = buscarElemento('.rm-deslizador__pulgar', deslizador);
  if (relleno) relleno.style.width = porcentaje;
  if (pulgar) pulgar.style.left = porcentaje;
  deslizador.setAttribute('aria-valuenow', String(valor));
  deslizador.setAttribute('aria-valuetext', `${valor} %`);
  buscarTodos('.rm-recorte__imagen, .rm-recorte__vista img', vista).forEach((imagen) => {
    imagen.style.transform = `scale(${(valor / 140).toFixed(3)})`;
  });
}

function hidratarCuenta(raiz) {
  aplicarPlan(raiz);
  buscarTodos('[data-accion="tema"]', raiz).forEach((boton) => marcarControl(boton, boton.dataset.n === estadoApp.temaElegido));
  buscarTodos('.rm-fila-ajuste[data-proveedor]', raiz).forEach((fila) => {
    if (fila.dataset.proveedor in estadoApp.vinculos) pintarVinculo(fila, estadoApp.vinculos[fila.dataset.proveedor]);
  });
  pintarAvatarPropio(raiz);
}

function confirmarAvatar(boton) {
  const marcada = buscarElemento('.rm-avatar-opcion[aria-checked="true"] img', obtenerRaizVista(boton));
  if (marcada) {
    estadoApp.foto = marcada.getAttribute('src');
    buscarTodos('img[data-avatar-propio]', nodosBase.telefono).forEach((imagen) => imagen.setAttribute('src', estadoApp.foto));
  }
  if (estadoApp.pila.some((vista) => vista.dataset.ruta === 'crear-perfil')) cambiarRaiz('inicio');
  else volverAtras();
}

function usarFotoSubida() {
  estadoApp.fotoSubida = true;
  const vistaAvatar = estadoApp.pila.find((vista) => vista.dataset.ruta === 'avatar');
  if (vistaAvatar) ponerFotoSubida(vistaAvatar, true);
  volverAtras().then(() => mostrarAviso('Toca «Confirmar» para usar tu foto'));
}

function acercarFoto(deslizador, evento) {
  const caja = deslizador.getBoundingClientRect();
  const fraccion = limitarValor((evento.clientX - caja.left) / caja.width, 0, 1);
  pintarZoomFoto(obtenerRaizVista(deslizador), deslizador, Math.round((100 + fraccion * 200) / 10) * 10);
}

function guardarInformacion(boton) {
  const campos = buscarTodos('input.rm-campo__entrada', obtenerRaizVista(boton));
  if (campos[0] && !campos[0].value.trim()) {
    mostrarAviso('El nombre de perfil no puede estar vacío');
    return;
  }
  if (campos[1] && !campos[1].value.trim()) {
    mostrarAviso('El nombre de usuario no puede estar vacío');
    return;
  }
  reemplazarVista('informacion');
}

function vincularProveedor(boton) {
  const proveedor = boton.dataset.proveedor;
  ejecutarConEspera(boton, 1200).then(() => {
    estadoApp.vinculos[proveedor] = true;
    repintarVinculos(proveedor, true);
    mostrarAviso(proveedor === 'google' ? 'Cuenta de Google vinculada' : 'ID de Apple vinculado');
  });
}

function desvincularProveedor() {
  const proveedor = (estadoApp.origen && estadoApp.origen.dataset.proveedor) || 'google';
  obtenerControladorModales().cerrarModal();
  estadoApp.vinculos[proveedor] = false;
  repintarVinculos(proveedor, false);
  mostrarAviso(proveedor === 'google' ? 'Google desvinculado' : 'Apple desvinculado');
}

function enviarSoporte(boton) {
  const capa = obtenerRaizVista(boton);
  const correo = buscarElemento('input[type="email"]', capa);
  const mensaje = buscarElemento('textarea', capa);
  if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo.value.trim())) {
    mostrarAviso('Escribe un correo para poder responderte');
    return;
  }
  if (mensaje && !mensaje.value.trim()) {
    mostrarAviso('Cuéntanos qué pasó');
    return;
  }
  ejecutarConEspera(boton, 900).then(() => {
    if (!estadoApp.capas.includes(capa)) return;
    obtenerControladorModales().cerrarModal();
    mostrarAviso('Mensaje enviado. Te responderemos por correo');
  });
}

export function inicializarCuentaPerfil() {
  const plantillaResenas = document.getElementById('pr-v-reproductor-resenas');
  const listaEco = plantillaResenas && plantillaResenas.content.querySelector('[data-ahora="resenas-lista"]');
  resenasEco = listaEco ? listaEco.innerHTML : '';

  registrarHidratadorVista(hidratarCuenta);
  registrarPintorAhora('resenas', (el, { pista }) => { el.textContent = `Reseñas · ${totalResenas(pista.serie)}`; });
  registrarPintorAhora('resenas-lista', pintarResenasAhora);
  registrarCicloRutaDirecta({
    antes: cancelarSplash,
    despues: (nombreRuta, modoBase) => {
      if (nombreRuta === 'splash') programarSplash();
      if (modoBase === 'creador') brilloCreador(900);
    }
  });

  registrarAcciones({
    login: (boton) => ejecutarConEspera(boton, 900).then(() => cambiarRaiz('inicio')),
    'login-proveedor': (boton) => {
      buscarTodos('[data-accion="login-proveedor"], [data-accion="login"]', obtenerRaizVista(boton))
        .filter((otro) => otro !== boton)
        .forEach((otro) => otro.classList.add('pr-atenuado'));
      ejecutarConEspera(boton, 1200).then(() => cambiarRaiz('inicio'));
    },
    'cerrar-sesion': () => cambiarRaiz('acceso'),
    'eliminar-cuenta': () => cambiarRaiz('acceso'),
    'avatar-confirmar': confirmarAvatar,
    'elegir-otra': () => obtenerControladorModales().abrirModal('avatar-subir'),
    'usar-foto': usarFotoSubida,
    'zoom-foto': acercarFoto,
    'guardar-info': guardarInformacion,
    'elegir-plan': (boton) => {
      const plan = boton.dataset.planElegir;
      ponerPlan(plan);
      mostrarAviso(`¡Pronto podrás suscribirte a ${plan === 'oyente' ? 'Premium Oyente' : 'Premium Total'}!`);
    },
    vincular: vincularProveedor,
    desvincular: desvincularProveedor,
    'enviar-soporte': enviarSoporte,
    tema: (boton) => ponerTema(boton.dataset.n),
    util: alternarUtil
  });
}
