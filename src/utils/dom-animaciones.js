const curvaAnimacion = 'cubic-bezier(.2,.8,.2,1)';
export const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

let catalogoIconos = {};
let secuenciaIds = 0;
let avisoActivo = null;
let relojAviso = null;

export function configurarIconos(mapaIconos) {
  catalogoIconos = mapaIconos || {};
}

export function buscarElemento(selector, raiz) {
  return (raiz || document).querySelector(selector);
}

export function buscarTodos(selector, raiz) {
  return Array.from((raiz || document).querySelectorAll(selector));
}

export function esperarTiempo(milisegundos) {
  return new Promise((resolver) => {
    setTimeout(resolver, milisegundos);
  });
}

export function limitarValor(valor, minimo, maximo) {
  return Math.max(minimo, Math.min(maximo, valor));
}

export function crearNodoHtml(html) {
  const plantilla = document.createElement('template');
  plantilla.innerHTML = html.trim();
  return plantilla.content.firstElementChild;
}

export function clonarPlantilla(idPlantilla) {
  const plantilla = document.getElementById(idPlantilla);
  const base = plantilla && plantilla.content ? plantilla.content.firstElementChild : null;
  if (base) return base.cloneNode(true);
  // plantilla ausente: devolvemos un contenedor vacio para no romper el render
  const vacio = document.createElement('div');
  vacio.className = 'rm-raiz';
  return vacio;
}

export function aislarIdsUnicos(raiz) {
  const sufijo = ++secuenciaIds;
  const mapaIds = {};

  buscarTodos('[id]', raiz).forEach((elemento) => {
    const nuevoId = `${elemento.id}--${sufijo}`;
    mapaIds[elemento.id] = nuevoId;
    elemento.id = nuevoId;
  });

  ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'data-habilita'].forEach((atributo) => {
    buscarTodos(`[${atributo}]`, raiz).forEach((elemento) => {
      const actualizado = elemento
        .getAttribute(atributo)
        .split(/\s+/)
        .map((token) => mapaIds[token] || token)
        .join(' ');
      elemento.setAttribute(atributo, actualizado);
    });
  });
}

export function obtenerRaizVista(elemento, respaldo) {
  return elemento.closest('.pr-vista, .pr-capa') || respaldo || document.getElementById('pr-telefono');
}

export function obtenerUltimoNodoTexto(elemento) {
  for (let indice = elemento.childNodes.length - 1; indice >= 0; indice -= 1) {
    const nodo = elemento.childNodes[indice];
    if (nodo.nodeType === 3 && nodo.nodeValue.trim()) {
      return nodo;
    }
  }
  return null;
}

export function ponerIcono(elemento, nombreIcono) {
  const svg = elemento && elemento.querySelector('svg.rm-icono');
  if (svg && catalogoIconos[nombreIcono]) {
    svg.innerHTML = catalogoIconos[nombreIcono];
  }
}

export function crearIconoSvg(nombreIcono, claseExtra = '') {
  const clase = claseExtra ? `rm-icono ${claseExtra}` : 'rm-icono';
  const trazo = catalogoIconos[nombreIcono] || '';
  return `<svg class="${clase}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${trazo}</svg>`;
}

export function extraerSvgPlantilla(selector, prefijoPlantilla) {
  const plantilla = document.querySelector(`template[id^="${prefijoPlantilla}"]`);
  const icono = plantilla && plantilla.content.querySelector(selector);
  return icono ? icono.outerHTML : '';
}

export function animarElemento(elemento, fotogramas, duracion, opcionesExtra) {
  if (!elemento || !elemento.animate) {
    return Promise.resolve();
  }
  const opciones = { duration: duracion, easing: curvaAnimacion, fill: 'both', ...opcionesExtra };
  return elemento.animate(fotogramas, opciones).finished.catch(() => {});
}

export function soltarAnimaciones(elemento) {
  if (elemento && elemento.getAnimations) {
    elemento.getAnimations().forEach((animacion) => animacion.cancel());
  }
}

export function aplicarBrillo(elemento, claseBrillo, esperaMs, sigueVisible) {
  if (!elemento || movimientoReducido.matches) {
    return;
  }
  clearTimeout(elemento.relojBrillo);
  elemento.relojBrillo = setTimeout(() => {
    if (!elemento.isConnected || (sigueVisible && !sigueVisible())) {
      return;
    }
    clearTimeout(elemento.finBrillo);
    elemento.classList.remove(claseBrillo);
    void elemento.offsetWidth; // fuerza recalculo para reiniciar la animacion desde cero
    elemento.classList.add(claseBrillo);
    elemento.finBrillo = setTimeout(() => {
      elemento.classList.remove(claseBrillo);
    }, 1600);
  }, esperaMs);
}

export function mostrarAviso(texto) {
  if (!texto) {
    return;
  }
  const contenedorAvisos = document.getElementById('pr-avisos');
  const telefono = document.getElementById('pr-telefono');
  if (!contenedorAvisos || !telefono) {
    return;
  }

  if (avisoActivo) {
    avisoActivo.remove();
  }
  clearTimeout(relojAviso);

  const avisoEl = document.createElement('div');
  avisoEl.className = 'rm-aviso-breve metadato-fuerte';
  avisoEl.setAttribute('role', 'status');
  avisoEl.innerHTML = `${crearIconoSvg('circle-check')}<span></span>`;
  avisoEl.lastChild.textContent = texto;

  let margenInferior = 46;
  const contenedorCapas = document.getElementById('pr-capas');
  const dock = document.getElementById('pr-dock');
  const capaSuperior = contenedorCapas && contenedorCapas.lastElementChild;
  const hojaActiva = capaSuperior && buscarElemento('.rm-hoja', capaSuperior);

  if (hojaActiva && hojaActiva.offsetHeight < telefono.offsetHeight * 0.7) {
    margenInferior = hojaActiva.offsetHeight + 12;
  } else if (!hojaActiva && dock && !dock.hidden && (!contenedorCapas || !contenedorCapas.children.length)) {
    margenInferior = dock.offsetHeight + 12;
  }

  avisoEl.style.bottom = `${margenInferior}px`;
  contenedorAvisos.appendChild(avisoEl);
  avisoActivo = avisoEl;

  avisoEl.animate(
    [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }],
    { duration: 300, easing: curvaAnimacion, fill: 'both' }
  );

  relojAviso = setTimeout(() => {
    avisoEl
      .animate(
        [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 12px' }],
        { duration: 300, easing: curvaAnimacion, fill: 'both' }
      )
      .finished.then(() => {
        avisoEl.remove();
        if (avisoActivo === avisoEl) {
          avisoActivo = null;
        }
      })
      .catch(() => {});
  }, 2200);
}
