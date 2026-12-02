# Rumoria · Prototipo interactivo

Prototipo navegable de la app Rumoria (pódcast y ficción sonora) con las pantallas del sistema de diseño y la lógica de `LOGICA.md`. Es HTML, CSS y JavaScript sin dependencias ni compilación: los datos son de prueba y todo ocurre en el navegador.

## Cómo abrirlo

Abre `index.html` con doble clic (Chrome, Edge, Firefox o Safari). Funciona sin conexión: las fuentes y las imágenes vienen incluidas.

Si prefieres servirlo, cualquier servidor estático sirve, por ejemplo:

```
cd Rumoria-prototipo
python -m http.server 8080      # o: npx serve .
```

y abre `http://localhost:8080`. Con un backend en Java puedes copiar la carpeta a `src/main/resources/static/` (Spring Boot) y se servirá tal cual.

A la izquierda está el panel de controles del prototipo: plan de la cuenta, tema, «Ir a una pantalla», «Mostrar zonas tocables», «Simular oyente menor de edad» y «Empezar de nuevo». No son funciones de la app: sirven para revisar estados (LOGICA sección 27).

## Estructura

```
index.html              Marco del prototipo + 186 plantillas: pr-v-* son pantallas y pr-c-* son capas (hojas, menús, lámina de notificaciones)
css/
  base.css              Reglas base de la página
  fuentes.css           @font-face de Manrope, Source Sans 3 e IBM Plex Mono (locales)
  tokens.css            Variables del sistema: colores del tema claro y oscuro, espacios, radios, tipografía
  componentes.css       Componentes del sistema de diseño (clases rm-*)
  prototipo.css         Solo del prototipo (clases pr-*): marco del teléfono, panel y transiciones
js/
  datos.js              Datos de prueba y configuración de pantallas (window.RUMORIA_DATOS)
  componentes.js        Comportamientos genéricos de componentes (window.Rumoria)
  prototipo.js          Navegación, estado y lógica de todas las pantallas
datos/
  datos-de-prueba.json  Los datos de dominio de datos.js en JSON, para sembrar la base de datos
img/                    Portadas, retratos y categorías (WebP)
fuentes/                Fuentes WOFF2 y sus licencias (SIL Open Font License 1.1)
```

## Cómo está hecho `prototipo.js`

- **Rutas y capas.** `RUMORIA_DATOS.rutas` y `.capas` dicen qué plantilla usa cada pantalla y cada hoja, por plan cuando cambia. `ir()`, `atras()`, `abrirCapa()` y `cerrarCapa()` manejan la pila de pantallas.
- **Estado.** Todo vive en el objeto `E` (`estadoInicial()`): plan, capítulo actual y posición, lo guardado (`guardada`), a quién sigue (`seguir`), idiomas elegidos por serie (`idiomas`), reseñas propias (`misResenas`), foto de perfil (`foto`), versiones de idioma del creador (`idiomaAdmin`, `tradRevision`), capítulos recientes (`recientes`), etc. «Empezar de nuevo» lo vuelve al inicio.
- **Toques.** Cada elemento tocable lleva `data-accion` (busca la función con ese nombre en `ACCIONES`), `data-ir` (abre una pantalla), `data-capa` (abre una hoja) o `data-atras`.
- **Al crear una pantalla**, `aplicarEstados()` la pinta con el estado: lo que suena, guardar y seguir, idioma de la serie, foto propia, Continuar escuchando, Recomendados, versiones de idioma, etc.

## Dónde se conecta el backend en Java

Hoy cada acción cambia el estado `E` en memoria. En la app real, cada una llama a la API y, con la respuesta, se pinta igual que ahora. Las tablas son las de `LOGICA.md` sección 26.

| En el prototipo (`prototipo.js`) | Qué hace | Tablas (LOGICA sección 26) |
|---|---|---|
| `RUMORIA_DATOS.series`, `.pistas`, `.resenas`, `.traducciones` | Catálogo de prueba | `series`, `seasons`, `chapters`, `reviews`, `series_translations`, `chapter_translations` |
| `login`, `login-proveedor`, `avatar-confirmar` | Iniciar sesión, registro y foto de perfil | `users`, `auth_identities`, `sessions` |
| `guardar` | Guardar o quitar de la Biblioteca | `library_saves` |
| `seguir` | Seguir o dejar de seguir a un creador (desde el perfil y la ficha) | `follows` |
| `alternarPista()`, `cambiarActual()`, `iniciarAvance()` | Reproducir, progreso y fin de capítulo | `playback_progress`, `listen_events` |
| `enCurso()` | Continuar escuchando: hasta 4 capítulos empezados, el que suena primero | `playback_progress` |
| `recomendar()` | Recomendados para ti (ver abajo) | `listen_events`, `library_saves`, `reviews`, `follows` |
| `idioma-listo` | Idioma elegido por serie | preferencia del usuario por serie |
| `publicar-resena` | Reseña propia («Tú · Ahora») | `reviews` |
| `responder`, `publicar-respuesta`, `util` | Responder y marcar útil (creador) | `review_replies`, `review_helpful` |
| `reportar` | Reportar un problema | `reports` |
| `descargar`, `eliminar-descarga` | Descargas (planes de pago) | `downloads` |
| `encuesta-*` | Activar el Modo Creador | `creator_terms_acceptances` |
| `enviar-revision`, `borrador-serie`, `eliminar-serie` | Ficha de serie, borrador y eliminar | `series`, `series_tags`, `moderation_reviews` |
| `enviar-capitulo`, `enviar-version`, `subir-traduccion` | Subir capítulo, nueva versión y capítulo traducido | `chapters`, `chapter_translations`, `moderation_reviews` |
| `idioma-borrador`, `idioma-chip`, `idioma-admin` | Versiones en otros idiomas (Mis series y Administrar) | `series_translations` |
| `guardar-estudio`, `generar`, `crear-voz` | Estudio de voz IA | `ai_projects`, `series_cast`, `voices`, `ai_usage` |
| `guardar-cobro`, `monto` | Método de cobro y retiro | `bank_accounts`, `payouts`, `wallet_ledger` |
| `elegir-plan` | Planes | `subscriptions` |

### Recomendados para ti: algoritmo de referencia

`recomendar()` da puntos a cada serie del catálogo:

- **Afinidad de categoría** con lo que la persona escuchó (×3), guardó (×2) o calificó (×1 a ×3 según las estrellas). La misma categoría vale 1; las afines, entre 0,3 y 0,9 (tabla `AFINES`, por ejemplo Terror y Suspenso 0,9).
- **+4** si sigue a quien la crea.
- **Desempate:** valoración y cantidad de reseñas.
- **No entran** las series propias, las ya escuchadas o guardadas ni, para menores, las explícitas. Como máximo 2 por categoría.
- **Motivo:** la señal que más suma («Porque escuchaste…», «Porque guardaste…», «Porque calificaste…», «Porque sigues a…» o «Popular en Rumoria»).

Conviene llevarlo al servidor (LOGICA: «recomendaciones por historial») y ajustar los pesos con datos reales.

## Lo que el prototipo simula

- La escucha avanza ×20 (LOGICA sección 27); el temporizador solo cambia la etiqueta.
- Moderación: los envíos quedan «En revisión»; no hay aprobación automática.
- Pagos, correos, descargas y audio son simulados; no se sube ni se reproduce ningún archivo.
- Los textos legales son de muestra.

## Pendientes de la lógica

- Hoja «Confirmar envío» antes de subir un capítulo (LOGICA sección 18.2).
- Seguidores del creador en la ficha de la serie, en lugar de @usuario (sección 7).
- Botón «Idiomas» en el reproductor (sección 8.1): el idioma se cambia desde la ficha de la serie.
- Por decisión de producto, Creadores en tendencia no lleva Seguir: se sigue desde el perfil.

---

Fuentes: Manrope, Source Sans 3 e IBM Plex Mono, con licencia SIL Open Font License 1.1 (textos en `fuentes/`). Ilustraciones y datos: de prueba, solo para este prototipo.
