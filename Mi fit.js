// FitApp · widget para Scriptable · v6
// Dos estilos (normal y gamer) y 6 paletas. En «Parámetro» del widget escribe, por ejemplo:
//   normal lavanda · gamer lavanda · normal tomate · gamer tomate · normal orquidea · gamer crema · normal laguna · gamer lluvia · normal azul lima
// Sin parámetro: normal lavanda.
// Sigue recibiendo tus Atajos igual que antes: kcal|pasos|minutos  (por ejemplo 320|6240|35).
// Tu conexión a FitApp se guarda solo en este teléfono (Llavero). Nada se sube a GitHub.

const METAS = { cal: 400, pasos: 8000, min: 30 };   // metas de tus anillos de actividad (Atajos)

const PALETAS = {
  lavanda:   { fondo: "#FFFFFF", tinta: "#4B4690", suave: "#6F6AAE", pista: "#F0EFFA", campo: "#F4F3FD", af: "#F6B9D2", at: "#8A2F5C", alerta: "#B0527E",
               c: ["#C2C1F5", "#F6B9D2", "#BCBF7E", "#F6F3C1"], t: ["#3A3680", "#8A2F5C", "#3F421A", "#6A6520"] },
  orquidea:  { fondo: "#FFFFFF", tinta: "#A8456A", suave: "#B0607D", pista: "#F3EEF1", campo: "#F7F2F5", af: "#EA9CAF", at: "#6E1F3D", alerta: "#C2185B",
               c: ["#D56989", "#C2DC80", "#EA9CAF", "#F3EEF1"], t: ["#FFFFFF", "#4E5E1E", "#6E1F3D", "#A8456A"] },
  crema:     { fondo: "#FFFAEE", tinta: "#C9456F", suave: "#BF5878", pista: "#FFE3EA", campo: "#FFF1F4", af: "#FFB3C6", at: "#7A1F3D", alerta: "#D81B60",
               c: ["#FF7EA1", "#A2EFE3", "#FFB3C6", "#FFE3EA"], t: ["#5E1530", "#1F5F54", "#7A1F3D", "#B8365F"] },
  laguna:    { fondo: "#FCF1F1", tinta: "#9E3D3D", suave: "#A85A5A", pista: "#E9E7F2", campo: "#F6E9E9", af: "#CD5C5C", at: "#FFFFFF", alerta: "#B71C1C",
               c: ["#CD5C5C", "#F3B266", "#B8DCCD", "#E9E7F2"], t: ["#FFFFFF", "#6B350B", "#2F5F4E", "#9E3D3D"] },
  lluvia:    { fondo: "#FFFFFF", tinta: "#47597A", suave: "#5E6E8E", pista: "#E9F3F1", campo: "#F2F5F8", af: "#F2C4D2", at: "#7A2E4A", alerta: "#B0527E",
               c: ["#8294AF", "#C2BED7", "#FFE4A9", "#E9F3F1"], t: ["#FFFFFF", "#3E3A63", "#6B4E10", "#47597A"] },
  tomate:    { fondo: "#FFFFFF", tinta: "#C4461F", suave: "#B0603C", pista: "#FDEEE5", campo: "#FFF5EE", af: "#EF6A3F", at: "#FFFFFF", alerta: "#D93A12",
               c: ["#EF6A3F", "#96A8FE", "#D9F855", "#FCDCC5"], t: ["#FFFFFF", "#1F2A7A", "#3F4A00", "#9A3412"] },
  "azul lima": { fondo: "#FDFDF5", tinta: "#3D568F", suave: "#566C9E", pista: "#EEF0E8", campo: "#F3F5EC", af: "#F6C6D0", at: "#7A2E4A", alerta: "#B0527E",
               c: ["#3D568F", "#9FBAF1", "#EAF3B2", "#EEF0E8"], t: ["#FFFFFF", "#1F3566", "#4E5A12", "#3D568F"] }
};

const param = String(args.widgetParameter || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const GAMER = param.includes("gamer");
const P = PALETAS[Object.keys(PALETAS).find((k) => param.includes(k)) || "lavanda"];

// ───────── Historial de tus Atajos (pasos, kcal activas, minutos) ─────────
const campos = ["cal", "pasos", "min"];
const hoy = new Date(), mes = hoy.getMonth(), ano = hoy.getFullYear(), dia = hoy.getDate();
const clave = (n) => [ano, mes + 1, n].join("-");
const fm = FileManager.local();
const ruta = fm.joinPath(fm.documentsDirectory(), "anillos-rosa.json");
function leer() {
  const d = fm.fileExists(ruta) ? JSON.parse(fm.readString(ruta)) : {};
  if (!d || typeof d !== "object" || Array.isArray(d)) throw Error("Historial inválido. Se conserva el archivo original.");
  return d;
}
let datos = leer();
function textos(x) {
  if (Array.isArray(x)) return x.flatMap(textos);
  if (typeof x === "string") return x.trim() ? [x.trim()] : [];
  if (x && typeof x === "object") return Object.values(x).flatMap(textos);
  return [];
}
function numero(s, k) {
  s = s.trim().replace(/[\u00a0\u202f ]/g, "");
  if (k === "pasos" && /^\d{1,3}([,.]\d{3})+$/.test(s)) s = s.replace(/[,.]/g, "");
  if (!/^\d+([.,]\d+)?$/.test(s)) throw Error("Revisa " + k + ". Envía un solo número sin unidades.");
  const n = Number(s.replace(",", "."));
  if (!Number.isSafeInteger(Math.round(n))) throw Error("Valor fuera de rango");
  return Math.round(n);
}
function actualizar(linea) {
  const p = linea.split("|").map((s) => s.trim());
  if (p.length !== 3) return "Mi fit · Sin cambios. Se esperaban dos barras. Recibido: " + JSON.stringify(linea);
  if (p.every((s) => !s || /^0+([.,]0+)?$/.test(s))) return "Mi fit · Sin actividad recibida hoy. Historial intacto.";
  const d = { cal: 0, pasos: 0, min: 0, ...datos[clave(dia)] };
  campos.forEach((k, i) => { if (p[i] !== "") d[k] = numero(p[i], k); });
  if (d.cal === 0 && d.min === 0 && d.pasos === 0) return "Mi fit · Sin actividad recibida hoy. Historial intacto.";
  d.hora = [hoy.getHours(), hoy.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":");
  datos[clave(dia)] = d;
  fm.writeString(ruta, JSON.stringify(datos));
  datos = leer();
  const v = datos[clave(dia)];
  if (!v || campos.some((k) => v[k] !== d[k])) throw Error("No se pudo verificar el guardado.");
  return "Mi fit · " + d.hora + "\nRecibido: " + linea + "\nGuardado: " + v.pasos + " pasos · " + v.cal + " kcal · " + v.min + " min";
}

// ───────── Conexión de solo lectura con tu FitApp ─────────
const fitKey = "fitapp.widget.v1";
let fit = null;
async function conectarFit() {
  const a = new Alert();
  a.title = "FitApp · Solo lectura";
  a.addTextField("URL de tu Worker");
  a.addSecureTextField("WIDGET_KEY");
  a.addAction("Guardar"); a.addDestructiveAction("Desconectar"); a.addCancelAction("Cancelar");
  const i = await a.presentAlert();
  if (i === 1) { if (Keychain.contains(fitKey)) Keychain.remove(fitKey); return; }
  if (i !== 0) return;
  const url = a.textFieldValue(0).trim().replace(/\/$/, ""), token = a.textFieldValue(1).trim();
  if (!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/i.test(url) || token.length < 32) throw Error("Revisa la URL y WIDGET_KEY");
  Keychain.set(fitKey, JSON.stringify({ url, token }));
}
async function cargarFit() {
  if (!Keychain.contains(fitKey)) return;
  fit = { error: "Sin conexión" };
  try {
    const { url, token } = JSON.parse(Keychain.get(fitKey));
    const req = new Request(url + "/widget");
    req.headers = { Authorization: "Bearer " + token };
    req.timeoutInterval = 6;
    const r = await req.loadJSON();
    const fecha = [ano, String(mes + 1).padStart(2, "0"), String(dia).padStart(2, "0")].join("-");
    if (req.response.statusCode !== 200) fit = { error: "Revisa la clave" };
    else if (r.fecha !== fecha) fit = { error: "Abre FitApp hoy" };
    else fit = r;
  } catch (e) {}
}

// ───────── Cálculos ─────────
let h = datos[clave(dia)];
const r0 = (n) => Math.round(Number(n) || 0);
const miles = (n) => r0(n).toLocaleString("en-US");
const litros = (ml) => (ml >= 1000 ? (Math.round(ml / 100) / 10) + " L" : r0(ml) + " ml");
let ok, X = {}, macros, metaDia, horaFit;
const DIAS = "Domingo Lunes Martes Miércoles Jueves Viernes Sábado".split(" ");
const MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
const fechaLarga = DIAS[hoy.getDay()] + " " + dia + " de " + MESES[mes];
const fechaCorta = DIAS[hoy.getDay()].slice(0, 3).toUpperCase() + " " + dia + " " + MESES[mes].slice(0, 3).toUpperCase();
const ENERGIA = ["—", "Baja", "Normal", "Alta"];
let nivel, xp, rutina, hecho;
/** Se llama después de cargar FitApp. */
function preparar() {
  ok = !!(fit && !fit.error);
  X = (ok && fit.x) || {};
  macros = ok && Array.isArray(fit.macros) ? fit.macros : [[0, 0], [0, 0], [0, 0]];
  metaDia = X.meta || (ok ? r0((fit.consumo || 0) + fit.kcal - (fit.gasto || 0)) : 0);
  horaFit = ok && fit.hora ? new Date(fit.hora).toTimeString().slice(0, 5) : "";
  nivel = 1 + Math.floor((X.total || 0) / 5); xp = (X.total || 0) % 5;
  rutina = ok ? String(fit.rutina || "Sin plan") : "—";
  hecho = ok && !!fit.ejercicio;
  // 1.9: si tu Atajo de Salud mandó datos hoy, llenan los anillos y se guardan en tu historial.
  const sal = ok && fit.salud && fit.salud.fecha === fecha8() ? fit.salud : null;
  if (sal) {
    const n = { cal: 0, pasos: 0, min: 0, ...h };
    if (sal.activa != null) n.cal = Math.round(sal.activa);
    if (sal.pasos != null) n.pasos = Math.round(sal.pasos);
    if (sal.ejercicio != null) n.min = Math.round(sal.ejercicio);
    n.hora = new Date(sal.hora || Date.now()).toTimeString().slice(0, 5);
    if (!h || campos.some((k) => n[k] !== h[k])) { datos[clave(dia)] = n; try { fm.writeString(ruta, JSON.stringify(datos)); } catch (e) {} }
    h = n;
    if (!X.sueno && sal.sueno != null) X.sueno = sal.sueno;
    if (!X.peso && sal.peso != null) X.peso = sal.peso;
  }
}
function fecha8() { return [ano, String(mes + 1).padStart(2, "0"), String(dia).padStart(2, "0")].join("-"); }
let activos = 0, totalMes = 0, completos = 0;
for (let i = 1; i <= dia; i++) {
  const d = datos[clave(i)]; if (!d) continue;
  activos++; totalMes += d.cal;
  if (d.cal >= METAS.cal && d.pasos >= METAS.pasos) completos++;
}

/** Avisos y consejos del día, armados con tus números (sin IA). */
function consejos() {
  if (!fit) return [["i", "Conecta FitApp", "Abre este script en Scriptable y toca «Conectar»."]];
  if (fit.error) return [["i", fit.error, "Abre FitApp con internet para que se sincronice."]];
  const L = [], H = new Date().getHours();
  const [[p, pm], [c, cm], [g, gm]] = macros;
  if (fit.kcal < 0) L.push(["!", "Te pasaste " + miles(-fit.kcal) + " kcal", "Camina 20 min o haz la cena ligera: verduras y proteína."]);
  if (gm && g > gm) L.push(["!", "Mucha grasa hoy", r0(g) + " de " + gm + " g. Lo que queda del día, a la plancha o al vapor."]);
  if (cm && c > cm) L.push(["!", "Muchos carbos hoy", r0(c) + " de " + cm + " g. Cambia arroz o pan por verduras."]);
  if (pm && p < pm * 0.8 && H >= 11) L.push(["+", "Te faltan " + r0(pm - p) + " g de proteína", "Pollo, huevos, atún o yogur griego."]);
  if (X.aguaMeta && fit.agua < X.aguaMeta * Math.min(1, Math.max(0.2, (H - 6) / 14))) L.push(["+", "Te faltan " + miles(X.aguaMeta - fit.agua) + " ml de agua", "Un vaso ahora y otro con tu próxima comida."]);
  if (!hecho && !X.descanso && rutina !== "Sin plan" && H >= 12) L.push(["+", "Te falta tu rutina", rutina + " · o usa «Tengo poco tiempo»."]);
  if (fit.kcal > 450 && H >= 18) L.push(["+", "Te quedan " + miles(fit.kcal) + " kcal", "Cena con proteína para llegar a tu meta."]);
  if (X.comidas && !X.comidas.desayuno && H >= 10 && H < 12) L.push(["+", "¿Desayunaste?", "Regístralo para que tus números cuadren."]);
  if (!L.length) L.push(["*", "¡Vas perfecto hoy!", "Sigue así 💜"]);
  return L;
}

// ───────── Dibujo ─────────
const medidas = { small: [164, 164], medium: [348, 164], large: [348, 364], extraLarge: [720, 344], extraLargePortrait: [344, 720] };
let C;
const col = (c) => new Color(c);
function fuente(s, negrita = true) {
  if (GAMER) return new Font(negrita ? "Menlo-Bold" : "Menlo-Regular", s);
  return negrita ? Font.boldRoundedSystemFont(s) : Font.mediumRoundedSystemFont(s);
}
function txt(t, x, y, w, s, c = P.tinta, o = {}) {
  t = String(t);
  if (!o.wrap) { const max = w / (Math.max(t.length, 1) * (GAMER ? 0.62 : 0.56)); if (s > max) s = Math.max(o.min || 7, max); }
  C.setFont(fuente(s, o.bold !== false)); C.setTextColor(col(c));
  if (o.align === "center") C.setTextAlignedCenter(); else if (o.align === "right") C.setTextAlignedRight(); else C.setTextAlignedLeft();
  C.drawTextInRect(t, new Rect(x, y, w, o.h || s * 1.35));
}
function caja(x, y, w, h, r, fill, stroke, lw = 1.5) {
  const p = new Path(); p.addRoundedRect(new Rect(x, y, w, h), r, r);
  if (fill) { C.addPath(p); C.setFillColor(col(fill)); C.fillPath(); }
  if (stroke) { C.addPath(p); C.setStrokeColor(col(stroke)); C.setLineWidth(lw); C.strokePath(); }
}
function punto(x, y, r, c) { C.setFillColor(col(c)); C.fillEllipse(new Rect(x - r, y - r, 2 * r, 2 * r)); }
function arco(x, y, radio, f, c, g) {
  if (!(f > 0)) return;
  f = Math.min(f, 1);
  const n = Math.max(2, Math.ceil(70 * f)), pts = [];
  for (let j = 0; j <= n; j++) { const t = 2 * Math.PI * f * j / n; pts.push(new Point(x + radio * Math.sin(t), y - radio * Math.cos(t))); }
  const p = new Path(); p.addLines(pts); C.addPath(p);
  C.setStrokeColor(col(c)); C.setLineWidth(g); C.strokePath();
  if (f < 1) for (const q of [pts[0], pts[n]]) punto(q.x, q.y, g / 2, c);
}
function barra(x, y, w, f, c, alto = 6) {
  caja(x, y, w, alto, alto / 2, P.pista);
  if (f > 0) caja(x, y, Math.max(alto, w * Math.min(f, 1)), alto, alto / 2, f > 1 ? P.alerta : c);
}
function segmentos(x, y, w, n, f, c, alto = 7) {
  const g = 2, a = (w - g * (n - 1)) / n, llenos = Math.round(Math.min(f, 1) * n);
  for (let i = 0; i < n; i++) caja(x + i * (a + g), y, a, alto, 1, i < llenos ? (f > 1 ? P.alerta : c) : P.campo, i < llenos ? null : P.pista, 1);
}
/** Los 3 anillos de tus Atajos (kcal activas, pasos, minutos). */
function anillos(x, y, r, d) {
  const g = r * 0.25;
  campos.forEach((k, i) => {
    const radio = r - g / 2 - i * r * 0.29;
    arco(x, y, radio, 1, P.pista, g);
    if (d) arco(x, y, radio, d[k] / METAS[k], P.c[[1, 0, 2][i]], g);
  });
}
function tile(x, y, w, h, i, titulo, valor) {
  const k = i % 4;
  if (GAMER) {
    caja(x, y, w, h, 3, P.fondo, P.c[k === 3 ? 0 : k], 1.5);
    txt(titulo, x + 3, y + 3, w - 6, 8, P.suave, { align: "center" });
    txt(String(valor).toUpperCase(), x + 3, y + h / 2 - 1, w - 6, 11, [P.tinta, P.alerta, P.tinta, P.tinta][k], { align: "center" });
  } else {
    caja(x, y, w, h, 10, P.c[k]);
    txt(titulo, x + 5, y + 3, w - 10, 8, P.t[k], { bold: false, align: "center" });
    txt(valor, x + 5, y + h / 2 - 1, w - 10, 11, P.t[k], { align: "center" });
  }
}
function datosTiles(todos) {
  const L = [
    ["💧 Agua", ok ? litros(fit.agua) + (X.aguaMeta ? "/" + litros(X.aguaMeta).replace(" L", "") + (X.aguaMeta >= 1000 ? " L" : "") : "") : "—"],
    ["👟 Pasos", h ? miles(h.pasos) : "—"],
    [todos ? "⏱ Activa" : "⏱ Entreno", todos ? (h ? h.min + " min" : "—") : (ok ? (fit.min || 0) + " min" : "—")],
    ["🔥 Quemé", ok ? miles(fit.gasto || 0) : "—"],
    ["😴 Sueño", X.sueno ? X.sueno + " h" : "—"],
    ["⚖️ Peso", X.peso ? X.peso + " kg" : "—"],
    ["⚡ Energía", ENERGIA[X.energia || 0]],
    ["🔥 Racha", X.racha != null ? X.racha + (X.racha === 1 ? " día" : " días") : "—"]
  ];
  if (!todos) { L.splice(3, 1); L.splice(4); L.push(["📅 Semana", X.semana ? X.semana.hechos + " de " + X.semana.meta : "—"]); }
  return L;
}
function tipsCaja(x, y, w, hTotal, n) {
  const L = consejos().slice(0, n), gap = 4, alto = (hTotal - gap * (L.length - 1)) / L.length;
  L.forEach(([tipo, titulo, detalle], i) => {
    const yy = y + i * (alto + gap), alerta = tipo === "!";
    if (GAMER) {
      caja(x, yy, w, alto, 3, P.fondo, alerta ? P.alerta : P.c[2], 1.5);
      txt((alerta ? "⚠️ ALERTA: " : tipo === "*" ? "🌟 " : "💪 BUFF: ") + titulo.toUpperCase(), x + 5, yy + 4, w - 10, 9, alerta ? P.alerta : P.tinta);
      txt(detalle.toUpperCase(), x + 5, yy + 16, w - 10, 8, P.suave, { wrap: true, bold: false, h: alto - 18 });
    } else {
      caja(x, yy, w, alto, 10, alerta ? P.af : P.c[3]);
      const tc = alerta ? P.at : P.t[3];
      txt((alerta ? "⚠️ " : tipo === "*" ? "✨ " : "💡 ") + titulo, x + 7, yy + 5, w - 14, 9.5, tc);
      txt(detalle, x + 7, yy + 18, w - 14, 8.5, tc, { wrap: true, bold: false, h: alto - 20 });
    }
  });
}
function calendario(x, y, w, hAlto) {
  const inc = new Date(ano, mes, 1).getDay(), fin = new Date(ano, mes + 1, 0).getDate();
  const filas = Math.ceil((inc + fin) / 7), dx = w / 7, cab = 24, dy = (hAlto - cab) / filas;
  txt((GAMER ? "📅 " : "") + MESES[mes].toUpperCase(), x, y, w, 9, P.suave);
  [..."DLMMJVS"].forEach((l, i) => txt(l, x + i * dx, y + 12, dx, 8, P.suave, { align: "center" }));
  const r = Math.min(dx * 0.4, dy * 0.42);
  for (let n = 1; n <= fin; n++) {
    const pos = inc + n - 1, cx = x + (pos % 7 + 0.5) * dx, cy = y + cab + (Math.floor(pos / 7) + 0.5) * dy, d = datos[clave(n)];
    if (GAMER) {
      if (n === dia) caja(cx - dx / 2 + 1, cy - dy / 2 + 1, dx - 2, dy - 2, 2, P.c[0]);
      else if (d) caja(cx - dx / 2 + 1, cy - dy / 2 + 1, dx - 2, dy - 2, 2, P.campo, P.c[2], 1);
      txt(n, cx - dx / 2, cy - 5.5, dx, 8, n === dia ? P.t[0] : d ? P.tinta : P.suave, { align: "center", bold: n === dia });
    } else if (d && n <= dia) { anillos(cx, cy, r, d); if (n === dia) punto(cx, cy, 1.4, P.tinta); }
    else {
      if (n === dia) { C.setStrokeColor(col(P.c[0])); C.setLineWidth(2); C.strokeEllipse(new Rect(cx - r, cy - r, 2 * r, 2 * r)); }
      txt(n, cx - dx / 2, cy - 5.5, dx, 8, n === dia ? P.tinta : P.suave, { align: "center", bold: n === dia });
    }
  }
}
function semanaPuntos(x, y, w) {
  const est = X.semana ? X.semana.dias : [], letras = [..."LMXJVSD"], paso = w / 7;
  letras.forEach((l, i) => {
    const e = est[i], cx = x + paso * (i + 0.5), rr = Math.min(paso * 0.42, 7);
    if (GAMER) {
      caja(cx - rr, y - rr, 2 * rr, 2 * rr, 1, e === "hecho" ? P.c[2] : e === "pendiente" ? P.c[0] : P.campo, P.pista, 1);
      txt(l, cx - rr, y - 5, 2 * rr, 7, e === "hecho" ? P.t[2] : e === "pendiente" ? P.t[0] : P.suave, { align: "center" });
    } else {
      punto(cx, y, rr, e === "hecho" ? P.c[2] : e === "pendiente" ? P.c[0] : e === "fallado" ? P.c[1] : P.pista);
      txt(l, cx - rr, y - 5, 2 * rr, 7, e === "hecho" ? P.t[2] : e === "pendiente" ? P.t[0] : e === "fallado" ? P.t[1] : P.suave, { align: "center" });
    }
  });
}
function lineaComidas() {
  if (!X.comidas) return ok ? "Comidas: " + miles(fit.consumo || 0) + " kcal" : "";
  return [["🍳", "desayuno"], ["🥗", "almuerzo"], ["🍽️", "cena"], ["🍎", "merienda"]].map(([i, k]) => i + (X.comidas[k] ? " ✓" : " —")).join("  ·  ");
}
function macrosNormal(x, y, w, paso) {
  [["Proteína", P.c[1]], ["Carbos", P.c[2]], ["Grasa", P.c[0]]].forEach(([n, c], i) => {
    const [v, m] = macros[i], pasado = m && v > m, yy = y + i * paso;
    txt(n, x, yy, w * 0.5, 10);
    txt(r0(v) + "/" + r0(m) + " g" + (pasado ? " ⚠️" : ""), x + w * 0.45, yy + 1, w * 0.55, 9, pasado ? P.alerta : P.suave, { align: "right", bold: pasado });
    barra(x, yy + 13, w, m ? v / m : 0, c);
  });
}
function macrosGamer(x, y, w) {
  const a = (w - 12) / 3;
  [["🍗 PROT", P.c[1]], ["🍞 CARB", P.c[2]], ["🥑 GRASA", P.c[0]]].forEach(([n, c], i) => {
    const [v, m] = macros[i], pasado = m && v > m, xx = x + i * (a + 6);
    txt(n + " " + r0(v) + "/" + r0(m) + (pasado ? " !" : ""), xx, y, a, 8.5, pasado ? P.alerta : P.suave);
    segmentos(xx, y + 12, a, 5, m ? v / m : 0, c);
  });
}
function anilloKcal(cx, cy, r, g, conPasos) {
  const libres = ok ? fit.kcal : 0, f = ok && metaDia > 0 ? (fit.consumo || 0) / (metaDia + (fit.gasto || 0)) : 0;
  arco(cx, cy, r, 1, P.pista, g);
  arco(cx, cy, r, libres < 0 ? 1 : f, libres < 0 ? P.alerta : P.c[0], g);
  if (conPasos) { const r2 = r - g - 2; arco(cx, cy, r2, 1, P.campo, g * 0.85); if (h) arco(cx, cy, r2, h.pasos / METAS.pasos, P.c[1], g * 0.85); }
  txt(ok ? miles(Math.abs(libres)) : "—", cx - r, cy - 11, 2 * r, r > 38 ? 18 : 16, libres < 0 ? P.alerta : P.tinta, { align: "center" });
  txt(libres < 0 ? "kcal de más" : "kcal libres", cx - r, cy + 7, 2 * r, 8, P.suave, { align: "center", bold: false });
}
function pillHecho(x, y, w) {
  if (!ok) return;
  const listo = hecho || X.descanso;
  if (GAMER) { caja(x, y, w, 15, 1, listo ? P.c[2] : P.c[1]); txt(hecho ? "✅ CLEAR" : X.descanso ? "😴 DESCANSO" : "⏳ PENDIENTE", x, y + 2, w, 8.5, listo ? P.t[2] : P.t[1], { align: "center" }); }
  else { caja(x, y, w, 16, 8, listo ? P.c[2] : P.c[1]); txt(hecho ? "✓ hecho" : X.descanso ? "descanso" : "pendiente", x, y + 2.5, w, 9, listo ? P.t[2] : P.t[1], { align: "center" }); }
}

// — Normal —
function normalSmall(w, H) {
  txt(fechaCorta, 10, 9, 90, 9, P.suave);
  txt(horaFit, w - 60, 9, 50, 9, P.suave, { align: "right", bold: false });
  anilloKcal(w / 2, 60, 34, 9, false);
  const t = datosTiles(false);
  tile(10, 100, (w - 24) / 2, 28, 0, t[0][0], t[0][1]);
  tile(14 + (w - 24) / 2, 100, (w - 24) / 2, 28, 1, t[1][0], t[1][1]);
  txt("🍑 " + rutina + (hecho ? " ✓" : ""), 10, 132, w - 20, 9, P.tinta, { align: "center" });
  const c = consejos()[0];
  txt((c[0] === "!" ? "⚠️ " : "💡 ") + c[1], 8, 146, w - 16, 8.5, c[0] === "!" ? P.alerta : P.suave, { align: "center" });
}
function normalMedium(w, H) {
  anilloKcal(51, 50, 39, 9, true);
  txt(fechaCorta + (horaFit ? " · " + horaFit : ""), 6, 93, 90, 8.5, P.suave, { align: "center" });
  const x = 100, ww = w - x - 11;
  txt(ok ? miles(fit.consumo || 0) + " comidas" : (fit ? fit.error : "Conecta FitApp"), x, 9, ww * 0.5, 10);
  txt(ok ? "meta " + miles(metaDia) + (fit.gasto ? " · −" + miles(fit.gasto) + " quemé" : "") : "", x + ww * 0.42, 10, ww * 0.58, 8.5, P.suave, { align: "right", bold: false });
  macrosNormal(x, 26, ww, 24);
  const t = datosTiles(false), n = t.length, tw = (w - 22 - 4 * (n - 1)) / n;
  t.forEach(([a, b], i) => tile(11 + i * (tw + 4), 113, tw, 40, i, a, b));
}
function normalTop(ox, oy, w) {
  txt(fechaLarga, ox + 11, oy + 10, 200, 13);
  txt(ok ? "sincronizado " + horaFit : (fit ? fit.error : "Conecta FitApp"), ox + w - 161, oy + 12, 150, 8.5, ok ? P.suave : P.alerta, { align: "right", bold: !ok });
  anilloKcal(ox + 53, oy + 74, 41, 9, true);
  const x = ox + 103, ww = w - 114;
  txt(ok ? miles(fit.consumo || 0) + " comidas" : "", x, oy + 32, ww * 0.5, 10);
  txt(ok ? "meta " + miles(metaDia) + (fit.gasto ? " · −" + miles(fit.gasto) + " quemé" : "") : "", x + ww * 0.42, oy + 33, ww * 0.58, 8.5, P.suave, { align: "right", bold: false });
  macrosNormal(x, oy + 48, ww, 20);
  txt(lineaComidas(), x, oy + 108, ww, 9, P.suave, { bold: false });
  const t = datosTiles(true), tw = (w - 22 - 12) / 4;
  t.forEach(([a, b], i) => tile(ox + 11 + (i % 4) * (tw + 4), oy + 124 + Math.floor(i / 4) * 32, tw, 28, i, a, b));
  caja(ox + 11, oy + 190, w - 22, 22, 10, P.campo);
  txt("🍑 Hoy: " + rutina, ox + 18, oy + 195, w * 0.42, 9.5);
  semanaPuntos(ox + w * 0.49, oy + 201, w * 0.27);
  pillHecho(ox + w - 80, oy + 193, 62);
}
function normalBottom(x, y, w, hh) {
  const cw = Math.min(w * 0.46, 190);
  calendario(x, y, cw, hh);
  const tx = x + cw + 10, tw = w - cw - 10;
  tipsCaja(tx, y, tw, hh - 16, hh > 200 ? 4 : 2);
  txt("Meta " + completos + (completos === 1 ? " día" : " días") + " · Mes " + miles(totalMes) + " kcal · 🏆 " + (X.records || 0), tx, y + hh - 11, tw, 8.5, P.suave, { align: "center" });
}

// — Gamer —
function gamerHeader(x, y, w, s) {
  txt("🎮 " + (X.nombre || "JUGADORA").toUpperCase() + " · LVL " + nivel, x, y, w * 0.6, s, P.c[0] === P.fondo ? P.tinta : P.tinta);
  txt(fechaCorta + (horaFit ? " " + horaFit : ""), x + w * 0.5, y + 1, w * 0.5, 8.5, P.suave, { align: "right", bold: false });
}
function hp(x, y, w, detalle) {
  const libres = ok ? fit.kcal : 0, f = ok && metaDia > 0 ? Math.max(0, libres) / (metaDia + (fit.gasto || 0)) : 0;
  txt("❤️ HP · KCAL LIBRES", x, y, w * 0.5, 9.5);
  txt(ok ? (detalle ? miles(libres) + " · COMÍ " + miles(fit.consumo || 0) + (fit.gasto ? " · −" + miles(fit.gasto) : "") : miles(libres) + "/" + miles(metaDia)) : (fit ? fit.error.toUpperCase() : "CONECTA FITAPP"), x + w * 0.4, y + 1, w * 0.6, 8.5, libres < 0 ? P.alerta : P.suave, { align: "right" });
  segmentos(x, y + 14, w, 12, libres < 0 ? 1.01 : f, P.c[0], 8);
}
function gamerSmall(w, H) {
  txt("🎮 LVL " + nivel, 10, 9, 70, 10);
  txt(fechaCorta, w - 90, 10, 80, 8, P.suave, { align: "right", bold: false });
  txt(ok ? miles(Math.abs(fit.kcal)) : "—", 10, 28, w - 20, 24, ok && fit.kcal < 0 ? P.alerta : P.tinta, { align: "center" });
  txt(ok && fit.kcal < 0 ? "💔 KCAL DE MÁS" : "❤️ HP · KCAL LIBRES", 10, 58, w - 20, 8, P.suave, { align: "center" });
  segmentos(10, 72, w - 20, 10, ok && metaDia ? Math.max(0, fit.kcal) / metaDia : 0, P.c[0], 8);
  const t = datosTiles(false);
  tile(10, 88, (w - 24) / 2, 28, 0, "💧 H2O", t[0][1]); tile(14 + (w - 24) / 2, 88, (w - 24) / 2, 28, 1, "👟 PASOS", t[1][1]);
  txt("🍑 " + rutina.toUpperCase() + (hecho ? " ✓" : ""), 10, 122, w - 20, 8.5, P.tinta, { align: "center" });
  const c = consejos()[0];
  txt((c[0] === "!" ? "⚠️ " : "💪 ") + c[1].toUpperCase(), 8, 140, w - 16, 8, c[0] === "!" ? P.alerta : P.suave, { align: "center" });
}
function gamerMedium(w, H) {
  gamerHeader(11, 9, w - 22, 11);
  hp(11, 26, w - 22, false);
  macrosGamer(11, 52, w - 22);
  const t = datosTiles(false), nombres = ["💧 H2O", "👟 PASOS", "⏱ ENTRENO", "😴 SUEÑO", "📅 SEMANA"], tw = (w - 22 - 16) / 5;
  t.forEach(([, b], i) => tile(11 + i * (tw + 4), 80, tw, 30, i, nombres[i], b));
  txt("🍑 MISIÓN: " + rutina.toUpperCase(), 11, 119, w - 100, 9.5);
  pillHecho(w - 84, 117, 73);
  const c = consejos()[0];
  txt((c[0] === "!" ? "⚠️ ALERTA: " : c[0] === "*" ? "🌟 " : "💪 ") + c[1].toUpperCase(), 11, 139, w - 22, 8.5, c[0] === "!" ? P.alerta : P.suave);
}
function gamerTop(ox, oy, w) {
  gamerHeader(ox + 11, oy + 10, w - 22, 12);
  txt("⭐ XP · ENTRENOS", ox + 11, oy + 27, 130, 8.5, P.suave);
  txt(xp + "/5 → LVL " + (nivel + 1), ox + w - 131, oy + 27, 120, 8.5, P.suave, { align: "right" });
  segmentos(ox + 11, oy + 39, w - 22, 10, xp / 5, P.c[2], 7);
  hp(ox + 11, oy + 52, w - 22, true);
  macrosGamer(ox + 11, oy + 78, w - 22);
  const t = datosTiles(true), tw = (w - 22 - 12) / 4, nombres = ["💧 H2O", "👟 PASOS", "⏱ ACTIVA", "🔥 QUEMÉ", "😴 SUEÑO", "⚖️ PESO", "⚡ ENERGÍA", "🔥 RACHA"];
  t.forEach(([, b], i) => tile(ox + 11 + (i % 4) * (tw + 4), oy + 104 + Math.floor(i / 4) * 32, tw, 28, i, nombres[i], b.toUpperCase()));
  caja(ox + 11, oy + 170, w - 22, 22, 3, P.fondo, P.c[0], 1.5);
  txt("🍑 MISIÓN: " + rutina.toUpperCase(), ox + 17, oy + 175, w * 0.42, 9);
  semanaPuntos(ox + w * 0.52, oy + 181, w * 0.23);
  pillHecho(ox + w - 86, oy + 173, 70);
}
function gamerBottom(x, y, w, hh) {
  const cw = Math.min(w * 0.46, 190);
  calendario(x, y, cw, hh);
  const tx = x + cw + 10, tw = w - cw - 10;
  tipsCaja(tx, y, tw, hh - 16, hh > 200 ? 4 : 2);
  txt("🎯 " + completos + "D · 🔥 " + miles(totalMes) + " · 🏆 " + (X.records || 0) + " · 🏋️ " + (X.entrenosMes || 0), tx, y + hh - 11, tw, 8, P.suave, { align: "center" });
}

function pintar(familia) {
  preparar();
  const widget = new ListWidget();
  widget.url = "https://kirashoujo.github.io/fitapp/";
  widget.refreshAfterDate = new Date(Date.now() + 30 * 60000);
  if (String(familia).startsWith("accessory")) {
    const libres = ok ? miles(fit.kcal) : "—";
    if (familia === "accessoryCircular") {
      widget.addSpacer();
      for (const [t, s] of [[libres, 15], ["kcal", 10]]) { const l = widget.addText(t); l.centerAlignText(); l.minimumScaleFactor = 0.5; l.font = Font.boldRoundedSystemFont(s); }
      widget.addSpacer();
    } else {
      widget.addText(libres + " kcal libres").font = Font.boldRoundedSystemFont(13);
      if (familia === "accessoryRectangular") {
        widget.addText((h ? miles(h.pasos) + " pasos · " : "") + (ok ? litros(fit.agua) : "")).font = Font.mediumRoundedSystemFont(12);
        widget.addText(rutina + (hecho ? " ✓" : "")).font = Font.mediumRoundedSystemFont(11);
      }
    }
    return widget;
  }
  const [w, H] = medidas[familia] || medidas.medium;
  C = new DrawContext(); C.size = new Size(w, H); C.opaque = true; C.respectScreenScale = true;
  C.setFillColor(col(P.fondo)); C.fillRect(new Rect(0, 0, w, H));
  if (GAMER) caja(3, 3, w - 6, H - 6, 14, null, P.c[0], 2);
  if (familia === "small") (GAMER ? gamerSmall : normalSmall)(w, H);
  else if (familia === "large") { if (GAMER) { gamerTop(0, 0, w); gamerBottom(11, 198, w - 22, H - 209); } else { normalTop(0, 0, w); normalBottom(11, 218, w - 22, H - 229); } }
  else if (familia === "extraLarge") { (GAMER ? gamerTop : normalTop)(0, 60, 360); (GAMER ? gamerBottom : normalBottom)(372, 14, w - 384, H - 28); }
  else if (familia === "extraLargePortrait") { (GAMER ? gamerTop : normalTop)(0, 0, w); (GAMER ? gamerBottom : normalBottom)(11, GAMER ? 198 : 218, w - 22, H - (GAMER ? 209 : 229)); }
  else (GAMER ? gamerMedium : normalMedium)(w, H);
  widget.setPadding(0, 0, 0, 0);
  widget.backgroundColor = col(P.fondo);
  const imagen = widget.addImage(C.getImage());
  imagen.resizable = true; imagen.applyFittingContentMode(); imagen.centerAlignImage();
  return widget;
}

// ───────── Arranque ─────────
const entradas = [...textos(args.shortcutParameter), ...textos(args.plainTexts)];
if (config.runsInWidget) {
  await cargarFit(); Script.setWidget(pintar(config.widgetFamily));
} else if (entradas.length || config.runsWithSiri || !config.runsInApp) {
  const lineas = [...new Set(entradas.filter((t) => t.includes("|")))];
  if (!entradas.length) Script.setShortcutOutput("Mi fit · Sin datos recibidos. Historial intacto.");
  else if (lineas.length !== 1) Script.setShortcutOutput("Mi fit · Revisa las barras de Texto. Sin cambios.");
  else Script.setShortcutOutput(actualizar(lineas[0]));
} else {
  const menu = new Alert();
  menu.title = "FitApp · Vista previa";
  menu.message = "Estilo y paleta se eligen en el campo «Parámetro» del widget: normal lavanda, gamer crema, normal orquidea…";
  const opciones = [["Pequeño", "small", "presentSmall"], ["Mediano", "medium", "presentMedium"], ["Grande", "large", "presentLarge"]];
  if (Device.isPad()) {
    opciones.push(["Extragrande", "extraLarge", "presentExtraLarge"]);
    if (typeof ListWidget.prototype.presentExtraLargePortrait === "function") opciones.push(["Extragrande vertical", "extraLargePortrait", "presentExtraLargePortrait"]);
  }
  opciones.forEach((o) => menu.addAction(o[0]));
  menu.addAction("Conectar o desconectar FitApp"); menu.addCancelAction("Cerrar");
  const i = await menu.presentSheet();
  if (i === opciones.length) { await conectarFit(); await cargarFit(); await pintar("medium").presentMedium(); }
  else if (i >= 0) { await cargarFit(); const [, familia, metodo] = opciones[i]; await pintar(familia)[metodo](); }
}
Script.complete();
