// Escenas de la página. Cada escena tiene su tanque, su dibujo y (si aplica) su gráfica.
// Solo se animan las escenas visibles en pantalla.

import { Tanque, Vista, Grafica } from "./tanque.js";

const $ = (id) => document.getElementById(id);
const VELOCIDAD = 1.6;      // segundos simulados por segundo real
const DT = 0.02;            // paso de integración
const fmt = (x, d = 1) => x.toFixed(d).replace(".", ",");
const gauss = () => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());

class Escena {
  constructor(contenedor) { this.contenedor = contenedor; this.visible = true; }
  avanzar(_dt) {}
  dibujar() {}
}

// --- Escena con prueba del escalón (3, 5 y 6 la comparten) --------------------
class EscenaEscalon extends Escena {
  constructor({ contenedor, canvasTanque, canvasGrafica, qBase, qAlto, A = 1, L = 0, tuberia = false, resultado }) {
    super(contenedor);
    this.qBase = qBase; this.qAlto = qAlto;
    this.tq = new Tanque({ A, q: qBase, L });
    this.vista = new Vista(canvasTanque, this.tq, { tuberiaLarga: tuberia });
    this.g = new Grafica(canvasGrafica, { ventana: 40, yMax: 12, series: [{ nombre: "nivel", color: "#1f6fb2" }] });
    this.resultado = resultado;
    this.escalon = null;   // {t0, h0, hF, hito63, tau, tMuerto}
  }
  aplicar(q) {
    const h0 = this.tq.h;
    this.tq.q = q;
    const hF = this.tq.nivelEquilibrio(q);
    this.escalon = { t0: this.tq.t, h0, hF, q0: this.qActual ?? this.qBase, q1: q, hito63: h0 + 0.632 * (hF - h0), tau: null, tMuerto: null };
    this.qActual = q;
    this.g.limpiarAnotaciones();
    this.g.anotaciones.push({ tipo: "v", t: this.tq.t, texto: "abriste", color: "#6b7785" });
    this.g.anotaciones.push({ tipo: "h", y: hF, texto: "a donde va a llegar", color: "#1f6fb2" });
    this.g.anotaciones.push({ tipo: "h", y: this.escalon.hito63, texto: "63 % del camino", color: "#e08a1e" });
    if (this.resultado) this.resultado.textContent = "Mirando cómo reacciona…";
  }
  avanzar(dt) {
    this.tq.paso(dt);
    const e = this.escalon;
    if (e) {
      const sube = e.hF > e.h0;
      const recorrido = (this.tq.h - e.h0) / (e.hF - e.h0);
      if (e.tMuerto === null && recorrido > 0.01) {
        e.tMuerto = this.tq.t - e.t0;
        if (this.tq.L > 0) this.g.anotaciones.push({ tipo: "v", t: this.tq.t, texto: "el tanque se entera", color: "#d64545", fila: 1 });
      }
      if (e.tau === null && (sube ? this.tq.h >= e.hito63 : this.tq.h <= e.hito63)) {
        e.tau = this.tq.t - e.t0 - (this.tq.L > 0 ? e.tMuerto : 0);
        this.g.anotaciones.push({ tipo: "v", t: this.tq.t, texto: `τ ≈ ${fmt(e.tau)} s`, color: "#e08a1e", fila: this.tq.L > 0 ? 2 : 1 });
        this.alTerminar?.(e);
      }
    }
    this.g.agregar(this.tq.t, [this.tq.h]);
  }
  dibujar() { this.vista.dibujar(); this.g.dibujar(); }
}

// --- Construcción de las escenas ------------------------------------------------
const escenas = [];

// Portada: la llave cambia sola cada rato
{
  const tq = new Tanque({ q: 0.7 });
  const vista = new Vista($("cPortada"), tq, { mostrarNumeros: false });
  const e = new Escena($("cPortada"));
  let reloj = 0;
  e.avanzar = (dt) => { reloj += dt; tq.q = Math.floor(reloj / 14) % 2 ? 1.4 : 0.7; tq.paso(dt); };
  e.dibujar = () => vista.dibujar();
  escenas.push(e);
}

// 1. Un tanque con un hueco: el nivel lo pones tú
{
  const tq = new Tanque({ q: 0, h0: 3 });
  const vista = new Vista($("c1"), tq);
  const e = new Escena($("escena1"));
  $("e1Nivel").addEventListener("input", (ev) => { tq.h = parseFloat(ev.target.value); });
  e.dibujar = () => vista.dibujar();
  escenas.push(e);
}

// 2. El agua encuentra su nivel
{
  const tq = new Tanque({ q: 0.8, h0: 0.5 });
  const vista = new Vista($("c2"), tq);
  const e = new Escena($("escena2"));
  $("e2Llave").addEventListener("input", (ev) => { tq.q = parseFloat(ev.target.value); });
  e.avanzar = (dt) => tq.paso(dt);
  e.dibujar = () => {
    vista.dibujar();
    const dif = tq.q - tq.salida();
    $("e2Estado").textContent = Math.abs(dif) < 0.01
      ? `Quieto en el nivel ${fmt(tq.h)}: entra ${fmt(tq.q, 2)} y sale ${fmt(tq.salida(), 2)}. Ese es su punto de operación.`
      : dif > 0 ? `Entra más de lo que sale: el nivel sube (${fmt(tq.h)}).` : `Sale más de lo que entra: el nivel baja (${fmt(tq.h)}).`;
  };
  escenas.push(e);
}

// 3. Abrir la llave de golpe
{
  const e = new EscenaEscalon({ contenedor: $("escena3"), canvasTanque: $("c3"), canvasGrafica: $("g3"),
    qBase: 0.8, qAlto: 1.1, resultado: $("e3Resultado") });
  e.alTerminar = (r) => {
    const K = (r.hF - r.h0) / (r.q1 - r.q0);
    $("e3Resultado").innerHTML = `El nivel fue de <b>${fmt(r.h0)}</b> a <b>${fmt(r.hF)}</b>. ` +
      `<span class="ficha azul">K</span> ≈ ${fmt(Math.abs(K))} (subió ${fmt(Math.abs(r.hF - r.h0))} por abrir ${fmt(Math.abs(r.q1 - r.q0), 2)}). ` +
      `<span class="ficha naranja">τ</span> ≈ ${fmt(r.tau)} s para llegar al 63 %.`;
  };
  $("e3Subir").addEventListener("click", () => e.aplicar(e.qAlto));
  $("e3Bajar").addEventListener("click", () => e.aplicar(e.qBase));
  escenas.push(e);
}

// 4. Depende de qué tan lleno esté: dos tanques, mismo empujón
{
  const empujon = 0.25;
  const a = new Tanque({ q: 0.6 }), b = new Tanque({ q: 1.4 });
  const va = new Vista($("c4a"), a, { etiqueta: "casi vacío" });
  const vb = new Vista($("c4b"), b, { etiqueta: "casi lleno" });
  const g = new Grafica($("g4"), { ventana: 45, yMin: -0.3, yMax: 3.6, etiquetaY: "cuánto subió",
    series: [{ nombre: "casi vacío", color: "#3b9ae1" }, { nombre: "casi lleno", color: "#1f3f66" }] });
  const e = new Escena($("escena4"));
  let ref = null;   // {ha, hb, fa, fb, ta, tb, t0}
  const mover = (d) => {
    ref = { ha: a.h, hb: b.h, t0: a.t, ta: null, tb: null };
    a.q += d; b.q += d;
    ref.fa = a.nivelEquilibrio(a.q) - ref.ha; ref.fb = b.nivelEquilibrio(b.q) - ref.hb;
    g.limpiarAnotaciones();
    g.anotaciones.push({ tipo: "v", t: a.t, texto: "abriste a los dos", color: "#6b7785" });
    $("e4Resultado").textContent = "Mirando a los dos…";
  };
  $("e4Subir").addEventListener("click", () => { if (a.q < 0.7) mover(empujon); });
  $("e4Bajar").addEventListener("click", () => { if (a.q > 0.7) mover(-empujon); });
  e.avanzar = (dt) => {
    a.paso(dt); b.paso(dt);
    const da = ref ? a.h - ref.ha : 0, db = ref ? b.h - ref.hb : 0;
    if (ref) {
      if (ref.ta === null && Math.abs(da) >= 0.632 * Math.abs(ref.fa)) ref.ta = a.t - ref.t0;
      if (ref.tb === null && Math.abs(db) >= 0.632 * Math.abs(ref.fb)) {
        ref.tb = b.t - ref.t0;
        $("e4Resultado").innerHTML = `Mismo empujón. El casi vacío cambió <b>${fmt(Math.abs(ref.fa))}</b> en τ ≈ ${fmt(ref.ta)} s; ` +
          `el casi lleno cambió <b>${fmt(Math.abs(ref.fb))}</b> en τ ≈ ${fmt(ref.tb)} s.`;
      }
    }
    g.agregar(a.t, [Math.abs(da), Math.abs(db)]);
  };
  e.dibujar = () => { va.dibujar(); vb.dibujar(); g.dibujar(); };
  escenas.push(e);
}

// 5. Tubería larga: tiempo muerto
{
  const e = new EscenaEscalon({ contenedor: $("escena5"), canvasTanque: $("c5"), canvasGrafica: $("g5"),
    qBase: 0.8, qAlto: 1.1, L: 4, tuberia: true, resultado: $("e5Resultado") });
  e.alTerminar = (r) => {
    $("e5Resultado").innerHTML = `Durante <b>${fmt(r.tMuerto)} s</b> no pasó nada (tiempo muerto). Después reaccionó con τ ≈ ${fmt(r.tau)} s.`;
  };
  $("e5Subir").addEventListener("click", () => e.aplicar(e.qAlto));
  $("e5Bajar").addEventListener("click", () => e.aplicar(e.qBase));
  escenas.push(e);
}

// 6. Ruido y fotos espaciadas
{
  const e = new EscenaEscalon({ contenedor: $("escena6"), canvasTanque: $("c6"), canvasGrafica: $("g6"),
    qBase: 0.8, qAlto: 1.1, A: 0.5 });
  e.g.series[0] = { nombre: "nivel real", color: "#c9d6e2", grosor: 2 };
  let proximaFoto = 0;
  const base = e.avanzar.bind(e);
  e.avanzar = (dt) => {
    base(dt);
    if (e.tq.t >= proximaFoto) {
      const periodo = parseFloat($("e6Periodo").value), ruido = parseFloat($("e6Ruido").value);
      e.g.puntos.push({ t: e.tq.t, y: e.tq.h + ruido * gauss() });
      proximaFoto = e.tq.t + periodo;
    }
  };
  e.alTerminar = null;
  $("e6Periodo").addEventListener("input", (ev) => { $("e6vP").textContent = fmt(parseFloat(ev.target.value)); });
  // aquí no marcamos τ: la idea es que con fotos espaciadas no se puede leer bien
  const soloAbriste = (q) => { e.aplicar(q); e.escalon = null; e.g.anotaciones = e.g.anotaciones.slice(0, 1); };
  $("e6Subir").addEventListener("click", () => soloAbriste(e.qAlto));
  $("e6Bajar").addEventListener("click", () => soloAbriste(e.qBase));
  escenas.push(e);
}

// 7. Se rebosa
{
  const tq = new Tanque({ q: 1.2 });
  const vista = new Vista($("c7"), tq);
  const e = new Escena($("escena7"));
  const maximo = tq.c * Math.sqrt(tq.H);
  $("e7Llave").addEventListener("input", (ev) => { tq.q = parseFloat(ev.target.value); });
  e.avanzar = (dt) => tq.paso(dt);
  e.dibujar = () => {
    vista.dibujar();
    $("e7Estado").textContent = tq.q > maximo
      ? `Entra ${fmt(tq.q, 2)}, pero el hueco saca como mucho ${fmt(maximo, 2)}. No hay nivel de reposo: se va a rebosar.`
      : `Entra ${fmt(tq.q, 2)}: se acomoda en el nivel ${fmt(tq.nivelEquilibrio(tq.q))}. (El hueco saca como mucho ${fmt(maximo, 2)}.)`;
  };
  escenas.push(e);
}

// --- Solo animar lo que está en pantalla ---------------------------------------
const observador = new IntersectionObserver((entradas) => {
  for (const en of entradas) { const e = escenas.find((x) => x.contenedor === en.target); if (e) e.visible = en.isIntersecting; }
}, { rootMargin: "100px" });
escenas.forEach((e) => observador.observe(e.contenedor));

let anterior = performance.now();
function ciclo(ahora) {
  const real = Math.min(0.05, (ahora - anterior) / 1000);
  anterior = ahora;
  const pasos = Math.round((real * VELOCIDAD) / DT);
  for (const e of escenas) {
    if (!e.visible) continue;
    for (let i = 0; i < pasos; i++) e.avanzar(DT);
    e.dibujar();
  }
  requestAnimationFrame(ciclo);
}
requestAnimationFrame(ciclo);
