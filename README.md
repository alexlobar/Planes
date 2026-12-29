# Planes

Un juego rápido para decidir qué hacemos hoy: se elige el mood, salen rondas de cuatro ideas contrarreloj y la que gana se apunta como plan. Con histórico, ideas para la próxima y días por delante.

Versión documentada: **0.2.0** · esquema de datos **1**.

## Cómo se juega

1. En **Jugar** se eligen de uno a tres moods (o *Sorpréndeme*, que los mete todos).
2. Dos preguntas rápidas: casa o calle, y cuánto gastamos.
3. Hasta cuatro **rondas de cuatro ideas**. Se elige una de cada; si se acaba el tiempo, elige el azar. También vale *Ninguna de estas*.
4. Las ganadoras van a **la final**, y de ahí sale el plan: *Lo hacemos hoy* u *Otro día*. Las que se quedaron a las puertas se guardan para la próxima con el corazón.

En el PC las respuestas también se eligen con las teclas 1 a 4.

## Cada uno en su móvil

1. En **Jugar → Mandar partida** se elige el día y se manda un enlace por el chat. Lleva todas tus ideas y tus moods (las notas no).
2. Tu pareja lo toca, elige su mood y juega en su móvil. No hace falta que tenga la app instalada: se abre en el navegador.
3. Al terminar pulsa **Mandar** y te llega otro enlace. Al tocarlo ves qué ha elegido, con qué mood y qué otras ideas le gustan. *Apuntar* lo pone en tus *Días*.

Cualquier plan se puede mandar igual, desde *Cambiar plan → Mandar* o desde el aviso que sale al apuntarlo. Si se manda otra vez con cambios, al otro le sale *Cambiarlo* en vez de duplicarse.

**En el iPhone**, un enlace se abre en Safari aunque la app esté instalada, y Safari guarda los datos aparte. Copia el enlace y pégalo en *Ajustes → Pegar un enlace*.
## Las pantallas

- **Jugar:** el juego. Arriba salen los planes de hoy y los que ya pasaron, con la pregunta *¿Lo hicisteis?*
- **Días:** los planes con fecha. *Varios días* crea un grupo (un puente, unas vacaciones) con un hueco por día; cada hueco se rellena a mano o jugando.
- **Histórico:** lo hecho, por meses, con corazones y lo que queráis recordar. *Repetir* lo devuelve a ideas.
- **Ideas:** el bote del que tira el juego. Trae 52 para empezar; se cambian, se borran y se añaden. En *Moods* se crean o cambian los moods.
- **Ajustes:** vuestros nombres, pegar un enlace, tiempo por ronda, sonido, copias, tema y versión.

## Usarla

- **En el PC:** doble clic en `index.html`.
- **En el móvil:** hay que publicarla (abajo), abrirla en Chrome e instalarla desde *Ajustes → Instalar Planes*. El menú de Chrome puede decir «ya está instalada» por culpa de tus otras apps: usa el botón de la app.
- Los datos se quedan en cada dispositivo. Los planes van de uno a otro por enlace; para llevarlo todo a otro móvil, *Guardar copia* e *Importar → Juntar*.

## Publicarla en GitHub Pages

1. Crea un repositorio público llamado `Planes` y entra en *Add file → Upload files*.
2. Entra **dentro** de la carpeta `Planes`, selecciona todo y arrástralo.
3. *Commit changes*. En *Settings → Pages*, rama `main`, carpeta `/ (root)`.
4. A los 2 o 3 minutos estará en `https://alexlobar.github.io/Planes/`. Compruébalo desde `Plantillas`:

```powershell
.\Comprobar-publicacion.ps1 Planes
```

No subas nunca tus copias (`planes-….txt` o `.json`): el repositorio es público.

**Cada versión nueva** cambia el número en tres sitios, que tienen que coincidir: `VERSION` en `js/utils.js`, `CACHE` en `sw.js` y `data-build` en `index.html`. Se suben todos los archivos juntos.

## Archivos

Se cargan en este orden y cada uno usa los de arriba:

| Archivo | Qué hace |
|---|---|
| `js/almacen.js`, `js/guardado.js` | Módulos comunes a tus apps. `guardado.js` no se toca; `almacen.js` lleva además la línea de Planes |
| `js/utils.js` | Versión, moods e ideas de partida, fechas y utilidades |
| `js/iconos.js` | Iconos y las cuatro formas del juego |
| `js/store.js` | Los datos: única capa que lee y escribe |
| `js/calc.js` | Las reglas: qué ideas entran, cómo se reparten y cómo se ordenan los días |
| `js/ui.js` | Ventanas, avisos y formularios |
| `js/copias.js` | Copias de seguridad |
| `js/enlaces.js` | Partidas y planes por enlace: hacerlos, leerlos, mandarlos y recibirlos |
| `js/planes.js` | El formulario de un plan, *¿qué tal fue?* y su fila |
| `js/jugar.js`, `dias.js`, `historico.js`, `ideas.js`, `ajustes.js` | Las pantallas |
| `js/app.js` | Arranque, navegación e instalación |

## Cómo se guarda

Un solo JSON en IndexedDB (base `planes`):

```js
{
  version: 1,
  ajustes: { avisoCopia: 7, yo: '', nombre: '', tiempo: 20, sonido: true },
  moods:   [{ id, nombre, emoji, tono, …comunes }],                                    // tono: 0 a 7, color de css
  ideas:   [{ id, texto, moods: [ids], donde: 'casa|fuera|igual', coste: 0 a 2, notas, proxima, …comunes }],
  planes:  [{ id, texto, moods: [ids], idea, fecha, hora, notas, jugado, hecho, nota: 1 a 5 o null, …comunes }],
  bloques: [{ id, nombre, desde, dias, notas, …comunes }]                              // «varios días»
}
// comunes: creado, editado, borrado (0 = no)
```

## Decisiones que conviene conocer

- **Un plan es una sola cosa** que pasa de *Días* a *Histórico* al marcarlo como hecho. No se copia de un sitio a otro.
- **Un plan es de un grupo de días por su fecha.** Si se mueve el primer día, sus planes sin hacer se mueven con él. Borrar el grupo no borra los planes.
- **El mood nunca se afloja.** Si con el sitio y el dinero salen menos de cuatro ideas, primero entra alguna más cara y luego las de cualquier sitio, y la app lo dice.
- **El sorteo no es puro azar:** lo marcado *para la próxima* sale antes, y lo hecho en los últimos 30 días, lo último.
- **Lo borrado se guarda 30 días** sin verse, para que juntar una copia antigua no lo resucite.
- **Los nombres no van en el código.** El repositorio es público: se escriben en Ajustes y solo viajan dentro de vuestros enlaces.
- **Los enlaces llevan los datos dentro, detrás de `#`.** El navegador no manda esa parte a GitHub ni a nadie: la ve quien tenga el enlace, es decir, vuestro chat.
- **Las 52 ideas de partida van en el enlace como una cifra**, por su puesto en la lista: por eso ocupa poco. En `utils.js` solo se pueden añadir ideas al final; cambiar o quitar una haría que un enlace enseñara otra cosa.
- **Un plan mandado tiene el mismo id en los dos móviles.** Recibirlo nunca quita que ya esté hecho ni su nota.

## Límites

- Los dos móviles no se sincronizan solos: pasa lo que se manda por enlace. Marcarlo como hecho, los corazones y los grupos de días son de cada uno.
- No se juega a la vez en directo: haría falta un servidor.
- No avisa de los planes: una web cerrada no puede poner recordatorios.
