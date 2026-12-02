import { animarElemento, aplicarBrillo, buscarElemento as buscar, buscarTodos as todos, crearIconoSvg as icono, crearNodoHtml as nodoHtml, esperarTiempo, extraerSvgPlantilla, mostrarAviso as aviso, movimientoReducido, obtenerRaizVista as raizDe, obtenerUltimoNodoTexto, ponerIcono, soltarAnimaciones } from '../utils/dom-animaciones.js';
import { elegirEnGrupo, elegirOpcion, marcarZonasInteractivas as marcarZonas, plegarElemento, seleccionarPestana } from '../utils/controles-interfaz.js';
import { aplicarProgramacion, escaparHtml, esMismaFecha, fechaMaximaCalendario, fechaMinimaCalendario, fechasRapidas, leerProgramacion, limpiarNombreArchivo, normalizarEtiqueta, pintarCalendario, pintarEstadoProgramado, pintarSinProgramacion, recortarTexto } from '../utils/formato-fechas.js';
import { datosApp, estadoApp, nodosBase, registrarAcciones, registrarHidratadorVista, registrarObservadorEntrada, registrarObservadorTeclado } from './estado-global.js';
import { cambiarRaiz, definicionRuta, irAVista, reemplazarVista, vistaSuperior, volverAtras, volverAVista } from './navegacion-vistas.js';
import { aplicarPlan, brilloCreador } from './cuenta-perfil.js';
import { cambiarModal, cerrarModal, registrarPreparadorModal } from './gestor-modales.js';
import { botonMas, datosCap, filtrarMisSeries, filtrarResenas, pintarAdminIdioma, repintarTarjetas } from './traducciones-billetera.js';

const rutasEdicion = { 'editar-serie': 'Señales de Ciudad', 'editar-memoria': 'Memoria de Barrio', 'editar-cuentos': 'Cuentos para Apagar la Luz' };
const esquemaPrograma = { rapido: -1, otra: null, hora: '7:00 p. m.' };
const tarjetasDe = (raiz) => todos('article.rm-tarjeta-serie', raiz);
const tarjetaDe = (vista, titulo) => tarjetasDe(vista).find((a) => a.dataset.serie === titulo);
const etiquetasDe = (vista) => todos('ul[aria-label="Etiquetas de la serie"] button.rm-chip', vista);
const campoDe = (vista, prefijo) => buscar(`[id^="${prefijo}"]`, vista);
const girar = (el, de, a, ms) => animarElemento(el, [de, a], ms);
async function cargaPanel(ms, alCubrir) {
  const carga = nodosBase.carga, barra = buscar('.rm-progreso__valor', carga);
  aplicarPlan(carga); barra.style.transition = 'none'; barra.style.width = '0%'; carga.hidden = false;
  if (estadoApp.plan === 'total') aplicarBrillo(buscar('.rm-marca-creador', carga), 'rm-marca-creador--brillo', 120);
  await girar(carga, { opacity: 0 }, { opacity: 1 }, 200);
  void barra.offsetWidth;
  barra.style.transition = `width ${ms - 400}ms linear`; barra.style.width = '100%';
  await Promise.all([esperarTiempo(Math.max(200, ms - 400)), alCubrir()]);
  await girar(carga, { opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }, 300);
  carga.hidden = true; soltarAnimaciones(carga);
}
async function entrarPanel(desdeEncuesta) {
  const base = definicionRuta(estadoApp.pila[0].dataset.ruta);
  if (base.modo === 'oyente') estadoApp.ultimaOyente = estadoApp.pila[0].dataset.ruta;
  if (desdeEncuesta) await girar(vistaSuperior(), { opacity: 1 }, { opacity: 0 }, 380);
  const ms = movimientoReducido.matches ? 600 : (estadoApp.primeraEntrada ? 1900 : 1140);
  estadoApp.primeraEntrada = false;
  await cargaPanel(ms, () => cambiarRaiz('mis-series', { dur: 0 }));
  brilloCreador(520);
}
const entrarCreador = () => (estadoApp.ocupado ? undefined : (estadoApp.terminos ? entrarPanel() : irAVista('encuesta-bienvenida')));
const salirCreador = () => (estadoApp.ocupado ? undefined : cargaPanel(movimientoReducido.matches ? 600 : 1140, () => cambiarRaiz(estadoApp.ultimaOyente || 'inicio', { dur: 0 })));
function pintarPregunta(vista) {
  const n = estadoApp.encuesta.n || 1, q = datosApp.encuesta[n - 1], respuesta = estadoApp.encuesta.resp[n], segmentos = buscar('.rm-segmentos', vista);
  buscar('.rm-encuesta__ante', vista).textContent = `PREGUNTA ${n} DE 5${q.obligatoria ? '' : ' · OPCIONAL'}`; buscar('.rm-encuesta h1', vista).textContent = q.t;
  buscar('.rm-encuesta__texto', vista).textContent = q.p; todos('span', segmentos).forEach((s, i) => { s.className = i < n ? 'rm-segmentos--hecho' : ''; });
  segmentos.setAttribute('aria-label', `Pregunta ${n} de 5`); segmentos.setAttribute('aria-valuenow', String(n));
  todos('.rm-respuestas .rm-boton', vista).forEach((b) => b.setAttribute('aria-pressed', String(respuesta !== undefined && respuesta === (b.dataset.accion === 'encuesta-si'))));
  const aviso2 = buscar('[data-encuesta-aviso]', vista);
  if (aviso2) aviso2.hidden = !(respuesta === false && q.obligatoria);
}
function pintarDeclaracion(vista) {
  todos('a.rm-pregunta-fila', vista).forEach((fila, i) => {
    const r = estadoApp.encuesta.resp[i + 1], chip = buscar('.rm-estado', fila);
    if (!chip) return;
    chip.className = `rm-estado rm-estado--${r === true ? 'publicado' : (r === false && datosApp.encuesta[i].obligatoria ? 'rechazado' : 'borrador')} pie-fuerte`;
    chip.innerHTML = `${icono(r === true ? 'circle-check' : (r === false ? 'circle-x' : 'circle'))}<span></span>`;
    chip.lastChild.textContent = r === true ? 'Sí' : (r === false ? 'No' : 'Sin responder');
  });
  const aceptar = buscar('[data-accion="encuesta-aceptar"]', vista), ok = [1, 2, 3, 5].every((k) => estadoApp.encuesta.resp[k] === true);
  if (!aceptar) return;
  if (ok) { aceptar.removeAttribute('aria-disabled'); delete aceptar.dataset.aviso; }
  else { aceptar.setAttribute('aria-disabled', 'true'); aceptar.dataset.aviso = 'Responde «Sí» en las preguntas obligatorias'; }
}
function responder(si) {
  const vista = vistaSuperior(), n = estadoApp.encuesta.n, q = datosApp.encuesta[n - 1];
  estadoApp.encuesta.resp[n] = si; pintarPregunta(vista);
  if (!si && q.obligatoria) return;
  setTimeout(() => {
    if (vistaSuperior() !== vista) return;
    if (estadoApp.encuesta.volverDecl || n === 5) { estadoApp.encuesta.volverDecl = false; reemplazarVista('encuesta-declaracion'); }
    else { estadoApp.encuesta.n = n + 1; reemplazarVista('encuesta-pregunta'); }
  }, 380);
}
function contarSeries(vista) {
  const cuenta = buscar('.rm-pestana__cuenta', vista);
  if (cuenta) cuenta.textContent = String(tarjetasDe(vista).length);
}
function pasarARevision(vista, titulo, datos) {
  const modelo = tarjetaDe(vista, 'Lienzo Sonoro') || buscar('article.rm-tarjeta-serie', vista), previa = tarjetaDe(vista, titulo);
  if (datos.publicada) { if (previa && !previa.dataset.filtros.includes('revision')) previa.dataset.filtros += ' revision'; return; }
  if (!modelo) return;
  const nueva = modelo.cloneNode(true), alerta = buscar('.rm-alerta .metadato', nueva), borrar = buscar('.rm-boton-icono--peligro', nueva);
  nueva.setAttribute('aria-label', titulo); Object.assign(nueva.dataset, { serie: titulo, filtros: 'todas revision', eliminarTexto: datos.eliminar });
  buscar('.rm-tarjeta-serie__banda img', nueva).setAttribute('src', datos.portada); buscar('.rm-tarjeta-serie__meta', nueva).textContent = `${datos.cat} · ${datos.caps}`;
  buscar('.rm-tarjeta-serie__titulo', nueva).textContent = titulo;
  if (alerta) alerta.textContent = 'Enviada a moderación hace un momento. Te avisaremos cuando esté publicada.';
  if (borrar) { borrar.setAttribute('aria-label', `Eliminar «${titulo}»`); borrar.dataset.capa = datos.capa; }
  if (previa) previa.replaceWith(nueva);
  else if (buscar('article.rm-tarjeta-serie', vista)) buscar('article.rm-tarjeta-serie', vista).before(nueva);
  else vista.querySelector('main').appendChild(nueva);
  marcarZonas(nueva); contarSeries(vista);
}
function aplicarMisSeries(vista) {
  tarjetasDe(vista).forEach((a) => { if (a.dataset.serie && estadoApp.eliminadas[a.dataset.serie]) a.remove(); });
  Object.keys(estadoApp.enviadas).forEach((t) => { if (!estadoApp.eliminadas[t]) pasarARevision(vista, t, estadoApp.enviadas[t]); }); contarSeries(vista);
}
function prepararEliminarSerie(capa, origen) {
  const tarjeta = origen && origen.closest && origen.closest('article.rm-tarjeta-serie'), boton = buscar('[data-accion="eliminar-serie"]', capa);
  if (!tarjeta || !boton || boton.dataset.n === tarjeta.dataset.serie) return;
  boton.dataset.n = tarjeta.dataset.serie; buscar('.rm-hoja__titulo', capa).textContent = `¿Eliminar «${tarjeta.dataset.serie}»?`;
  if (tarjeta.dataset.eliminarTexto) buscar('.rm-hoja__texto', capa).textContent = tarjeta.dataset.eliminarTexto;
}
function eliminarSerie(boton) {
  const titulo = boton.dataset.n, borrador = /borrador/i.test(boton.textContent);
  estadoApp.eliminadas[titulo] = true;
  delete estadoApp.enviadas[titulo];
  cerrarModal();
  const quitar = () => {
    const vista = vistaSuperior(), tarjeta = vista && tarjetaDe(vista, titulo);
    if (tarjeta) plegarElemento(tarjeta).then(() => contarSeries(vista));
    aviso(borrador ? 'Borrador eliminado' : 'Serie eliminada');
  };
  if (vistaSuperior() && vistaSuperior().dataset.ruta === 'mis-series') quitar(); else volverAVista('mis-series').then(quitar);
}
function pintarSugeridas(vista, categoria) {
  const rotulo = todos('p.pie', vista).find((p) => /^Sugeridas para /.test(p.textContent)), lista = rotulo && rotulo.nextElementSibling;
  if (!rotulo) return;
  const cat = categoria || rotulo.textContent.replace(/^Sugeridas para /, '');
  rotulo.textContent = `Sugeridas para ${cat}`;
  if (!lista || !lista.matches('ul.rm-chips')) return;
  const usadas = etiquetasDe(vista).map((b) => b.textContent.trim().toLowerCase()), libres = (datosApp.sugeridas[cat] || []).filter((t) => !usadas.includes(t.toLowerCase()));
  lista.innerHTML = libres.map((t) => `<li><button aria-pressed="false" class="rm-chip pie-fuerte" data-accion="agregar-sugerida" type="button">${icono('plus')}${escaparHtml(t)}</button></li>`).join('');
  rotulo.hidden = lista.hidden = !libres.length; marcarZonas(lista);
}
function pintarFicha(vista) {
  const pasos = todos('.rm-pasos .rm-paso', vista);
  if (!pasos.length) return;
  const titulo = (campoDe(vista, 'ns-titulo') || { value: '' }).value.trim(), sinopsis = (campoDe(vista, 'ns-sinopsis') || { value: '' }).value.trim(), etiquetas = etiquetasDe(vista).length;
  const hechos = [Boolean(buscar('.rm-portada-elegida img', vista)), Boolean(titulo), Boolean(sinopsis), etiquetas > 0], n = hechos.filter(Boolean).length;
  pasos.forEach((li, i) => {
    li.classList.toggle('rm-paso--hecho', hechos[i]);
    if (buscar('.rm-oculto', li)) buscar('.rm-oculto', li).textContent = hechos[i] ? ' listo' : ' pendiente';
    ponerIcono(li, hechos[i] ? 'circle-check' : 'circle');
  });
  const cabecera = buscar('.rm-lista-pasos__cabecera', vista), progreso = buscar('.rm-lista-pasos .rm-progreso', vista), conteo = todos('.rm-seccion-form__cabecera .pie', vista).find((p) => / de 5$/.test(p.textContent));
  if (cabecera) { buscar('h2', cabecera).textContent = n === 4 ? 'Listo para enviar' : 'Completa la ficha para enviarla'; buscar('.pie-fuerte', cabecera).textContent = `${n} de 4`; }
  if (progreso) { progreso.setAttribute('aria-valuenow', String(n)); buscar('.rm-progreso__valor', progreso).style.width = `${n * 25}%`; }
  if (conteo) conteo.textContent = `${etiquetas} de 5`;
  const previa = buscar('.rm-vista-previa__texto', vista), enviar = buscar('.rm-acciones-form .rm-boton--principal', vista);
  if (previa) {
    const pies = todos('.pie', previa);
    if (buscar('.titulo-serie', previa)) buscar('.titulo-serie', previa).textContent = titulo || 'Sin título';
    if (pies.length > 1) pies[pies.length - 1].textContent = sinopsis ? recortarTexto(sinopsis, 58) : 'Falta la sinopsis';
  }
  if (!enviar) return;
  if (n === 4) { enviar.removeAttribute('aria-disabled'); enviar.removeAttribute('aria-describedby'); enviar.textContent = 'Enviar a revisión'; enviar.dataset.capa = 'serie-enviar'; }
  else {
    enviar.setAttribute('aria-disabled', 'true');
    if (cabecera) enviar.setAttribute('aria-describedby', buscar('h2', cabecera).id);
    delete enviar.dataset.capa;
    enviar.textContent = 4 - n === 1 ? 'Falta 1 paso' : `Faltan ${4 - n} pasos`;
  }
  marcarZonas(enviar.parentElement);
}
function agregarEtiqueta(vista, texto) {
  const etiqueta = normalizarEtiqueta(texto), actuales = etiquetasDe(vista);
  if (!etiqueta) return aviso('Escribe una etiqueta') && false;
  if (actuales.some((b) => b.textContent.trim().toLowerCase() === etiqueta.toLowerCase())) return aviso(`Ya agregaste ${etiqueta}`) && false;
  if (actuales.length >= 5) return aviso('Puedes agregar hasta 5 etiquetas') && false;
  let lista = buscar('ul[aria-label="Etiquetas de la serie"]', vista);
  const cabecera = todos('.rm-seccion-form__cabecera', vista).find((c) => /Etiquetas/.test(c.textContent));
  if (!lista && !cabecera) return false;
  if (!lista) { lista = nodoHtml('<ul aria-label="Etiquetas de la serie" class="rm-chips"></ul>'); cabecera.after(lista); }
  const li = nodoHtml(`<li><button aria-label="Quitar la etiqueta ${etiqueta}" aria-pressed="true" class="rm-chip pie-fuerte" data-accion="quitar-etiqueta" type="button">${escaparHtml(etiqueta)}${icono('x')}</button></li>`);
  lista.appendChild(li); marcarZonas(li); pintarSugeridas(vista); pintarFicha(vista);
  return true;
}
function enviarRevision() {
  cerrarModal();
  const vista = vistaSuperior(), ruta = vista ? vista.dataset.ruta : '', imagen = buscar('.rm-portada-elegida img', vista);
  const categoria = ((buscar('.rm-cat-opcion[aria-checked="true"] .pie-fuerte', vista) || {}).textContent || '').trim(), titulo = ((campoDe(vista, 'ns-titulo') || {}).value || '').trim();
  if (rutasEdicion[ruta]) {
    estadoApp.enviadas[rutasEdicion[ruta]] = { publicada: true };
    return volverAtras().then(() => aviso('Cambios enviados a revisión'));
  }
  const borrador = ruta === 'editar-borrador', nombre = borrador ? 'Clase Abierta' : titulo;
  estadoApp.enviadas[nombre] = {
    portada: imagen ? imagen.getAttribute('src') : '', cat: categoria, caps: borrador ? '1 capítulo' : 'Sin capítulos', capa: borrador ? 'serie-eliminar-lienzo' : 'serie-eliminar-memoria',
    eliminar: `Se cancelará la revisión${borrador ? ' y se borrará su capítulo' : '. Todavía no tiene capítulos ni reseñas'}. Esta acción no se puede deshacer.`
  };
  return volverAVista('mis-series').then(() => {
    const lista = vistaSuperior();
    if (lista && lista.dataset.ruta === 'mis-series') pasarARevision(lista, nombre, estadoApp.enviadas[nombre]);
    aviso('Serie enviada a revisión');
  });
}
function usarImagen(boton) {
  const capa = raizDe(boton), elegida = buscar('[role="radio"][aria-checked="true"]', capa), imagen = elegida && buscar('img', elegida), src = imagen && imagen.getAttribute('src');
  const deSerie = /Portada de la serie/.test(elegida ? elegida.getAttribute('aria-label') : '');
  cerrarModal();
  const vista = vistaSuperior(), contenedor = vista && buscar('.rm-portada-elegida', vista);
  if (!src || !contenedor) return;
  const nombre = buscar('.rm-portada-elegida__texto .cuerpo-fuerte', contenedor), pie = buscar('.rm-portada-elegida__texto .pie', contenedor), accion = buscar('.rm-portada-elegida__texto button', contenedor);
  buscar('img', contenedor).setAttribute('src', src);
  if (/^subir-|^mejora-listo/.test(vista.dataset.ruta)) {
    const texto = accion && obtenerUltimoNodoTexto(accion);
    if (nombre) nombre.textContent = deSerie ? 'Se usa la portada de la serie' : 'Portada propia del capítulo';
    if (pie) pie.textContent = deSerie ? 'Opcional. Elige una imagen si este capítulo tiene su propia portada.' : 'Se mostrará en este capítulo en lugar de la de la serie.';
    if (texto) texto.nodeValue = deSerie ? 'Elegir' : 'Cambiar';
  } else {
    if (nombre) nombre.textContent = limpiarNombreArchivo(src);
    if (buscar('.rm-vista-previa img', vista)) buscar('.rm-vista-previa img', vista).setAttribute('src', src);
    pintarFicha(vista);
  }
  aviso(deSerie ? 'Se usará la portada de la serie' : 'Portada actualizada');
}
function pintarVersionEnviada(vista) {
  const rechazo = buscar('.rm-bloque-temporada .rm-alerta--rechazo', vista), nota = buscar('.rm-bloque-temporada .rm-nota-bloqueo', vista), textoNota = nota && obtenerUltimoNodoTexto(nota);
  if (rechazo) {
    rechazo.replaceWith(nodoHtml(`<div class="rm-alerta rm-alerta--revision">${extraerSvgPlantilla('.rm-alerta--revision svg', 'pr-v-mis-series')}<span class="rm-alerta__texto"><span class="metadato">La nueva versión de T2 · Cap. 6 está en moderación.</span>`
      + '<span class="rm-alerta__detalle pie">Te avisaremos cuando la revisen. Puede tardar hasta 72 horas.</span></span></div>'));
  }
  todos('.rm-bloque-temporada button[aria-disabled="true"]', vista).forEach((b) => { b.dataset.aviso = 'El capítulo 6 está en moderación'; });
  if (textoNota) textoNota.nodeValue = 'El capítulo 6 está en moderación. Cuando lo aprueben, podrás subir el capítulo 7 o finalizar la temporada.';
  todos('li.rm-cap-admin', vista).filter((li) => buscar('.rm-cap-admin__texto .cuerpo-fuerte', li).textContent.trim() === 'Puente peatonal').forEach((li) => {
    const estado = buscar('.rm-estado', li), pie = buscar('.rm-cap-admin__texto .pie', li);
    if (estado) estado.outerHTML = `<span class="rm-estado rm-estado--revision pie-fuerte">${extraerSvgPlantilla('.rm-estado--revision svg', 'pr-v-mis-series')}En revisión</span>`;
    if (pie) pie.textContent = 'Nueva versión enviada';
  });
}
function enviarCapitulo() {
  const vista = vistaSuperior(), programado = vista && vista.programado, trad = vista && vista.trad;
  if (!trad) return volverAVista('administrar-memoria').then(() => aviso(`Capítulo enviado a moderación${programado ? `. Se publicará el ${programado.texto}` : ''}`));
  estadoApp.tradRevision[trad.serie] = trad.n;
  return volverAVista(trad.admin).then(() => { pintarAdminIdioma(vistaSuperior()); repintarTarjetas(); aviso(`Capítulo ${trad.n} en ${trad.nombre} enviado a moderación`); });
}
function programarPreparar(capa) {
  const vista = vistaSuperior();
  if (!estadoApp.progVolver) estadoApp.prog = vista && vista.programado ? { rapido: vista.programado.rapido, otra: vista.programado.otra, hora: vista.programado.hora } : null;
  estadoApp.progVolver = false; // si volvemos del calendario conservamos la fecha temporal
  aplicarProgramacion(capa, estadoApp.prog, Boolean(vista && vista.programado));
}
function prepararFechaPrograma(capa) {
  const seleccion = estadoApp.prog && estadoApp.prog.otra ? new Date(estadoApp.prog.otra) : null, base = seleccion || new Date(2026, 10, 1);
  estadoApp.cal = { anio: base.getFullYear(), mes: base.getMonth(), seleccion }; pintarCalendario(capa, estadoApp.cal);
}
function programarListo(boton) {
  const capa = raizDe(boton), dia = buscar('.rm-chip--dia[aria-checked="true"]', capa), hora = (buscar('.rm-segmentado [aria-checked="true"]', capa) || { textContent: '' }).textContent.trim();
  const partes = dia ? todos('span', dia).map((x) => x.textContent.trim()) : ['', ''], textoDia = partes[0] === 'Mañana' ? `mañana ${partes[1]}` : `${partes[0].toLowerCase()} ${partes[1]}`, prog = leerProgramacion(capa);
  cerrarModal(); estadoApp.prog = null;
  const vista = vistaSuperior();
  if (vista) { vista.programado = { rapido: prog.rapido, otra: prog.otra, hora, texto: `${textoDia} a las ${hora}` }; pintarEstadoProgramado(vista, textoDia, hora); }
  aviso(`Se publicará el ${textoDia} a las ${hora}`);
}
function confirmarFecha() {
  const seleccion = estadoApp.cal && estadoApp.cal.seleccion;
  if (!seleccion) return aviso('Elige un día en el calendario');
  const programa = estadoApp.prog || { ...esquemaPrograma }, rapido = fechasRapidas.findIndex((f) => esMismaFecha(f, seleccion));
  Object.assign(programa, { rapido, otra: rapido >= 0 ? null : seleccion.getTime() }); estadoApp.prog = programa; estadoApp.progVolver = true;
  return cambiarModal('programar');
}
function cambiarMes(boton) {
  const cal = estadoApp.cal, f = new Date(cal.anio, cal.mes + (Number(boton.dataset.n) || 0), 1);
  if (f < new Date(fechaMinimaCalendario.getFullYear(), fechaMinimaCalendario.getMonth(), 1) || f > fechaMaximaCalendario) return;
  Object.assign(cal, { anio: f.getFullYear(), mes: f.getMonth() }); pintarCalendario(raizDe(boton), cal);
}
function quedanMas(boton, seccion) {
  const quedan = todos('[data-mas][hidden]', seccion).filter((el) => !el.matches('.rm-grupo-resenas__cabecera')).length, n = Math.min(Number(boton.dataset.n) || 5, quedan), texto = obtenerUltimoNodoTexto(boton);
  if (!quedan) return boton.remove();
  if (texto && /quedan/.test(texto.nodeValue)) texto.nodeValue = `Mostrar ${n} más · quedan ${quedan}`;
  else if (texto && /reseñas/.test(texto.nodeValue)) texto.nodeValue = `Ver ${n}${n === 1 ? ' reseña más' : ' reseñas más'}`;
  return undefined;
}
function mostrarMas(boton) {
  const seccion = boton.closest('section') || raizDe(boton), n = Number(boton.dataset.n) || 5;
  todos('[data-mas][hidden]', seccion).filter((el) => !el.matches('.rm-grupo-resenas__cabecera')).slice(0, n).forEach((el) => {
    let c = el.previousElementSibling;
    el.hidden = false;
    el.removeAttribute('data-mas');
    while (c && !c.classList.contains('rm-grupo-resenas__cabecera') && c.matches('article')) c = c.previousElementSibling;
    if (c && c.classList.contains('rm-grupo-resenas__cabecera')) { c.hidden = false; c.removeAttribute('data-mas'); }
    animarElemento(el, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], 260);
  });
  if (seccion.querySelector('article.rm-resena')) filtrarResenas(raizDe(boton));
  quedanMas(boton, seccion);
}
function ordenarCapitulos(boton) {
  const elegido = buscar('[role="radio"][aria-checked="true"] .cuerpo-fuerte', raizDe(boton)), modo = elegido ? elegido.textContent.trim() : 'Recientes';
  cerrarModal();
  const vista = vistaSuperior(), lista = vista && buscar('section[aria-labelledby^="cpc-t"] ol.rm-filas', vista);
  if (!lista) return;
  const items = todos('li', lista), visibles = items.filter((li) => !li.hidden).length, orden = buscar('section[aria-labelledby^="cpc-t"] button.rm-orden', vista), texto = orden && obtenerUltimoNodoTexto(orden), mas = botonMas(lista.parentElement);
  items.sort((a, b) => {
    const x = datosCap(a), y = datosCap(b);
    if (modo === 'Mejor calificados') return y.nota - x.nota || y.cuantas - x.cuantas;
    if (modo === 'Peor calificados') return x.nota - y.nota || x.cuantas - y.cuantas;
    return modo === 'Más reseñas' ? y.cuantas - x.cuantas || y.nota - x.nota : (Number(y.t) - Number(x.t)) || (y.n - x.n);
  }).forEach((li, i) => { lista.appendChild(li); li.hidden = i >= visibles; if (i < visibles) li.removeAttribute('data-mas'); else li.setAttribute('data-mas', ''); });
  if (texto) texto.nodeValue = { 'Mejor calificados': 'Mejor nota', 'Peor calificados': 'Peor nota' }[modo] || modo;
  if (orden) orden.setAttribute('aria-label', `${modo}, cambiar orden`);
  if (mas) quedanMas(mas, lista.parentElement);
}
function buscarCapitulo(campo) {
  const consulta = campo.value.trim().toLowerCase(), seccion = campo.closest('section'), mas = botonMas(seccion);
  todos('ol.rm-filas > li', seccion).forEach((li) => {
    const titulo = ((buscar('.rm-cap-nota__texto .cuerpo-fuerte', li) || {}).textContent || '').toLowerCase();
    li.hidden = consulta ? !titulo.includes(consulta) : li.hasAttribute('data-mas');
  });
  if (mas) mas.hidden = Boolean(consulta);
}
function hidratar(raiz) {
  const ruta = raiz.dataset && raiz.dataset.ruta;
  if (ruta === 'encuesta-pregunta') pintarPregunta(raiz);
  if (ruta === 'encuesta-declaracion') pintarDeclaracion(raiz);
  if (ruta === 'mis-series') aplicarMisSeries(raiz);
  if (ruta === 'administrar' && estadoApp.versionEnviada) pintarVersionEnviada(raiz);
}

export function inicializarSeriesCreador() {
  registrarHidratadorVista(hidratar);
  registrarPreparadorModal(['serie-eliminar', 'serie-eliminar-cuentos', 'serie-eliminar-memoria', 'serie-eliminar-lienzo', 'serie-eliminar-clase'], prepararEliminarSerie);
  registrarPreparadorModal('programar', programarPreparar); registrarPreparadorModal('programar-fecha', prepararFechaPrograma);
  registrarPreparadorModal('elegir-portada-serie', (capa) => {
    const vista = vistaSuperior(), imagen = vista && buscar('.rm-portada-elegida img', vista), src = imagen && imagen.getAttribute('src');
    if (src) todos('.rm-galeria__foto', capa).forEach((foto) => { if (buscar('img', foto).getAttribute('src') === src) elegirOpcion(foto); });
  });
  registrarObservadorEntrada((ev) => {
    const campo = ev.target;
    if (/^ns-(titulo|sinopsis)/.test(campo.id)) pintarFicha(raizDe(campo));
    if (/^mis-buscar/.test(campo.id)) filtrarMisSeries(raizDe(campo));
  });
  registrarObservadorTeclado((ev) => {
    const campo = ev.target;
    if (ev.key !== 'Enter' || !campo.matches('input[aria-label="Añadir etiqueta"]')) return false;
    ev.preventDefault();
    if (agregarEtiqueta(raizDe(campo), campo.value)) campo.value = '';
    return true;
  });
  registrarObservadorEntrada((ev) => { if (/^cpc-buscar/.test(ev.target.id)) buscarCapitulo(ev.target); });
  registrarAcciones({
    'mostrar-mas': mostrarMas,
    'orden-resenas': ordenarCapitulos,
    'temporada-resenas': (boton) => {
      const seccion = boton.closest('section'), mas = botonMas(seccion);
      elegirEnGrupo(boton, boton.closest('ul'));
      todos('ol.rm-filas > li', seccion).forEach((li) => { li.hidden = boton.dataset.n ? datosCap(li).t !== boton.dataset.n : li.hasAttribute('data-mas'); });
      if (mas) mas.hidden = Boolean(boton.dataset.n);
    },
    'encuesta-comenzar': () => { Object.assign(estadoApp.encuesta, { n: 1, volverDecl: false }); reemplazarVista('encuesta-pregunta'); },
    'encuesta-si': () => responder(true),
    'encuesta-no': () => responder(false),
    'encuesta-anterior': () => {
      if (vistaSuperior().dataset.ruta === 'encuesta-declaracion') { estadoApp.encuesta.n = 5; return reemplazarVista('encuesta-pregunta'); }
      if (estadoApp.encuesta.n > 1) { estadoApp.encuesta.n -= 1; return reemplazarVista('encuesta-pregunta'); }
      return reemplazarVista('encuesta-bienvenida');
    },
    'encuesta-ir': (enlace) => { Object.assign(estadoApp.encuesta, { n: Number(enlace.dataset.n), volverDecl: true }); reemplazarVista('encuesta-pregunta'); },
    'encuesta-aceptar': () => { estadoApp.terminos = true; entrarPanel(true); },
    'encuesta-rechazar': () => { Object.assign(estadoApp.encuesta, { resp: {}, n: 1 }); volverAtras(); },
    'entrar-creador': entrarCreador,
    'salir-creador': salirCreador,
    'filtro-series': (boton) => { seleccionarPestana(boton); filtrarMisSeries(raizDe(boton)); },
    'borrador-serie': (boton) => {
      const titulo = buscar('input.rm-campo__entrada', raizDe(boton));
      if (titulo && !titulo.value.trim()) return aviso('Escribe un título para guardar el borrador');
      return volverAtras().then(() => aviso('Borrador guardado'));
    },
    'titulo-capitulo': () => {},
    'enviar-capitulo': enviarCapitulo,
    'enviar-version': () => {
      estadoApp.versionEnviada = true;
      volverAVista('administrar').then(() => { const vista = vistaSuperior(); if (vista && vista.dataset.ruta === 'administrar') pintarVersionEnviada(vista); aviso('Nueva versión enviada a moderación'); });
    },
    'eliminar-serie': eliminarSerie,
    'agregar-etiqueta': (boton) => { const campo = buscar('input', boton.parentElement); if (campo && agregarEtiqueta(raizDe(boton), campo.value)) campo.value = ''; },
    'quitar-etiqueta': (boton) => {
      const vista = raizDe(boton), li = boton.closest('li'), lista = li.parentElement;
      girar(li, { opacity: 1 }, { opacity: 0 }, 160).then(() => { li.remove(); if (lista && !lista.children.length) lista.remove(); pintarSugeridas(vista); pintarFicha(vista); });
    },
    'agregar-sugerida': (boton) => agregarEtiqueta(raizDe(boton), boton.textContent),
    'categoria-form': (boton) => {
      elegirOpcion(boton);
      const vista = raizDe(boton), nombre = buscar('.pie-fuerte', boton).textContent.trim(), seccion = boton.closest('section'), cabecera = seccion && buscar('.rm-seccion-form__cabecera .pie', seccion), ante = buscar('.rm-vista-previa .antetitulo', vista);
      if (cabecera) cabecera.textContent = nombre;
      if (ante) ante.textContent = nombre.toUpperCase();
      pintarSugeridas(vista, nombre);
    },
    'enviar-revision': enviarRevision,
    'usar-imagen': usarImagen,
    'idioma-pub-listo': (boton) => {
      const elegido = buscar('[role="radio"][aria-checked="true"] .cuerpo-fuerte', raizDe(boton)), idioma = elegido ? elegido.textContent.trim() : 'Español';
      cerrarModal();
      const vista = vistaSuperior(), selector = vista && buscar('button.rm-selector .rm-selector__fila .cuerpo-fuerte', vista), pie = vista && todos('.rm-vista-previa__texto .pie', vista)[0];
      if (selector) selector.textContent = idioma;
      if (pie) pie.textContent = pie.textContent.replace(/ · .+$/, ` · ${idioma}`);
    },
    'programar-listo': programarListo,
    'otra-fecha': (boton) => { estadoApp.prog = leerProgramacion(raizDe(boton)); cambiarModal('programar-fecha'); },
    'cal-mes': cambiarMes,
    'cal-dia': (boton) => { estadoApp.cal.seleccion = new Date(Number(boton.dataset.fecha)); todos('.rm-calendario__dia', raizDe(boton)).forEach((d) => d.setAttribute('aria-pressed', String(d === boton))); },
    'cal-cancelar': () => { estadoApp.progVolver = true; cambiarModal('programar'); },
    'cal-confirmar': confirmarFecha,
    'quitar-fecha': () => {
      cerrarModal(); estadoApp.prog = null;
      const vista = vistaSuperior();
      if (vista) { delete vista.programado; pintarSinProgramacion(vista); }
      aviso('Se publicará al aprobarse');
    }
  });
}
