# Guardianes del Rayo — para celular y tablet

Juego de naves vertical con arte de inspiración andina por tres ambientes de Catamarca: las **Yungas**, los **Valles y Quebradas** y la **Puna**, cada uno con su jefe guardián.

**Jugar:** https://emilios81.github.io/guardianes-del-rayo/

Se instala como app desde el navegador (Chrome: ⋮ → *Agregar a la pantalla principal*; Safari: Compartir → *Agregar a inicio*). Las imágenes y la música se guardan la primera vez que se juega, y después anda sin conexión.

## Con el dedo

- **Mover:** apoyá el dedo en cualquier parte (lo cómodo es la zona de abajo) y deslizalo; la nave se corre lo mismo que el dedo.
- **Disparar:** mientras el dedo está apoyado.
- **⚡ Súper rayo**, **🌀 Tormenta** y **◎ Precisión** (más lento, muestra el núcleo): botones a la derecha. El súper se llena desde abajo y late cuando está listo.
- **II Pausa** y **🔊 Sonido**: a la izquierda.
- En el título se toca el episodio y la dificultad; tocar de nuevo el episodio elegido (o el botón de abajo) despega.

La nave solo recibe daño en su **núcleo**. Tenés 3 vidas por partida y cada dificultad guarda su récord.

## Para actualizarla

El juego (`js/`, salvo `js/movil/`), las imágenes livianas (`assets-opt/`) y la música son los mismos del juego de la compu y se copian desde allá con `node tools/sincronizar-movil.js`, que además actualiza la versión de la copia sin conexión (`sw.js`). No se editan acá. Lo propio de la app está en `js/movil/`, `index.html`, `css/` e `iconos/`.
