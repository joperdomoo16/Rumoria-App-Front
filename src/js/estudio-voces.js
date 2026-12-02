import { animarElemento, buscarElemento, buscarTodos, crearNodoHtml, movimientoReducido, mostrarAviso, obtenerRaizVista, ponerIcono } from '../utils/dom-animaciones.js';
import { actualizarContadorTexto, ejecutarConEspera, elegirOpcion, marcarZonasInteractivas, mostrarEstadoGenerando, plegarElemento, validarEnvioCapitulo } from '../utils/controles-interfaz.js';
import { recortarTexto } from '../utils/formato-fechas.js';
import { datosApp, estadoApp, nodosBase, registrarAcciones } from './estado-global.js';
import { crearVista, reemplazarVista, vistaSuperior, volverAtras } from './navegacion-vistas.js';
import { abrirModal, cambiarModal, cerrarModal, registrarPreparadorModal } from './gestor-modales.js';
import { esVoz, guardarPaso, nombreBloque, renumerarBloques } from './editor-multipista.js';

let relojArchivo = null;
const emociones = ['Neutral', 'Alegre', 'Triste', 'Enojado', 'Asustado', 'Susurrando', 'Sarcástico', 'Gritando'];
const claseVoz = /rm-voz--\d+/;
const lineasGuion = (raiz) => buscarTodos('li.rm-linea-guion', raiz);
const claseDe = (avatar) => (claseVoz.exec(avatar.className) || ['rm-voz--1'])[0];
function repartoDe(vista) {
  return buscarTodos('.rm-reparto button.rm-personaje:not(.rm-personaje--agregar)', vista).map((boton) => {
    const avatar = buscarElemento('.rm-voz-avatar', boton);
    return { nombre: buscarElemento('.pie-fuerte', boton).textContent.trim(), clase: claseDe(avatar), ini: avatar.textContent.trim(), boton };
  });
}
function personajeDeLinea(linea) {
  const avatar = buscarElemento('.rm-linea-guion__cabecera .rm-voz-avatar', linea);
  return {
    nombre: buscarElemento('.rm-linea-guion__cabecera .cuerpo-fuerte', linea).textContent.trim(),
    clase: claseDe(avatar),
    ini: avatar.textContent.trim()
  };
}
function ponerAvatar(avatar, personaje) {
  avatar.className = avatar.className.replace(claseVoz, personaje.clase); avatar.textContent = personaje.ini;
}
function ponerPersonajeEnLinea(linea, personaje) {
  ponerAvatar(buscarElemento('.rm-linea-guion__cabecera .rm-voz-avatar', linea), personaje); buscarElemento('.rm-linea-guion__cabecera .cuerpo-fuerte', linea).textContent = personaje.nombre;
}
function emocionDe(linea) {
  const emocion = buscarElemento('.rm-emocion', linea);
  return emocion ? emocion.textContent.trim() : 'Neutral';
}
function ponerEmocion(linea, nombre) {
  let emocion = buscarElemento('.rm-emocion', linea);
  if (nombre === 'Neutral') {
    if (emocion) emocion.remove();
    return;
  }
  if (!emocion) {
    emocion = crearNodoHtml('<span class="rm-emocion pie-fuerte"></span>'); buscarElemento('.rm-linea-guion__n', linea).before(emocion);
  }
  emocion.textContent = nombre;
}
function renumerarGuion(vista) {
  const lineas = lineasGuion(vista);
  lineas.forEach((linea, i) => {
    const n = i + 1;
    buscarElemento('.rm-linea-guion__n', linea).textContent = `Línea ${n}`;
    const opciones = buscarElemento('[data-accion="linea-opciones"]', linea);
    if (opciones) opciones.setAttribute('aria-label', `Opciones de la línea ${n}`);
    const area = buscarElemento('textarea', linea);
    if (area) area.setAttribute('aria-label', `Línea ${n}, ${personajeDeLinea(linea).nombre}`);
  });
  const cabecera = buscarTodos('.rm-seccion-form__cabecera .pie', vista).find((p) => /líneas?$/.test(p.textContent));
  if (cabecera) cabecera.textContent = lineas.length === 1 ? '1 línea' : `${lineas.length} líneas`;
}
function pintarHojaLinea(capa, linea) {
  const personaje = personajeDeLinea(linea);
  const hermanas = lineasGuion(linea.parentElement);
  const n = hermanas.indexOf(linea) + 1;
  const emocion = emocionDe(linea);
  const texto = (buscarElemento('textarea', linea) || {}).value || '';
  const avatar = buscarElemento('.rm-hoja__cabecera .rm-voz-avatar', capa);
  if (avatar) ponerAvatar(avatar, personaje);
  buscarElemento('.rm-hoja__cabecera-texto .cuerpo-fuerte', capa).textContent = `Línea ${n} · ${personaje.nombre}`;
  const resumen = texto ? `«${recortarTexto(texto, 28).replace(/…$/, '')}…»` : 'Línea vacía';
  buscarElemento('.rm-hoja__cabecera-texto .pie', capa).textContent = resumen + (emocion !== 'Neutral' ? ` · ${emocion}` : '');
  buscarTodos('.rm-menu__opcion', capa).forEach((opcion) => {
    const clave = opcion.dataset.n;
    const pie = buscarElemento('.rm-menu__texto .pie', opcion);
    if (clave === 'cambiar' && pie) pie.textContent = `Ahora la dice ${personaje.nombre}`;
    if (clave === 'emocion' && pie) pie.textContent = emocion;
    if (clave !== 'subir' && clave !== 'bajar') return;
    const extremo = clave === 'subir' ? hermanas[0] === linea : hermanas[hermanas.length - 1] === linea;
    if (extremo) {
      opcion.setAttribute('aria-disabled', 'true'); opcion.dataset.aviso = clave === 'subir' ? 'Ya es la primera línea' : 'Ya es la última línea';
    } else {
      opcion.removeAttribute('aria-disabled');
      delete opcion.dataset.aviso;
    }
  });
  marcarZonasInteractivas(capa);
}
function lineaNueva(vista, personaje) {
  const copia = buscarElemento('li.rm-linea-guion', vista).cloneNode(true);
  ponerPersonajeEnLinea(copia, personaje); ponerEmocion(copia, 'Neutral');
  const area = buscarElemento('textarea', copia);
  area.value = ''; area.textContent = ''; area.placeholder = `Escribe lo que dice ${personaje.nombre}`;
  return copia;
}
function claseLibre(vista) {
  const usadas = repartoDe(vista).map((personaje) => personaje.clase);
  for (let k = 1; k <= 7; k += 1) if (!usadas.includes(`rm-voz--${k}`)) return `rm-voz--${k}`;
  return 'rm-voz--1';
}
function insertarVozPropia(capa, voz, marcarla) {
  const grupo = buscarElemento('.rm-voces[role="radiogroup"]', capa);
  if (!grupo) return;
  const existe = buscarTodos('.rm-voz__texto .cuerpo-fuerte', grupo).some((s) => s.textContent.trim() === voz.nombre);
  if (!existe) {
    const fila = buscarElemento('.rm-voz', grupo).cloneNode(true);
    buscarElemento('.rm-voz__texto .cuerpo-fuerte', fila).textContent = voz.nombre; buscarElemento('.rm-voz__texto .pie', fila).textContent = 'Creada por ti';
    const muestra = buscarElemento('[data-accion="muestra-voz"]', fila);
    if (muestra) muestra.setAttribute('aria-label', `Escuchar una muestra de ${voz.nombre}`);
    grupo.insertBefore(fila, grupo.firstElementChild);
  }
  if (marcarla) {
    const boton = buscarTodos('.rm-voz__elegir', grupo).find((x) => buscarElemento('.cuerpo-fuerte', x).textContent.trim() === voz.nombre);
    if (boton) elegirOpcion(boton);
  }
  marcarZonasInteractivas(capa);
}
function prepararEliminarPersonaje(capa) {
  const nombre = estadoApp.personaje || 'Julián';
  const vista = vistaSuperior();
  let n = vista ? lineasGuion(vista).filter((linea) => personajeDeLinea(linea).nombre === nombre).length : 0;
  if (vista && !buscarElemento('li.rm-linea-guion', vista)) {
    n = buscarTodos('.rm-bloque', vista).filter((b) => esVoz(b) && (/ de (.+)$/.exec(nombreBloque(b)) || [])[1] === nombre).length;
  }
  buscarElemento('.rm-hoja__titulo', capa).textContent = `¿Eliminar a ${nombre}?`;
  buscarElemento('.rm-hoja__texto', capa).textContent = n
    ? `${nombre} tiene ${n}${n === 1 ? ' línea' : ' líneas'} en este capítulo. Si lo eliminas, también se borran.`
    : `${nombre} saldrá del reparto de la serie.`;
}
function prepararPersonajeNuevo(capa) {
  const vista = vistaSuperior();
  const avatar = buscarElemento('.rm-ficha-personaje .rm-voz-avatar', capa);
  if (avatar) avatar.textContent = String(vista ? repartoDe(vista).length + 1 : 3);
  const campo = buscarElemento('input', capa);
  if (campo && vista && repartoDe(vista).some((p) => p.nombre === campo.value.trim())) {
    campo.value = ''; actualizarContadorTexto(campo);
  }
}
function prepararEstudioVoces(capa, origen, nombre) {
  if (/total/.test(nombre)) estadoApp.vocesPropias.forEach((voz) => insertarVozPropia(capa, voz, estadoApp.vozNueva === voz.nombre));
  estadoApp.vozNueva = null;
  const personaje = origen && origen.closest && origen.closest('button.rm-personaje');
  if (!personaje || personaje.classList.contains('rm-personaje--agregar') || !personaje.dataset.personaje) return;
  const campo = buscarElemento('input', capa);
  const avatar = buscarElemento('.rm-ficha-personaje .rm-voz-avatar', capa);
  if (campo) {
    campo.value = personaje.dataset.personaje; actualizarContadorTexto(campo);
  }
  if (avatar) ponerAvatar(avatar, { clase: personaje.dataset.clase, ini: personaje.dataset.personaje.charAt(0) });
  buscarTodos('.rm-voz__elegir[role="radio"]', capa).forEach((radio) => {
    if (buscarElemento('.cuerpo-fuerte', radio).textContent.trim() === personaje.dataset.voz) elegirOpcion(radio);
  });
}
async function guardarEstudio(listo, texto) {
  const indice = estadoApp.pila.length - 2;
  const debajo = estadoApp.pila[indice];
  if (debajo && /^(subir-|mejora-listo)/.test(debajo.dataset.ruta)) {
    const nueva = crearVista(listo);
    ['transform', 'opacity', 'visibility', 'zIndex'].forEach((clave) => {
      nueva.style[clave] = debajo.style[clave];
    });
    nueva.inert = true; nueva.dataset.mov = debajo.dataset.mov; nodosBase.vistas.replaceChild(nueva, debajo); estadoApp.pila[indice] = nueva;
  }
  await volverAtras();
  mostrarAviso(texto);
}
function accionLinea(opcion) {
  const linea = estadoApp.linea;
  const capa = obtenerRaizVista(opcion);
  if (!linea || !linea.isConnected) {
    cerrarModal();
    return;
  }
  const vista = obtenerRaizVista(linea);
  const lista = linea.parentElement;
  const clave = opcion.dataset.n;
  if (clave === 'cambiar') {
    const reparto = repartoDe(vista);
    const i = reparto.findIndex((p) => p.nombre === personajeDeLinea(linea).nombre);
    const siguiente = reparto[(i + 1) % reparto.length];
    if (!siguiente || reparto.length < 2) {
      mostrarAviso('Agrega otro personaje al reparto para cambiarla');
      return;
    }
    ponerPersonajeEnLinea(linea, siguiente); renumerarGuion(vista); pintarHojaLinea(capa, linea);
  } else if (clave === 'emocion') {
    ponerEmocion(linea, emociones[(emociones.indexOf(emocionDe(linea)) + 1) % emociones.length]); pintarHojaLinea(capa, linea);
  } else if (clave === 'duplicar') {
    const copia = linea.cloneNode(true);
    buscarElemento('textarea', copia).value = buscarElemento('textarea', linea).value; linea.after(copia); renumerarGuion(vista); marcarZonasInteractivas(copia);
    cerrarModal(); mostrarAviso('Línea duplicada');
  } else if (clave === 'subir' || clave === 'bajar') {
    if (clave === 'subir' && linea.previousElementSibling) lista.insertBefore(linea, linea.previousElementSibling);
    if (clave === 'bajar' && linea.nextElementSibling) lista.insertBefore(linea.nextElementSibling, linea);
    renumerarGuion(vista); cerrarModal();
  } else if (clave === 'eliminar') {
    if (lineasGuion(vista).length < 2) {
      mostrarAviso('El guion necesita al menos una línea');
      return;
    }
    cerrarModal(); plegarElemento(linea).then(() => renumerarGuion(vista)); mostrarAviso('Línea eliminada');
  }
}
function agregarLinea(boton) {
  const vista = obtenerRaizVista(boton);
  const nombre = boton.textContent.replace(/^\s*\+\s*/, '').trim();
  const personaje = repartoDe(vista).find((p) => p.nombre === nombre);
  if (!personaje) return;
  const linea = lineaNueva(vista, personaje);
  buscarElemento('ol.rm-guion', vista).appendChild(linea); renumerarGuion(vista); marcarZonasInteractivas(linea);
  linea.scrollIntoView({ behavior: movimientoReducido.matches ? 'auto' : 'smooth', block: 'center' });
  const area = buscarElemento('textarea', linea);
  if (area) setTimeout(() => area.focus({ preventScroll: true }), 250);
}
function agregarPersonaje(boton) {
  const capa = obtenerRaizVista(boton);
  const vista = vistaSuperior();
  const campo = buscarElemento('input', capa);
  const nombre = campo ? campo.value.trim() : '';
  if (!nombre) return mostrarAviso('Escribe el nombre del personaje');
  if (!vista) return cerrarModal();
  const reparto = repartoDe(vista);
  if (reparto.some((p) => p.nombre.toLowerCase() === nombre.toLowerCase())) return mostrarAviso(`Ya hay un personaje llamado ${nombre}`);
  if (reparto.length >= 6) return mostrarAviso('Puedes tener hasta 6 personajes');
  const voz = ((buscarElemento('.rm-voz__elegir[aria-checked="true"] .cuerpo-fuerte', capa) || {}).textContent || 'Genérica 1').trim();
  const clase = claseLibre(vista);
  const agregar = buscarElemento('.rm-reparto .rm-personaje--agregar', vista);
  const modelo = reparto[0] && reparto[0].boton.closest('li');
  if (!agregar || !modelo) return cerrarModal();
  const fila = modelo.cloneNode(true);
  const boton2 = buscarElemento('button.rm-personaje', fila);
  ponerAvatar(buscarElemento('.rm-voz-avatar', boton2), { clase, ini: nombre.charAt(0).toUpperCase() }); buscarElemento('.pie-fuerte', boton2).textContent = nombre;
  buscarElemento('.pie', boton2).textContent = voz; boton2.setAttribute('aria-label', `${nombre}, voz ${voz}. Editar personaje`);
  Object.assign(boton2.dataset, { personaje: nombre, clase, voz }); agregar.closest('li').before(fila);
  const chips = buscarElemento('.rm-guion__agregar', vista);
  if (chips && chips.firstElementChild) {
    const chip = chips.firstElementChild.cloneNode(true);
    const punto = buscarElemento('.rm-voz-punto', chip);
    if (punto) punto.className = punto.className.replace(claseVoz, clase);
    chip.lastChild.nodeValue = `+ ${nombre}`; chips.appendChild(chip);
  }
  if (repartoDe(vista).length >= 6) agregar.closest('li').hidden = true;
  marcarZonasInteractivas(vista); cerrarModal(); mostrarAviso(`${nombre} se unió al reparto`);
}
function pedirEliminarPersonaje(boton) {
  const campo = buscarElemento('input', obtenerRaizVista(boton));
  const vista = vistaSuperior();
  estadoApp.personaje = campo ? campo.value.trim() : 'Julián';
  if (vista && repartoDe(vista).length < 2 && buscarElemento('.rm-reparto', vista)) {
    mostrarAviso('El reparto necesita al menos otro personaje');
    return;
  }
  cambiarModal('estudio-personaje-eliminar');
}
function eliminarPersonaje() {
  const nombre = estadoApp.personaje;
  const vista = vistaSuperior();
  cerrarModal();
  if (!vista || !nombre) return;
  if (buscarElemento('.rm-reparto', vista)) {
    const personaje = repartoDe(vista).find((p) => p.nombre === nombre);
    if (personaje) personaje.boton.closest('li').remove();
    buscarTodos('.rm-guion__agregar .rm-chip', vista).forEach((chip) => {
      if (chip.textContent.replace(/^\s*\+\s*/, '').trim() === nombre) chip.remove();
    });
    const propias = lineasGuion(vista).filter((linea) => personajeDeLinea(linea).nombre === nombre);
    Promise.all(propias.map(plegarElemento)).then(() => renumerarGuion(vista));
    const agregar = buscarElemento('.rm-reparto .rm-personaje--agregar', vista);
    if (agregar) agregar.closest('li').hidden = false;
  } else {
    const linea = buscarElemento('.rm-linea-tiempo', vista);
    if (linea) {
      guardarPaso(vista);
      buscarTodos('.rm-pista', linea).forEach((pista) => {
        const cabeza = buscarElemento('.rm-pista__cabeza [aria-label$=": abrir personaje"]', pista);
        if (cabeza && cabeza.getAttribute('aria-label') === `${nombre}: abrir personaje`) plegarElemento(pista).then(() => renumerarBloques(linea));
      });
    }
  }
  mostrarAviso(`${nombre} salió del reparto`);
}
function ideaVoz(boton) {
  const area = buscarElemento('textarea', obtenerRaizVista(boton));
  const idea = boton.textContent.trim();
  if (!area) return;
  const actual = area.value.trim().replace(/[.\s]+$/, '');
  if (actual.toLowerCase().includes(idea.toLowerCase())) return;
  area.value = `${actual ? `${actual}, ${idea.toLowerCase()}` : idea}.`; actualizarContadorTexto(area); boton.setAttribute('aria-pressed', 'true');
}
function crearVoz(boton) {
  const capa = obtenerRaizVista(boton);
  const nombre = ((buscarElemento('input', capa) || {}).value || '').trim();
  const descripcion = ((buscarElemento('textarea', capa) || {}).value || '').trim();
  if (!nombre) return mostrarAviso('Ponle un nombre a la voz');
  if (!descripcion) return mostrarAviso('Describe cómo suena la voz');
  return ejecutarConEspera(boton, 1300).then(() => {
    if (!estadoApp.vocesPropias.some((voz) => voz.nombre === nombre)) estadoApp.vocesPropias.unshift({ nombre, desc: descripcion });
    if (!estadoApp.capas.includes(capa)) return;
    estadoApp.vozNueva = nombre; cambiarModal(estadoApp.vozVolver || 'estudio-voces'); mostrarAviso(`Voz «${nombre}» creada`);
  });
}
function muestraVoz(boton) {
  const fila = boton.closest('.rm-voz');
  const voz = buscarElemento('.rm-voz__texto .cuerpo-fuerte', fila).textContent;
  const personaje = (buscarElemento('.rm-ficha-personaje input', obtenerRaizVista(boton)) || {}).value || 'tu personaje';
  mostrarAviso(`Hola, soy ${voz}. Así sonará ${personaje} en tu capítulo.`); ponerIcono(boton, 'audio-lines'); clearTimeout(boton.reloj);
  boton.reloj = setTimeout(() => ponerIcono(boton, 'play'), 2200);
}
function tarjetaAudio(zona) {
  const partes = (zona.dataset.n || '').split('|'), meta = (partes[1] || '').split(' · '), tarjeta = crearNodoHtml(datosApp.archivo), acciones = buscarTodos('.rm-audio-listo__acciones button', tarjeta);
  buscarElemento('.rm-audio-listo__texto .cuerpo-fuerte', tarjeta).textContent = partes[0];
  buscarElemento('.rm-audio-listo__texto .pie', tarjeta).innerHTML = `${meta[0]} · <span class="tiempo">${meta[1]}</span> · ${meta[2]}`; buscarElemento('.rm-reproducir', tarjeta).dataset.accion = 'escuchar-archivo';
  if (acciones[0]) acciones[0].dataset.accion = 'cambiar-audio';
  if (acciones[1]) acciones[1].dataset.accion = 'quitar-audio';
  tarjeta.zona = zona;
  return tarjeta;
}
function escucharArchivo(boton) {
  const suena = boton.getAttribute('data-estado') !== 'reproduciendo', parar = () => { boton.setAttribute('data-estado', 'pausa'); boton.setAttribute('aria-label', 'Escuchar el audio elegido'); ponerIcono(boton, 'play'); };
  clearTimeout(relojArchivo);
  if (!suena) return parar();
  boton.setAttribute('data-estado', 'reproduciendo'); boton.setAttribute('aria-label', 'Pausar el audio elegido'); ponerIcono(boton, 'pause'); relojArchivo = setTimeout(parar, 4000);
  return undefined;
}

export function inicializarEstudioVoces() {
  registrarPreparadorModal('estudio-linea-opciones', (capa) => {
    if (estadoApp.linea) pintarHojaLinea(capa, estadoApp.linea);
  });
  registrarPreparadorModal('estudio-personaje-eliminar', prepararEliminarPersonaje); registrarPreparadorModal('estudio-personaje-nuevo', prepararPersonajeNuevo);
  registrarPreparadorModal('estudio-crear-voz', () => {
    if (estadoApp.capaAnterior && /^estudio-voces/.test(estadoApp.capaAnterior)) estadoApp.vozVolver = estadoApp.capaAnterior;
  });
  registrarPreparadorModal(['estudio-voces', 'estudio-voces-d', 'estudio-voces-total', 'estudio-voces-total-d'], prepararEstudioVoces);
  registrarAcciones({
    'elegir-audio': (zona) => {
      const vista = obtenerRaizVista(zona);
      if (zona.classList.contains('pr-esperando')) return;
      ejecutarConEspera(zona, 800).then(() => {
        if (!zona.isConnected) return;
        const tarjeta = tarjetaAudio(zona);
        zona.replaceWith(tarjeta); animarElemento(tarjeta, [{ opacity: 0 }, { opacity: 1 }], 220); marcarZonasInteractivas(tarjeta); validarEnvioCapitulo(vista);
      });
    },
    'cambiar-audio': (boton) => ejecutarConEspera(boton, 700).then(() => { animarElemento(boton.closest('.rm-audio-listo'), [{ opacity: 0.4 }, { opacity: 1 }], 220); mostrarAviso('Audio reemplazado'); }),
    'quitar-audio': (boton) => {
      const tarjeta = boton.closest('.rm-audio-listo'), zona = tarjeta.zona;
      if (!zona) return;
      tarjeta.replaceWith(zona); zona.classList.remove('pr-esperando'); marcarZonasInteractivas(zona.parentElement); validarEnvioCapitulo(obtenerRaizVista(boton));
    },
    'escuchar-archivo': escucharArchivo,
    'guardar-estudio': () => guardarEstudio('subir-voz-ia-listo', 'Audio guardado. El reparto queda en la serie'),
    'guardar-mejora': () => guardarEstudio('mejora-listo', 'Audio guardado'),
    generar: () =>
      reemplazarVista('estudio-editor').then(() => {
        mostrarEstadoGenerando(buscarTodos('button.rm-bloque[aria-label^="Línea"]', vistaSuperior()));
      }),
    'muestra-voz': muestraVoz,
    idea: (boton) => {
      const area = buscarElemento('textarea', obtenerRaizVista(boton));
      if (!area) return;
      area.value = boton.textContent.trim(); actualizarContadorTexto(area);
    },
    'idea-voz': ideaVoz,
    'linea-opciones': (boton) => {
      estadoApp.linea = boton.closest('li.rm-linea-guion'); estadoApp.origen = boton; abrirModal('estudio-linea-opciones');
    },
    'linea-accion': accionLinea,
    'agregar-linea': agregarLinea,
    'agregar-personaje': agregarPersonaje,
    'eliminar-personaje-pedir': pedirEliminarPersonaje,
    'eliminar-personaje': eliminarPersonaje,
    'crear-voz': crearVoz
  });
}
