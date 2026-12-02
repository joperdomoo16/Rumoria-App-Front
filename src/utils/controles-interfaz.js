import {
  animarElemento,
  buscarElemento,
  buscarTodos,
  esperarTiempo,
  mostrarAviso,
  obtenerRaizVista,
  obtenerUltimoNodoTexto
} from './dom-animaciones.js';

function alternarClave(boton) {
  const campo = boton.parentNode && boton.parentNode.querySelector('input');
  if (!campo) {
    return;
  }
  const mostrarTexto = campo.type === 'password';
  campo.type = mostrarTexto ? 'text' : 'password';
  boton.setAttribute('aria-pressed', String(mostrarTexto));
  boton.setAttribute('aria-label', mostrarTexto ? 'Ocultar contraseña' : 'Mostrar contraseña');

  const iconoVer = boton.querySelector('[data-icono="ver"]');
  const iconoOcultar = boton.querySelector('[data-icono="ocultar"]');
  if (iconoVer) {
    iconoVer.hidden = mostrarTexto;
  }
  if (iconoOcultar) {
    iconoOcultar.hidden = !mostrarTexto;
  }
}

function habilitarBoton(casilla) {
  const boton = document.getElementById(casilla.getAttribute('data-habilita'));
  if (!boton) {
    return;
  }
  // usamos aria-disabled para no sacarlo del orden de tabulacion
  if (casilla.checked) {
    boton.removeAttribute('aria-disabled');
  } else {
    boton.setAttribute('aria-disabled', 'true');
  }
}

function alternarReproduccionComponente(boton) {
  const reproduciendo = boton.getAttribute('data-estado') !== 'reproduciendo';
  boton.setAttribute('data-estado', reproduciendo ? 'reproduciendo' : 'pausa');

  const etiquetaActual = boton.getAttribute('aria-label') || '';
  const nuevaEtiqueta = reproduciendo
    ? etiquetaActual.replace(/^Reanudar/, 'Pausar')
    : etiquetaActual.replace(/^Pausar/, 'Reanudar');
  boton.setAttribute('aria-label', nuevaEtiqueta);

  const iconoReproducir = boton.querySelector('[data-icono="reproducir"]');
  const iconoPausar = boton.querySelector('[data-icono="pausar"]');
  if (iconoReproducir) {
    iconoReproducir.hidden = reproduciendo;
  }
  if (iconoPausar) {
    iconoPausar.hidden = !reproduciendo;
  }

  const zonaReproductor = boton.closest('[data-reproductor]');
  const textoEstado = zonaReproductor && zonaReproductor.querySelector('[data-estado-texto]');
  if (textoEstado) {
    textoEstado.textContent = reproduciendo ? 'Reproduciendo' : 'En pausa';
  }
}

function enlazarUnaVez(elemento, nombreEvento, manejador) {
  if (elemento.getAttribute('data-listo') === 'si') {
    return;
  }
  elemento.setAttribute('data-listo', 'si');
  elemento.addEventListener(nombreEvento, manejador);
}

export function activarControlesBase(raiz) {
  const base = raiz || document;

  buscarTodos('[data-alternar-clave]', base).forEach((boton) => {
    enlazarUnaVez(boton, 'click', () => alternarClave(boton));
  });

  buscarTodos('[data-habilita]', base).forEach((casilla) => {
    enlazarUnaVez(casilla, 'change', () => habilitarBoton(casilla));
    habilitarBoton(casilla);
  });

  buscarTodos('[data-alternar-reproduccion]', base).forEach((boton) => {
    enlazarUnaVez(boton, 'click', () => alternarReproduccionComponente(boton));
  });

  buscarTodos('[aria-disabled="true"][type="submit"]', base).forEach((boton) => {
    enlazarUnaVez(boton, 'click', (evento) => {
      if (evento.currentTarget.getAttribute('aria-disabled') === 'true') {
        evento.preventDefault();
      }
    });
  });
}

function esZonaInteractiva(elemento) {
  if (elemento.hasAttribute('data-estatico') || elemento.dataset.accion === 'nada') {
    return false;
  }
  const datos = elemento.dataset;
  if (
    datos.ir ||
    datos.tab ||
    datos.reemplazar ||
    datos.raiz ||
    datos.capa ||
    datos.capaCambiar ||
    datos.accion ||
    datos.aviso !== undefined ||
    elemento.hasAttribute('data-cerrar') ||
    elemento.hasAttribute('data-atras')
  ) {
    return true;
  }
  if (elemento.matches('[role="switch"], [role="radio"], .rm-acordeon__boton, [data-alternar-clave], [data-habilita]')) {
    return true;
  }
  if (elemento.matches('button[aria-pressed]')) {
    return true;
  }
  if (elemento.matches('input:not([type="checkbox"]), textarea')) {
    return !elemento.readOnly;
  }
  if (elemento.getAttribute('aria-disabled') === 'true' && elemento.hasAttribute('aria-describedby')) {
    return true;
  }
  return false;
}

export function marcarZonasInteractivas(raiz) {
  buscarTodos('a, button, input, textarea, [data-accion], [data-ir]', raiz).forEach((elemento) => {
    if (esZonaInteractiva(elemento)) {
      elemento.setAttribute('data-pr-zona', '');
    } else {
      elemento.removeAttribute('data-pr-zona');
    }
  });
}

export function seleccionarPestana(boton) {
  const lista = boton.closest('[role="tablist"]') || boton.parentElement;
  buscarTodos('[role="tab"]', lista).forEach((pestana) => {
    const activa = pestana === boton;
    pestana.setAttribute('aria-selected', String(activa));
    if (activa) {
      pestana.removeAttribute('tabindex');
    } else {
      pestana.setAttribute('tabindex', '-1');
    }
    pestana.classList.toggle('metadato-fuerte', activa);
    pestana.classList.toggle('metadato', !activa);
  });
}

export function marcarControl(control, activo) {
  control.setAttribute('aria-checked', String(activo));
  if (control.hasAttribute('aria-pressed')) {
    control.setAttribute('aria-pressed', String(activo));
  }
  if (control.hasAttribute('aria-selected')) {
    control.setAttribute('aria-selected', String(activo));
  }
  if (control.classList.contains('metadato') || control.classList.contains('metadato-fuerte')) {
    control.classList.toggle('metadato-fuerte', activo);
    control.classList.toggle('metadato', !activo);
  }
}

export function elegirOpcion(elemento) {
  const grupo = elemento.closest('[role="radiogroup"]') || elemento.parentElement;
  buscarTodos('[role="radio"]', grupo).forEach((radio) => {
    if ((radio.closest('[role="radiogroup"]') || radio.parentElement) === grupo) {
      marcarControl(radio, radio === elemento);
    }
  });

  const marcaAvatar = elemento.classList.contains('rm-avatar-opcion') && buscarElemento('.rm-avatar-opcion__marca', grupo);
  if (marcaAvatar && marcaAvatar.parentElement !== elemento) {
    elemento.appendChild(marcaAvatar);
  }
}

export function elegirEnGrupo(elemento, grupo) {
  const anterior = buscarTodos('[aria-pressed="true"]', grupo).find((item) => item !== elemento);
  const iconoCheck =
    anterior &&
    anterior.firstElementChild &&
    anterior.firstElementChild.matches('svg.rm-icono') &&
    !anterior.classList.contains('rm-idioma-chip')
      ? anterior.firstElementChild
      : null;

  buscarTodos('[aria-pressed]', grupo).forEach((item) => {
    item.setAttribute('aria-pressed', String(item === elemento));
  });

  if (iconoCheck && !(elemento.firstElementChild && elemento.firstElementChild.matches('svg.rm-icono'))) {
    elemento.insertBefore(iconoCheck, elemento.firstChild);
  }
}

export function plegarElemento(elemento) {
  const alto = elemento.offsetHeight;
  elemento.style.overflow = 'hidden';
  return animarElemento(
    elemento,
    [
      { height: `${alto}px`, opacity: 1 },
      { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px' }
    ],
    320
  ).then(() => {
    elemento.remove();
  });
}

export function ejecutarConEspera(boton, milisegundos) {
  boton.classList.add('pr-esperando');
  return esperarTiempo(milisegundos).then(() => {
    boton.classList.remove('pr-esperando');
  });
}

export function mostrarEstadoGenerando(bloques, milisegundos = 1300) {
  bloques.forEach((bloque) => bloque.classList.add('pr-generando'));
  setTimeout(() => {
    bloques.forEach((bloque) => bloque.classList.remove('pr-generando'));
  }, milisegundos);
}

export function avisarControlBloqueado(elemento) {
  if (elemento.dataset.aviso) {
    mostrarAviso(elemento.dataset.aviso);
    return;
  }
  const raiz = obtenerRaizVista(elemento);
  let mensaje = (elemento.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => {
      const descripcion = raiz.querySelector(`#${CSS.escape(id)}`);
      return descripcion ? descripcion.textContent.replace(/\s+/g, ' ').trim() : '';
    })
    .join(' ')
    .trim();

  if (mensaje.length > 70) {
    mensaje = mensaje.split(/(?<=\.)\s/)[0];
  }
  if (mensaje) {
    mostrarAviso(mensaje);
  }
}

export function actualizarContadorTexto(campo) {
  const contenedor = campo.closest('.rm-campo');
  const contadorEl = contenedor && buscarElemento('.rm-campo__contador', contenedor);
  if (!contadorEl) {
    return;
  }
  const limite = (contadorEl.textContent.split('/')[1] || String(campo.maxLength > 0 ? campo.maxLength : '')).trim();
  contadorEl.textContent = `${campo.value.length}/${limite}`;
}

export function validarEnvioCapitulo(vista) {
  const boton = buscarElemento('[data-accion="enviar-capitulo"], [data-accion="enviar-version"]', vista);
  if (!boton) {
    return;
  }
  const campoTitulo = buscarElemento('input[id^="sc-titulo"]', vista);
  const faltantes = [];

  if (buscarElemento('.rm-zona-subida', vista)) {
    faltantes.push(boton.dataset.accion === 'enviar-version' ? 'el audio corregido' : 'el audio');
  }
  if (campoTitulo && !campoTitulo.value.trim()) {
    faltantes.push('el título');
  }

  const completo = !faltantes.length;
  if (completo) {
    boton.removeAttribute('aria-disabled');
  } else {
    boton.setAttribute('aria-disabled', 'true');
  }

  const idNota = boton.getAttribute('aria-describedby') || boton.dataset.nota;
  if (idNota) {
    boton.dataset.nota = idNota;
  }
  const notaEl = idNota && vista.querySelector(`#${CSS.escape(idNota)}`);

  if (completo) {
    if (boton.hasAttribute('aria-describedby')) {
      boton.removeAttribute('aria-describedby');
    }
  } else if (idNota) {
    boton.setAttribute('aria-describedby', idNota);
  }

  if (notaEl) {
    notaEl.hidden = completo;
    const nodoTexto = obtenerUltimoNodoTexto(notaEl);
    if (nodoTexto && !completo) {
      const detalle =
        faltantes.length === 2
          ? `Elige ${faltantes[0]} y escribe ${faltantes[1]}`
          : faltantes[0] === 'el título'
            ? 'Escribe el título'
            : `Elige ${faltantes[0]}`;
      nodoTexto.nodeValue = `${detalle} para enviar.`;
    }
  }
}

export function validarTituloCapitulo(campo) {
  validarEnvioCapitulo(obtenerRaizVista(campo));
}
