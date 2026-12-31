# Planes

Un juego rápido para decidir qué hacemos hoy: se elige el mood, salen rondas de cuatro ideas contrarreloj y la que gana se apunta como plan. Con histórico, ideas para la próxima, días por delante, notas y sorpresas.

Versión documentada: **0.4.1** · esquema de datos **2**.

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

## Las sorpresas

Un mensaje, una foto o las dos cosas que le aparecen dentro de un sobre cuando abre la app.

1. **Ajustes → Sorpresas → Preparar una.** Se elige el día, se escribe y se añade la foto. *Ver cómo queda* la enseña igual que la verá.
2. **Descargar** da un fichero cifrado, `sorpresa-AAAA-MM-DD.txt`. **Abrir GitHub** lleva a donde se sube: se elige allí y *Commit changes*. Se pueden preparar varias y subirlas juntas.
3. A los pocos minutos, **Comprobar** dice si ya está.
4. **Solo la primera vez:** hay que mandarle el enlace que conecta los dos móviles. Lleva la clave. No le cuenta para qué es. Hasta que lo abra, si entra en *Ajustes* ve el apartado de Sorpresas; después desaparece de su móvil.

Le aparece la primera vez que abra la app con internet ese día o hasta un mes después, y luego se queda en *Histórico*. Si la subes tarde, le sale igual durante la semana siguiente. Si tiene algo a medias, el sobre espera. Si lo cierra sin abrirlo, vuelve la próxima vez.

- Hay **una por día**, y lo ya visto no cambia aunque se suba otra vez.
- Para quitar una ya subida hay que borrar también su fichero en GitHub.
- La clave y las fotos están solo en ese navegador: **no van en las copias de seguridad**. Si se borran sus datos, o si se preparan desde otro dispositivo, hay que mandar otra vez el enlace. Su móvil guarda varias claves, así que las anteriores siguen valiendo.

## Las pantallas

- **Jugar:** el juego. Arriba salen los planes de hoy y los que ya pasaron, con la pregunta *¿Lo hicisteis?*
- **Días:** los planes con fecha. *Varios días* crea un grupo (un puente, unas vacaciones) con un hueco por día; cada hueco se rellena a mano o jugando.
- **Histórico:** las sorpresas abiertas y lo hecho, por meses, con corazones y lo que queráis recordar. *Repetir* lo devuelve a ideas.
- **Ideas:** el bote del que tira el juego. Trae 133 para empezar: 52 para cualquier sitio, 42 de Madrid, 17 excursiones cerca y 22 escapadas por España. Se cambian, se borran y se añaden. En *Moods* se crean o cambian los moods.
- **Notas:** listas de cosas que hacer juntos, que se van tachando, y texto libre. Al tocar una cosa se le puede poner día o meterla en el juego; al tacharla, llevarla al histórico.
- **Ajustes,** con la rueda de arriba a la derecha en todas las pantallas: vuestros nombres, pegar un enlace, sorpresas, tiempo por ronda, sonido, copias, tema y versión.

## Usarla

- **En el PC:** doble clic en `index.html`.
- **En el móvil:** hay que publicarla (abajo), abrirla en Chrome e instalarla desde *Ajustes → Instalar Planes*. El menú de Chrome puede decir «ya está instalada» por culpa de tus otras apps: usa el botón de la app.
- Los datos se quedan en cada dispositivo. Los planes van de uno a otro por enlace; para llevarlo todo a otro móvil, *Guardar copia* e *Importar → Juntar*.

## Publicarla en GitHub Pages

1. Crea un repositorio público llamado `Planes` y entra en *Add file → Upload files*.
2. Entra **dentro** de la carpeta `Planes`, selecciona todo y arrástralo.
3. *Commit changes*. A partir de ahí GitHub publica solo: se ve en *Actions* con un punto amarillo y **no hay que cancelarlo**. En *Settings → Pages*, rama `main`, carpeta `/ (root)`.
4. A los 2 o 3 minutos estará en `https://alexlobar.github.io/Planes/`. Compruébalo desde `Plantillas`:

```powershell
.\Comprobar-publicacion.ps1 Planes
```

No subas nunca tus copias (`planes-….txt` o `.json`): el repositorio es público y no van cifradas. Las `sorpresa-….txt` sí se suben.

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
| `js/sorpresas.js` | Las sorpresas: prepararlas, cifrarlas, buscarlas al abrir y enseñar el sobre |
| `js/planes.js` | El formulario de un plan, *¿qué tal fue?* y su fila |
| `js/jugar.js`, `dias.js`, `historico.js`, `ideas.js`, `notas.js`, `ajustes.js` | Las pantallas |
| `js/app.js` | Arranque, navegación e instalación |

## Cómo se guarda

Un solo JSON en IndexedDB (base `planes`):

```js
{
  version: 2,
  semilla: 133,                // cuántas ideas de partida se han puesto ya
  ajustes: { avisoCopia: 7, yo: '', nombre: '', tiempo: 20, sonido: true },
  moods:   [{ id, nombre, emoji, tono, …comunes }],                                    // tono: 0 a 7, color de css
  ideas:   [{ id, texto, moods: [ids], donde: 'casa|fuera|igual', coste: 0 a 2, notas, proxima, …comunes }],
  planes:  [{ id, texto, moods: [ids], idea, fecha, hora, notas, jugado, hecho, nota: 1 a 5 o null, …comunes }],
  bloques: [{ id, nombre, desde, dias, notas, …comunes }],                             // «varios días»
  notas:   [{ id, titulo, texto, cosas: [{ id, texto, hecho }], …comunes }]            // desde el esquema 2
}
// comunes: creado, editado, borrado (0 = no)
```

Las sorpresas van en otra base, `planes-sorpresas`, con tres almacenes: `preparadas` y `recibidas` (una por fecha, con la foto en JPG) y `claves` (`mia` y las recibidas).

## Decisiones que conviene conocer

- **Un plan es una sola cosa** que pasa de *Días* a *Histórico* al marcarlo como hecho. No se copia de un sitio a otro.
- **Un plan es de un grupo de días por su fecha.** Si se mueve el primer día, sus planes sin hacer se mueven con él. Borrar el grupo no borra los planes.
- **El mood nunca se afloja.** Si con el sitio y el dinero salen menos de cuatro ideas, primero entra alguna más cara y luego las de cualquier sitio, y la app lo dice.
- **Los viajes de finde solo están en *Escapada*.** En los demás moods saldrían como plan para esa misma noche.
- **Al juntar una copia, una lista que está en los dos sitios suma lo de las dos.** Puede volver algo que habías borrado de ella; perder algo apuntado sería peor.
- **El sorteo no es puro azar:** lo marcado *para la próxima* sale antes, y lo hecho en los últimos 30 días, lo último.
- **Lo borrado se guarda 30 días** sin verse, para que juntar una copia antigua no lo resucite.
- **Los nombres no van en el código.** El repositorio es público: se escriben en Ajustes y solo viajan dentro de vuestros enlaces.
- **Los enlaces llevan los datos dentro, detrás de `#`.** El navegador no manda esa parte a GitHub ni a nadie: la ve quien tenga el enlace, es decir, vuestro chat.
- **Las ideas de partida nuevas llegan también a quien ya usa la app.** Se apunta hasta cuál se han puesto (`semilla`), así que las que hayáis borrado no vuelven. Las que no habéis tocado cogen también los retoques de cada versión.
- **Las ideas de partida van en el enlace como una cifra**, por su puesto en la lista: por eso ocupa poco. En `utils.js` se añaden al final; quitar una o cambiar de qué va haría que un enlace enseñara otra cosa.
- **Las sorpresas van cifradas** (AES-GCM de 256 bits) porque el repositorio es público: lo único que se ve es que hay un fichero y su día. La fecha va atada al contenido, y las fotos se reducen y pierden los datos que llevan dentro, como el sitio donde se hicieron.
- **El nombre del fichero es el día** para que su móvil sepa qué buscar sin servidor: mira hoy, los siete días de antes y los que lleve sin abrir la app.
- **Un plan mandado tiene el mismo id en los dos móviles.** Recibirlo nunca quita que ya esté hecho ni su nota.

## Límites

- Los dos móviles no se sincronizan solos: pasa lo que se manda por enlace. Marcarlo como hecho, los corazones y los grupos de días son de cada uno.
- No se juega a la vez en directo: haría falta un servidor.
- Las notas no se mandan por enlace: son de cada móvil.
- Los sitios se miraron en diciembre de 2026. Horarios, precios y reservas cambian: hay que confirmarlos antes de ir.
- No avisa de los planes ni de las sorpresas: una web cerrada no puede poner recordatorios. Se ven al abrirla.

## De dónde salen los planes

De Madrid y alrededores, resumidos con palabras propias:

- [Madrid City Tourism](https://www.madridcitytourism.com/editorial/planes-romanticos-madrid), [Salir](https://www.salir.com/planes-romanticos-en-madrid-art-2905.html) ([y esta](https://www.salir.com/que-hacer-en-madrid-en-pareja-art-677.html)), [Lowi](https://www.lowi.es/blog/planes-muy-simples-para-san-valentin), [¡Hola!](https://www.hola.com/guias/madrid/20260228885746/talleres-creativos-madrid-ceramica-perfume-cocteleria/), [Guía del Ocio](https://guiadelocio.es/madrid/4-bares-jugar-juegos-de-mesa/) e [IFEMA](https://www.ifema.es/visita-madrid/turismo/planes-originales-divertidos-madrid).
- La Maleta Inquieta: [miradores](https://lamaletainquieta.com/miradores-madrid/), [cuando llueve](https://lamaletainquieta.com/madrid-cuando-llueve/) y [rutas por la sierra](https://lamaletainquieta.com/rutas-senderismo-sierra-madrid/).
- Excursiones: [Escapada Rural](https://www.escapadarural.com/blog/rutas-de-senderismo-en-madrid/) y [Spain.info](https://www.spain.info/es/top/escapadas-naturaleza-madrid/).

Escapadas por España: [Trendencias](https://www.trendencias.com/viajes/35-escapadas-romanticas-espana-para-hacer-pareja-este-ano) y [Spain.info](https://www.spain.info/es/top/regala-escapada-lugares-romanticos-espana/).

Fuera a propósito: el Teleférico y el Palacio de Cristal del Retiro, cerrados por obras hasta 2027.
