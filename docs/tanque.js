// Física y dibujo del tanque con desagüe.
//
//   A · dh/dt = q_entra(t − L) − c·√h        (si h llega a H, el exceso se rebosa)
//
// Todo lo visual de la página sale de estas tres clases:
//   Tanque   -> la física
//   Vista    -> dibuja el tanque animado en un <canvas>
//   Grafica  -> dibuja el nivel en el tiempo, en vivo

export class Tanque {
  constructor({ A = 1, c = 0.5, H = 12, q = 1, h0 = null, L = 0 } = {}) {
    this.A = A; this.c = c; this.H = H; this.L = L;
    this.q = q;                                   // lo que abre la llave
    this.h = h0 ?? this.nivelEquilibrio(q);       // arranca en reposo
    this.t = 0;
    this.historiaQ = [];                          // para la tubería larga
    this.rebose = 0;                              // agua que se está botando
  }
  nivelEquilibrio(q) { return Math.min(this.H, (q / this.c) ** 2); }
  salida() { return this.c * Math.sqrt(Math.max(0, this.h)); }
  entradaQueLlega() {
    if (this.L <= 0) return this.q;
    const objetivo = this.t - this.L;
    for (let i = this.historiaQ.length - 1; i >= 0; i--) {
      if (this.historiaQ[i].t <= objetivo) return this.historiaQ[i].q;
    }
    return this.historiaQ.length ? this.historiaQ[0].q : this.q;
  }
  paso(dt) {
    this.historiaQ.push({ t: this.t, q: this.q });
    while (this.historiaQ.length > 2 && this.historiaQ[1].t < this.t - this.L - 1) this.historiaQ.shift();
    const qLlega = this.entradaQueLlega();
    this.h += ((qLlega - this.salida()) / this.A) * dt;
    this.rebose = 0;
    if (this.h > this.H) { this.rebose = (this.h - this.H) / dt; this.h = this.H; }
    if (this.h < 0) this.h = 0;
    this.t += dt;
  }
}

// --- Utilidades de canvas ---------------------------------------------------
export function prepararCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

const coma = (x, d) => x.toFixed(d).replace(".", ",");
const COLOR = {
  agua: "#3b9ae1", aguaOscura: "#1f6fb2", vidrio: "#e9f3fb", borde: "#5b6b7a",
  metal: "#8a97a3", texto: "#253240", suave: "#6b7785", rojo: "#d64545", naranja: "#e08a1e",
};

export class Vista {
  constructor(canvas, tanque, opciones = {}) {
    this.canvas = canvas; this.tq = tanque;
    this.op = { tuberiaLarga: false, etiqueta: "", mostrarNumeros: true, ...opciones };
    this.fase = Math.random() * 10;
  }
  dibujar() {
    const { ctx, w, h } = prepararCanvas(this.canvas);
    const tq = this.tq;
    this.fase += 0.06;
    ctx.clearRect(0, 0, w, h);

    // geometría
    const tx = w * 0.30, tw = w * 0.42, ty = 64, th = h - ty - 46;
    const fondo = ty + th;
    const nivelY = fondo - (tq.h / tq.H) * th;

    // --- llave y tubería ---
    const llaveX = tx + tw * 0.28, llaveY = 30;
    const inicioTubo = this.op.tuberiaLarga ? 6 : llaveX - 50;
    ctx.fillStyle = COLOR.metal;
    ctx.fillRect(inicioTubo, llaveY - 7, llaveX - inicioTubo + 6, 14);
    ctx.fillRect(llaveX - 6, llaveY - 7, 12, 22);
    if (this.op.tuberiaLarga) {
      // el agua viaja por la tubería: segmentos coloreados según lo que entró antes
      const seg = 28, largo = llaveX - inicioTubo;
      for (let i = 0; i < seg; i++) {
        const fr = i / seg;                       // 0 = recién entró, 1 = a punto de salir
        const tSeg = tq.t - fr * tq.L;
        let q = tq.q;
        for (let j = tq.historiaQ.length - 1; j >= 0; j--) if (tq.historiaQ[j].t <= tSeg) { q = tq.historiaQ[j].q; break; }
        const a = Math.min(1, q / 2);
        ctx.fillStyle = `rgba(59,154,225,${0.15 + 0.85 * a})`;
        ctx.fillRect(inicioTubo + fr * largo, llaveY - 4, largo / seg + 0.5, 8);
      }
      ctx.fillStyle = COLOR.suave; ctx.font = "12px system-ui"; ctx.textAlign = "left";
      ctx.fillText("tubería larga", inicioTubo + 30, llaveY + 22);
    }
    // perilla
    ctx.fillStyle = COLOR.rojo;
    ctx.beginPath(); ctx.arc(inicioTubo + (this.op.tuberiaLarga ? 18 : 14), llaveY - 13, 7, 0, 7); ctx.fill();

    // --- tanque ---
    ctx.fillStyle = COLOR.vidrio; ctx.fillRect(tx, ty, tw, th);
    // chorro que entra (llega con retardo si hay tubería)
    const qLlega = tq.entradaQueLlega();
    if (qLlega > 0.01) {
      const ancho = 2 + qLlega * 5;
      ctx.fillStyle = COLOR.agua;
      ctx.fillRect(llaveX - ancho / 2, llaveY + 15, ancho, nivelY - llaveY - 15);
      // salpicadura
      for (let i = 0; i < 3; i++) {
        const dx = Math.sin(this.fase * 3 + i * 2) * (6 + qLlega * 4);
        ctx.beginPath(); ctx.arc(llaveX + dx, nivelY - 3 - Math.abs(Math.cos(this.fase * 2 + i)) * 4, 1.6 + qLlega, 0, 7); ctx.fill();
      }
    }

    // agua con ola
    const grad = ctx.createLinearGradient(0, nivelY, 0, fondo);
    grad.addColorStop(0, COLOR.agua); grad.addColorStop(1, COLOR.aguaOscura);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(tx, fondo);
    for (let x = 0; x <= tw; x += 4) {
      const y = nivelY + Math.sin(x / 14 + this.fase * 2) * 1.8 * Math.min(1, tq.h);
      ctx.lineTo(tx + x, y);
    }
    ctx.lineTo(tx + tw, fondo); ctx.closePath(); ctx.fill();
    // bordes
    ctx.strokeStyle = COLOR.borde; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, fondo); ctx.lineTo(tx + tw, fondo); ctx.lineTo(tx + tw, ty); ctx.stroke();
    // marcas de nivel
    ctx.strokeStyle = "#b9c6d2"; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const y = fondo - (i / 4) * th; ctx.beginPath(); ctx.moveTo(tx, y); ctx.lineTo(tx + 8, y); ctx.stroke(); }

    // --- desagüe ---
    const dy = fondo - 10;
    ctx.fillStyle = COLOR.metal; ctx.fillRect(tx + tw, dy - 5, 18, 10);
    const sale = tq.salida();
    if (sale > 0.01) {
      const v = 5 + sale * 18;                   // más lleno => chorro más largo
      ctx.strokeStyle = COLOR.agua; ctx.lineWidth = 2 + sale * 4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(tx + tw + 18, dy);
      for (let s = 0; s <= 1.0001; s += 0.05) {
        const x = tx + tw + 18 + v * s * 1.4, y = dy + 44 * s * s;
        ctx.lineTo(x, Math.min(y, h - 4));
      }
      ctx.stroke(); ctx.lineCap = "butt";
    }

    // --- rebose ---
    if (tq.rebose > 0.001) {
      ctx.fillStyle = COLOR.agua;
      ctx.beginPath(); ctx.moveTo(tx - 2, ty);
      ctx.quadraticCurveTo(tx - 16, ty + 10, tx - 14, h - 6); ctx.lineTo(tx - 8, h - 6);
      ctx.quadraticCurveTo(tx - 8, ty + 10, tx + 2, ty + 2); ctx.fill();
      ctx.fillStyle = COLOR.rojo; ctx.font = "bold 14px system-ui"; ctx.textAlign = "right";
      ctx.fillText("¡se rebosa!", tx - 22, ty + 40);
    }

    // --- números ---
    if (this.op.mostrarNumeros) {
      ctx.font = "12px system-ui"; ctx.textAlign = "left"; ctx.fillStyle = COLOR.texto;
      ctx.fillText(`entra ${coma(qLlega, 2)}`, 8, h - 26);
      ctx.fillText(`sale ${coma(sale, 2)}`, 8, h - 10);
      ctx.textAlign = "right";
      ctx.fillText(`nivel ${coma(tq.h, 1)}`, w - 6, nivelY + 4);
    }
    if (this.op.etiqueta) {
      ctx.font = "bold 13px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = COLOR.texto;
      ctx.fillText(this.op.etiqueta, tx + tw / 2, h - 6);
    }
  }
}

export class Grafica {
  // series: [{nombre, color, punteada?}] ; cada registro: {t, valores:[...]}
  constructor(canvas, { ventana = 40, yMax = 12, yMin = 0, series = [], etiquetaY = "nivel" } = {}) {
    this.canvas = canvas; this.ventana = ventana; this.yMax = yMax; this.yMin = yMin;
    this.series = series; this.datos = []; this.etiquetaY = etiquetaY;
    this.anotaciones = [];   // {tipo:'h', y, texto, color} | {tipo:'v', t, texto, color}
    this.puntos = [];        // medidas con ruido: {t, y}
  }
  agregar(t, valores) {
    this.datos.push({ t, valores });
    const corte = t - this.ventana - 2;
    while (this.datos.length && this.datos[0].t < corte) this.datos.shift();
    while (this.puntos.length && this.puntos[0].t < corte) this.puntos.shift();
  }
  limpiarAnotaciones() { this.anotaciones = []; }
  dibujar() {
    const { ctx, w, h } = prepararCanvas(this.canvas);
    const m = { i: 40, d: 12, s: 10, b: 24 };
    const W = w - m.i - m.d, Hh = h - m.s - m.b;
    ctx.clearRect(0, 0, w, h);
    const tFin = this.datos.length ? this.datos[this.datos.length - 1].t : 0;
    const tIni = tFin - this.ventana;
    const X = (t) => m.i + ((t - tIni) / this.ventana) * W;
    const Y = (v) => m.s + (1 - (v - this.yMin) / (this.yMax - this.yMin)) * Hh;

    ctx.strokeStyle = "#e6ebf0"; ctx.lineWidth = 1; ctx.fillStyle = COLOR.suave; ctx.font = "11px system-ui";
    const pasoY = (this.yMax - this.yMin) / 4;
    for (let i = 0; i <= 4; i++) {
      const v = this.yMin + i * pasoY;
      ctx.beginPath(); ctx.moveTo(m.i, Y(v)); ctx.lineTo(w - m.d, Y(v)); ctx.stroke();
      ctx.textAlign = "right"; ctx.fillText((+v.toFixed(1)).toString().replace(".", ","), m.i - 6, Y(v) + 4);
    }
    ctx.textAlign = "center";
    ctx.fillText("tiempo →", m.i + W / 2, h - 6);
    ctx.save(); ctx.translate(11, m.s + Hh / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(this.etiquetaY, 0, 0); ctx.restore();

    // anotaciones
    for (const a of this.anotaciones) {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = a.color || COLOR.suave; ctx.lineWidth = 1.3;
      ctx.fillStyle = a.color || COLOR.suave; ctx.font = "bold 11px system-ui";
      if (a.tipo === "h") {
        ctx.beginPath(); ctx.moveTo(m.i, Y(a.y)); ctx.lineTo(w - m.d, Y(a.y)); ctx.stroke();
        ctx.textAlign = "left"; ctx.fillText(a.texto, m.i + 4, Y(a.y) - 4);
      } else if (a.t >= tIni) {
        ctx.beginPath(); ctx.moveTo(X(a.t), m.s); ctx.lineTo(X(a.t), m.s + Hh); ctx.stroke();
        const izquierda = X(a.t) > w - 120;
        ctx.textAlign = izquierda ? "right" : "left";
        ctx.fillText(a.texto, X(a.t) + (izquierda ? -4 : 4), m.s + 12 + (a.fila || 0) * 14);
      }
      ctx.setLineDash([]);
    }
    // series
    this.series.forEach((s, k) => {
      if (s.oculta) return;
      ctx.strokeStyle = s.color; ctx.lineWidth = s.grosor || 2.5; ctx.setLineDash(s.punteada ? [6, 4] : []);
      ctx.beginPath(); let primero = true;
      for (const d of this.datos) {
        if (d.t < tIni) continue;
        const v = d.valores[k]; if (v == null) continue;
        const x = X(d.t), y = Y(Math.max(this.yMin, Math.min(this.yMax, v)));
        if (primero) { ctx.moveTo(x, y); primero = false; } else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
    });
    // leyenda (solo con varias series)
    const visibles = this.series.filter((s) => !s.oculta);
    if (visibles.length > 1) {
      ctx.font = "bold 11px system-ui"; ctx.textAlign = "left";
      visibles.forEach((s, i) => {
        ctx.fillStyle = s.color; ctx.fillRect(m.i + 8, m.s + 8 + i * 16, 14, 4);
        ctx.fillText(s.nombre, m.i + 26, m.s + 13 + i * 16);
      });
    }
    // medidas con ruido
    ctx.fillStyle = COLOR.naranja;
    for (const p of this.puntos) {
      if (p.t < tIni) continue;
      ctx.beginPath(); ctx.arc(X(p.t), Y(Math.max(this.yMin, Math.min(this.yMax, p.y))), 4, 0, 7); ctx.fill();
    }
  }
}
