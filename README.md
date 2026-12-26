# Guardianes del Rayo — para celular y tablet

Juego de naves vertical con arte de inspiración andina por tres ambientes de Catamarca: las **Yungas**, los **Valles y Quebradas** y la **Puna**. Tres pantallas por ambiente, nueve en total, cada una con su jefe.

**Jugar:** https://emilios81.github.io/guardianes-del-rayo/

Se instala como app desde el navegador (Chrome: ⋮ → *Agregar a la pantalla principal*; Safari: Compartir → *Agregar a inicio*). Las imágenes y la música se guardan la primera vez que se juega, y después anda sin conexión.

![Guardianes del Rayo](iconos/tarjeta.jpg)

**Creado por:** Dr. Emilio Villafañez. Escuela de Arqueología (UNCA) - Fundación Azara - CONICET.

## Los mundos 2.5D

En las nueve pantallas aparece en el suelo algo que se puede romper. Al romperlo, el mapa cambia de forma y se vuela en 3D cerca de un minuto:

- **Yungas:** un sello. El mapa se enrolla en un cilindro: el lomo entero de día, un túnel, y una serpiente enroscada.
- **Valles:** un tapón de rocas. Una cuesta por el filo del cerro, la quebrada, y la crecida de barro.
- **Puna:** una costra de sal, y el salar se cierra en un planeta; una de hielo, y se vuela por adentro de un ojo de agua; o un domo de lava, y se cae adentro de la caldera del Galán.

Si no le disparás, cede solo. Las pantallas se juegan planas si el teléfono no tiene WebGL2 (el dibujo 3D del navegador). Si el teléfono no llega a dibujar fluido, el 3D baja solo de resolución.

## Con el dedo

- **Mover:** apoyá el dedo en cualquier parte (lo cómodo es la zona de abajo) y deslizalo; la nave se corre lo mismo que el dedo. En los mundos 2.5D, izquierda y derecha giran alrededor de la forma, y ahí el dedo es una palanca: corrido apenas, la nave lo acompaña; corrido más, sigue girando sola hasta que el dedo vuelve un poco o se levanta. Se ajusta con `QUIETO`, `PLENO` y `GIRO` en `js/movil/tactil.js`.
- **Disparar:** mientras el dedo está apoyado.
- **⚡ Súper rayo**, **🌀 Tormenta** y **◎ Precisión** (más lento, muestra el núcleo): botones a la derecha. El súper se llena desde abajo y late cuando está listo.
- **II Pausa** y **🔊 Sonido**: a la izquierda.
- En el título se toca la pantalla (1, 2 o 3 de cada región) y la dificultad; tocar de nuevo la pantalla elegida (o el botón de abajo) despega.

La nave solo recibe daño en su **núcleo**. Tenés 3 vidas por partida y cada dificultad guarda su récord.

## Para actualizarla

El juego (`js/`, salvo `js/movil/`), las imágenes livianas (`assets-opt/`) y la música son los mismos del juego de la compu y se copian desde allá con `node tools/sincronizar-movil.js`, que además actualiza la versión de la copia sin conexión (`sw.js`). No se editan acá. Lo propio de la app está en `js/movil/`, `index.html`, `css/` e `iconos/`.
