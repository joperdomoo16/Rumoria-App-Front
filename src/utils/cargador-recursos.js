const rutasInterfazPersistente = {
  panelSimulador: 'src/components/panel-simulador.html',
  barraNavegacion: 'src/components/barra-navegacion.html'
};

const rutasFragmentosPlantillas = [
  'src/components/modales-cuenta.html',
  'src/components/modales-oyente.html',
  'src/components/modales-creador.html',
  'src/views/acceso-registro.html',
  'src/views/feed-reproductor.html',
  'src/views/biblioteca-oyente.html',
  'src/views/explorar-ficcion.html',
  'src/views/categorias-tematicas.html',
  'src/views/detalle-series-destacadas.html',
  'src/views/detalle-series-narrativa.html',
  'src/views/detalle-series-cultura.html',
  'src/views/detalle-series-divulgacion.html',
  'src/views/perfil-planes.html',
  'src/views/ajustes-legales.html',
  'src/views/perfiles-creadores-ficcion.html',
  'src/views/perfiles-creadores-tematicos.html',
  'src/views/panel-creador.html',
  'src/views/edicion-series.html',
  'src/views/estudio-produccion.html'
];

async function leerTextoRemoto(rutaArchivo) {
  const respuesta = await fetch(rutaArchivo);
  if (!respuesta.ok) {
    throw new Error(`No se pudo cargar ${rutaArchivo} (${respuesta.status})`);
  }
  return respuesta.text();
}

async function cargarDatosPrueba(rutaJson = 'datos/datos-de-prueba.json') {
  const respuesta = await fetch(rutaJson);
  if (!respuesta.ok) {
    throw new Error(`No se pudo cargar ${rutaJson} (${respuesta.status})`);
  }
  return respuesta.json();
}

// nos quedamos solo con el elemento real: ignora scripts o texto que inyecte el servidor
function extraerElemento(html) {
  const molde = document.createElement('template');
  molde.innerHTML = html.trim();
  return molde.content.firstElementChild;
}

async function cargarInterfazBase(contenedorEscenario, contenedorTelefono) {
  const tareas = [];

  if (contenedorEscenario && !contenedorEscenario.querySelector('.pr-panel')) {
    tareas.push(
      leerTextoRemoto(rutasInterfazPersistente.panelSimulador).then((html) => {
        const panel = extraerElemento(html);
        if (panel) contenedorEscenario.prepend(panel);
      })
    );
  }

  if (contenedorTelefono && !contenedorTelefono.querySelector('#pr-dock')) {
    tareas.push(
      leerTextoRemoto(rutasInterfazPersistente.barraNavegacion).then((html) => {
        const dock = extraerElemento(html);
        const vistas = contenedorTelefono.querySelector('#pr-vistas');
        if (!dock) return;
        if (vistas) vistas.after(dock);
        else contenedorTelefono.prepend(dock);
      })
    );
  }

  await Promise.all(tareas);
}

async function cargarPlantillasHtml(contenedorDestino = document.body) {
  const bloquesHtml = await Promise.all(
    rutasFragmentosPlantillas.map((ruta) => leerTextoRemoto(ruta))
  );

  let bolsaPlantillas = document.getElementById('pr-plantillas');
  if (!bolsaPlantillas) {
    bolsaPlantillas = document.createElement('div');
    bolsaPlantillas.id = 'pr-plantillas';
    bolsaPlantillas.hidden = true;
    contenedorDestino.appendChild(bolsaPlantillas);
  }

  const parseador = document.createElement('div');
  bloquesHtml.forEach((contenido) => {
    parseador.innerHTML = contenido;
    Array.from(parseador.querySelectorAll('template[id]')).forEach((plantilla) => {
      if (!document.getElementById(plantilla.id)) {
        bolsaPlantillas.appendChild(plantilla);
      }
    });
  });
}

export async function cargarRecursosIniciales({ escenario, telefono } = {}) {
  const [, , datosPrueba] = await Promise.all([
    cargarInterfazBase(escenario, telefono),
    cargarPlantillasHtml(document.body),
    cargarDatosPrueba()
  ]);

  return datosPrueba;
}
