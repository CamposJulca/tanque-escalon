# tanque-escalon

**¿Por qué las cosas tardan en reaccionar?** Una explicación visual, sin fórmulas, con un tanque que tiene un hueco.

**[Ver la página interactiva →](https://camposjulca.github.io/tanque-escalon/)**

![Abrir la llave de golpe: la prueba del escalón](figuras/escalon.gif)

## La historia en 8 escenas

1. **Un tanque con un hueco.** Mientras más lleno, más rápido sale el agua.
2. **El agua encuentra su nivel.** Cuando sale lo mismo que entra, el tanque se queda quieto: su *punto de operación*.
3. **Abrir la llave de golpe.** La *prueba del escalón*: de una sola curva se lee **K** (cuánto sube) y **τ** (qué tan rápido).
4. **Depende de qué tan lleno esté.** El mismo empujón produce reacciones distintas según el punto de operación.
5. **Una tubería larga.** El rato en que "no pasa nada": el *tiempo muerto*.
6. **Mirar con los ojos entrecerrados.** Con un sensor ruidoso que toma fotos espaciadas, la reacción rápida se pierde.
7. **Cuando entra más de lo que puede salir.** El tanque se rebosa: deja de acomodarse y solo se llena.
8. **¿Y esto qué tiene que ver con internet?** El tanque es una fila de mensajes en una red.

## Para los curiosos: el modelo

```
A · dh/dt = q_entra(t − L) − c·√h
```

`h` es el nivel, `q_entra` lo que abre la llave, `c·√h` lo que sale por el hueco y `L` el tiempo que tarda el agua en recorrer la tubería. Alrededor de un nivel de reposo `h₀` el tanque se comporta como un sistema de primer orden con `K = 2√h₀ / c` y `τ = 2A√h₀ / c`: por eso el tanque lleno reacciona más y más lento.

## Cómo está hecho

HTML, CSS y JavaScript sin dependencias, en `docs/`. La física y el dibujo están en `docs/tanque.js` (clases `Tanque`, `Vista` y `Grafica`); cada escena está en `docs/app.js`.

Para abrirla en tu computador:

```bash
python -m http.server -d docs 8000
# y abre http://localhost:8000
```

## Contexto

Es material de estudio que acompaña mi doctorado en Ingeniería en la Universidad Nacional de Colombia. En la investigación aparece una vuelta de tuerca más: ¿qué pasa cuando el que abre la llave mira el nivel a través de esa misma fila? Esa historia está en [delayed-feedback-sim](https://github.com/CamposJulca/delayed-feedback-sim).

## Licencia

MIT © Cristhiam Daniel Campos Julca
