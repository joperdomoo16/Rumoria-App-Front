import { buscarElemento, buscarTodos, crearIconoSvg } from './dom-animaciones.js';

// rango fijo de cinco meses para que el calendario de prueba siempre tenga fechas activas
export const fechaMinimaCalendario = new Date(2026, 9, 30);
export const fechaMaximaCalendario = new Date(2027, 2, 29);

export const fechasRapidas = [
  new Date(2026, 9, 30),
  new Date(2026, 9, 31),
  new Date(2026, 10, 1),
  new Date(2026, 10, 2),
  new Date(2026, 10, 3)
];

const nombresMeses = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

const mesesCortos = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sept', 'oct', 'nov', 'dic'
];

const diasSemana = [
  'domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'
];

export const nombresMesesBilletera = {
  May: 'Mayo',
  Jun: 'Junio',
  Jul: 'Julio',
  Ago: 'Agosto',
  Sep: 'Septiembre',
  Oct: 'Octubre (en curso)'
};

export function formatearMinutosSegundos(segundos) {
  const total = Math.max(0, Math.round(segundos));
  const mins = Math.floor(total / 60);
  const segs = String(total % 60).padStart(2, '0');
  return `${mins}:${segs}`;
}

export function formatearDuracion(segundos) {
  const total = Math.round(segundos);
  const mins = Math.floor(total / 60);
  return `${mins} min ${total % 60} s`;
}

export function formatearMinutosCortos(segundos) {
  return `${Math.round(segundos / 60)} min`;
}

export function escaparHtml(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function recortarTexto(texto, limite) {
  if (texto.length <= limite) {
    return texto;
  }
  const corte = texto.slice(0, limite);
  const ultimoEspacio = corte.lastIndexOf(' ');
  const base = ultimoEspacio > limite * 0.6 ? corte.slice(0, ultimoEspacio) : corte;
  return `${base.replace(/[,;:.\s]+$/, '')}…`;
}

function capitalizarTexto(texto) {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '';
}

export function normalizarEtiqueta(texto) {
  const limpio = texto.trim().replace(/^#+/, '').replace(/\s+/g, '');
  if (!limpio) {
    return '';
  }
  return `#${limpio.charAt(0).toUpperCase()}${limpio.slice(1)}`;
}

export function limpiarNombreArchivo(rutaImagen) {
  return `${rutaImagen.split('/').pop().replace(/\.\w+$/, '').replace(/^portada-/, '')}.png`;
}

export function generarEstrellasHtml(valor) {
  const texto = String(valor).replace('.', ',');
  const redondeado = Math.round(parseFloat(texto.replace(',', '.')) * 2) / 2;
  const llenas = Math.floor(redondeado);
  const tieneMedia = redondeado - llenas === 0.5;
  let estrellas = '';

  for (let indice = 0; indice < 5; indice += 1) {
    if (indice < llenas) {
      estrellas += crearIconoSvg('star', 'rm-icono--estrella');
    } else if (indice === llenas && tieneMedia) {
      estrellas += `<span class="rm-estrella-media">${crearIconoSvg('star', 'rm-icono--estrella rm-estrella--vacia')}${crearIconoSvg('star-half', 'rm-icono--estrella')}</span>`;
    } else {
      estrellas += crearIconoSvg('star', 'rm-icono--estrella rm-estrella--vacia');
    }
  }

  return `<span class="rm-estrellas" role="img" aria-label="${texto} de 5 estrellas">${estrellas}</span>`;
}

export function esMismaFecha(fechaA, fechaB) {
  return Boolean(
    fechaA &&
    fechaB &&
    fechaA.getFullYear() === fechaB.getFullYear() &&
    fechaA.getMonth() === fechaB.getMonth() &&
    fechaA.getDate() === fechaB.getDate()
  );
}

function seleccionarRadioEnGrupo(elemento) {
  if (!elemento) {
    return;
  }
  const grupo = elemento.closest('[role="radiogroup"]') || elemento.parentElement;
  buscarTodos('[role="radio"]', grupo).forEach((radio) => {
    if ((radio.closest('[role="radiogroup"]') || radio.parentElement) !== grupo) {
      return;
    }
    const activo = radio === elemento;
    radio.setAttribute('aria-checked', String(activo));
    if (radio.hasAttribute('aria-pressed')) {
      radio.setAttribute('aria-pressed', String(activo));
    }
  });
}

function obtenerChipsDia(capa) {
  return buscarTodos('.rm-chip--dia', capa);
}

export function leerProgramacion(capa) {
  const diaActivo = buscarElemento('.rm-chip--dia[aria-checked="true"]', capa);
  const horaActiva = buscarElemento('.rm-segmentado [aria-checked="true"]', capa);
  const datos = {
    rapido: -1,
    otra: null,
    hora: horaActiva ? horaActiva.textContent.trim() : '7:00 p. m.'
  };

  if (diaActivo && diaActivo.dataset.fecha) {
    datos.otra = Number(diaActivo.dataset.fecha);
  } else if (diaActivo) {
    datos.rapido = obtenerChipsDia(capa)
      .filter((chip) => !chip.dataset.fecha)
      .indexOf(diaActivo);
  }

  return datos;
}

export function aplicarProgramacion(capa, programacion, tieneFecha) {
  const listaDias = buscarElemento('ul[role="radiogroup"]', capa);
  const chipPersonalizado = buscarElemento('.rm-chip--dia[data-fecha]', capa);
  if (chipPersonalizado) {
    chipPersonalizado.closest('li').remove();
  }

  if (programacion && programacion.otra) {
    const fecha = new Date(programacion.otra);
    const diaNombre = capitalizarTexto(diasSemana[fecha.getDay()]);
    const etiquetaMes = `${fecha.getDate()} ${mesesCortos[fecha.getMonth()]}`;
    listaDias.insertAdjacentHTML(
      'afterbegin',
      `<li><button class="rm-chip rm-chip--dia pie-fuerte" type="button" role="radio" aria-checked="false" aria-pressed="false" data-fecha="${fecha.getTime()}"><span>${diaNombre}</span><span class="pie">${etiquetaMes}</span></button></li>`
    );
    seleccionarRadioEnGrupo(buscarElemento('.rm-chip--dia[data-fecha]', capa));
    listaDias.scrollLeft = 0;
  } else if (programacion && programacion.rapido >= 0) {
    const chipRapido = obtenerChipsDia(capa)[programacion.rapido];
    if (chipRapido) {
      seleccionarRadioEnGrupo(chipRapido);
    }
  }

  if (programacion && programacion.hora) {
    buscarTodos('.rm-segmentado [role="radio"]', capa).forEach((radio) => {
      if (radio.textContent.trim() === programacion.hora) {
        seleccionarRadioEnGrupo(radio);
      }
    });
  }

  const botonQuitar = buscarElemento('[data-accion="quitar-fecha"]', capa);
  if (tieneFecha && !botonQuitar) {
    buscarElemento('.rm-hoja__acciones', capa).insertAdjacentHTML(
      'afterend',
      `<button class="rm-enlace pie-fuerte rm-hoja__quitar" type="button" data-accion="quitar-fecha">${crearIconoSvg('calendar-x')}Quitar fecha y publicar al aprobarse</button>`
    );
  } else if (!tieneFecha && botonQuitar) {
    botonQuitar.remove();
  }
}

export function pintarCalendario(capa, estadoCalendario) {
  const { anio, mes, seleccion } = estadoCalendario;
  const primerDia = new Date(anio, mes, 1);
  const totalDias = new Date(anio, mes + 1, 0).getDate();

  buscarElemento('.rm-calendario__cabecera h3', capa).textContent = `${capitalizarTexto(nombresMeses[mes])} de ${anio}`;

  const botonAnterior = buscarElemento('button[aria-label="Mes anterior"]', capa);
  const botonSiguiente = buscarElemento('button[aria-label="Mes siguiente"]', capa);
  botonAnterior.disabled = anio === fechaMinimaCalendario.getFullYear() && mes === fechaMinimaCalendario.getMonth();
  botonSiguiente.disabled = anio === fechaMaximaCalendario.getFullYear() && mes === fechaMaximaCalendario.getMonth();

  const huecosInicio = (primerDia.getDay() + 6) % 7;
  const filas = [];
  let celdas = [];

  for (let indice = 0; indice < huecosInicio; indice += 1) {
    celdas.push('<td></td>');
  }

  for (let dia = 1; dia <= totalDias; dia += 1) {
    const fecha = new Date(anio, mes, dia);
    const fueraDeRango = fecha < fechaMinimaCalendario || fecha > fechaMaximaCalendario;
    const presionado = esMismaFecha(fecha, seleccion) ? 'true' : 'false';
    const etiqueta = `${diasSemana[fecha.getDay()]} ${dia} de ${nombresMeses[mes]} de ${anio}`;
    celdas.push(
      `<td><button class="rm-calendario__dia cuerpo" type="button" data-accion="cal-dia" data-fecha="${fecha.getTime()}" aria-pressed="${presionado}" aria-label="${etiqueta}"${fueraDeRango ? ' disabled' : ''}>${dia}</button></td>`
    );
    if (celdas.length === 7) {
      filas.push(`<tr>${celdas.join('')}</tr>`);
      celdas = [];
    }
  }

  if (celdas.length) {
    while (celdas.length < 7) {
      celdas.push('<td></td>');
    }
    filas.push(`<tr>${celdas.join('')}</tr>`);
  }

  buscarElemento('.rm-calendario__mes tbody', capa).innerHTML = filas.join('');
}

export function pintarEstadoProgramado(vista, textoDia, textoHora) {
  const boton = buscarElemento('button[data-capa="programar"]', vista);
  const fila = boton && boton.closest('.rm-fila-clasificacion');
  if (!fila) {
    return;
  }
  buscarElemento('.rm-fila-clasificacion__texto .cuerpo-fuerte', fila).textContent = `Programado para el ${textoDia.toLowerCase()}`;
  buscarElemento('.rm-fila-clasificacion__texto .pie', fila).textContent = `A las ${textoHora} (hora de Colombia). Si moderación lo aprueba después, se publicará en cuanto lo apruebe.`;
  boton.textContent = 'Cambiar';
}

export function pintarSinProgramacion(vista) {
  const boton = buscarElemento('button[data-capa="programar"]', vista);
  const fila = boton && boton.closest('.rm-fila-clasificacion');
  if (!fila) {
    return;
  }
  buscarElemento('.rm-fila-clasificacion__texto .cuerpo-fuerte', fila).textContent = 'Publicar al aprobarse';
  buscarElemento('.rm-fila-clasificacion__texto .pie', fila).textContent = 'Se publicará en cuanto moderación lo apruebe. También puedes elegir un día.';
  boton.textContent = 'Programar';
}
