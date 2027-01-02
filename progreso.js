/* FitApp Web — fase 3a: revisión semanal, medidas corporales y fotos de progreso. */
'use strict';

// ───────────────────────── Revisión semanal ─────────────────────────

function diasAtras(desde, cantidad) {
  const hoy = claveFecha();
  return Array.from({ length: cantidad }, (_, i) => sumarDias(hoy, -(desde + cantidad - 1 - i)));
}

function resumenSemana(dias) {
  const m = metas();
  const conComida = dias.map((k) => [k, dia(k)]).filter(([, d]) => d && d.entradas.length);
  const r = { diasRegistrados: conComida.length, caloriasPromedio: 0, metaPromedio: m.calorias, diasEnMeta: 0, proteinaPromedio: 0,
    aguaPromedio: 0, entrenamientos: 0, minutos: 0, kcalEjercicio: 0, suenoPromedio: 0, diasConSueno: 0 };
  if (conComida.length) {
    let cal = 0, prot = 0, metasSuma = 0;
    for (const [, d] of conComida) {
      const t = totales(d), meta = d.metaDelDia > 0 ? d.metaDelDia : m.calorias, neto = t.calorias - quemadas(d);
      cal += t.calorias; prot += t.proteina; metasSuma += meta;
      if (neto <= meta + 100 && neto >= meta * 0.7) r.diasEnMeta++;
    }
    r.caloriasPromedio = r0(cal / conComida.length);
    r.proteinaPromedio = r0(prot / conComida.length);
    r.metaPromedio = r0(metasSuma / conComida.length);
  }
  const agua = dias.map(dia).filter((d) => d && d.aguaMl > 0);
  r.aguaPromedio = agua.length ? r0(agua.reduce((s, d) => s + d.aguaMl, 0) / agua.length) : 0;
  const sueno = dias.map(dia).filter((d) => d && d.horasSueno > 0);
  r.diasConSueno = sueno.length;
  r.suenoPromedio = sueno.length ? sueno.reduce((s, d) => s + d.horasSueno, 0) / sueno.length : 0;
  const set = new Set(dias);
  for (const s of S.sesiones) {
    if (!set.has(claveFecha(new Date(s.fecha)))) continue;
    r.entrenamientos++; r.minutos += Number(s.minutos) || 0; r.kcalEjercicio += Number(s.calorias) || 0;
  }
  r.minutos = r0(r.minutos); r.kcalEjercicio = r0(r.kcalEjercicio);
  return r;
}

function areasSemana(a, b) {
  const m = metas(), metaProt = Math.max(m.proteinaG, 1), metaAgua = Math.max(m.aguaMl, 1);
  const alim = (r) => (r.diasRegistrados ? r0(r.diasEnMeta / 7 * 60 + Math.min(r.proteinaPromedio / metaProt, 1) * 40) : 0);
  const ejer = (r) => r0(Math.min(r.minutos / 150, 1) * 100);
  const desc = (r) => (r.diasConSueno ? r0((r.suenoPromedio >= 7 && r.suenoPromedio <= 9 ? 1 : r.suenoPromedio >= 6 ? 0.7 : 0.4) * r.diasConSueno / 7 * 100) : 0);
  const habi = (r) => r0(r.diasRegistrados / 7 * 60 + Math.min(r.aguaPromedio / metaAgua, 1) * 40);
  const tend = (x, y) => (x > y + 5 ? 1 : x < y - 5 ? -1 : 0);
  return [
    { nombre: 'Alimentación', icono: '🍽️', p: alim(a), t: tend(alim(a), alim(b)), detalle: `${a.diasEnMeta} de 7 días en tu meta · proteína ${a.proteinaPromedio}/${metaProt} g` },
    { nombre: 'Ejercicio', icono: '🏃‍♀️', p: ejer(a), t: tend(ejer(a), ejer(b)), detalle: `${a.entrenamientos} sesiones · ${a.minutos} de 150 min` },
    { nombre: 'Descanso', icono: '😴', p: desc(a), t: tend(desc(a), desc(b)), detalle: a.diasConSueno ? `Promedio ${fmt(a.suenoPromedio)} h por noche` : 'Sin registros de sueño' },
    { nombre: 'Hábitos', icono: '✅', p: habi(a), t: tend(habi(a), habi(b)), detalle: `${a.diasRegistrados} días registrados · agua ${a.aguaPromedio}/${metaAgua} ml` }
  ];
}

function tendenciaPeso() {
  const desde = sumarDias(claveFecha(), -28), base = fechaDeClave(desde).getTime();
  const puntos = [];
  for (const [k, d] of Object.entries(S.dias)) if (k >= desde && d.pesoKg) puntos.push([(fechaDeClave(k).getTime() - base) / 864e5, d.pesoKg]);
  for (const m of S.medidas) { const k = claveFecha(new Date(m.fecha)); if (k >= desde && m.pesoKg) puntos.push([(new Date(m.fecha).getTime() - base) / 864e5, m.pesoKg]); }
  if (puntos.length < 2) return null;
  const n = puntos.length, sx = puntos.reduce((s, p) => s + p[0], 0), sy = puntos.reduce((s, p) => s + p[1], 0);
  const sxy = puntos.reduce((s, p) => s + p[0] * p[1], 0), sxx = puntos.reduce((s, p) => s + p[0] * p[0], 0);
  const den = n * sxx - sx * sx;
  if (Math.abs(den) < 1e-4) return null;
  return (n * sxy - sx * sy) / den * 7;
}

function textoTendencia(kg) {
  if (kg == null) return 'Registra tu peso al menos 2 veces para ver la tendencia.';
  const c = (kg > 0 ? '+' : '') + fmt(kg);
  if (S.perfil.objetivo === 'perderPeso') {
    if (kg < -1) return `${c} kg/semana: bajas rápido; asegúrate de comer suficiente proteína.`;
    if (kg <= -0.2) return `${c} kg/semana: ¡ritmo ideal para perder grasa!`;
    return `${c} kg/semana: estable. Puede ser retención de líquidos; mira la cintura.`;
  }
  if (S.perfil.objetivo === 'ganarMasa') return kg > 0 ? `${c} kg/semana: vas subiendo.` : `${c} kg/semana: aún no subes; come un poco más.`;
  return Math.abs(kg) < 0.3 ? `${c} kg/semana: peso estable.` : `${c} kg/semana.`;
}

function cambioCintura() {
  const l = S.medidas.filter((m) => m.cinturaCm).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  return l.length >= 2 ? l[l.length - 1].cinturaCm - l[0].cinturaCm : null;
}

function ajustesSemana(a, kg) {
  const m = metas(), lista = [];
  if (a.diasRegistrados < 5) lista.push(['📝', 'Registra al menos 5 días', `Registraste ${a.diasRegistrados} de 7. Usa «Repetir de ayer», tus comidas frecuentes o la voz para hacerlo en segundos.`]);
  if (a.diasRegistrados && a.caloriasPromedio > a.metaPromedio + 150) lista.push(['➖', 'Recorta unas 150 kcal al día', `Promediaste ${a.caloriasPromedio} kcal y tu meta es ${a.metaPromedio}. Cambia una merienda o una bebida azucarada.`]);
  if (a.diasRegistrados && a.metaPromedio && a.caloriasPromedio < a.metaPromedio * 0.75) lista.push(['⚠️', 'Estás comiendo muy poco', `Promediaste ${a.caloriasPromedio} kcal. Comer muy por debajo de la meta te quita energía y masa muscular.`]);
  if (m.proteinaG && a.diasRegistrados && a.proteinaPromedio < m.proteinaG * 0.8) lista.push(['🐟', 'Más proteína en el desayuno', `Llegaste a ${a.proteinaPromedio} de ${m.proteinaG} g. Suma huevos, yogur griego o queso blanco por la mañana.`]);
  if (a.minutos < 90) lista.push(['🚶‍♀️', 'Suma 3 rutinas cortas', `Hiciste ${a.minutos} min. Tres rutinas de 20 min (o caminatas) te acercan a los 150 min recomendados.`]);
  if (a.diasConSueno && a.suenoPromedio < 7) lista.push(['🛏️', 'Acuéstate 30 minutos antes', `Dormiste ${fmt(a.suenoPromedio)} h en promedio. Dormir poco aumenta el hambre y el antojo de dulce.`]);
  if (!a.diasConSueno) lista.push(['🌙', 'Registra tu descanso', 'En «Hoy» anota cuántas horas dormiste para analizar tu descanso.']);
  if (a.aguaPromedio < m.aguaMl * 0.7) lista.push(['💧', 'Un vaso de agua con cada comida', `Promediaste ${a.aguaPromedio} ml de ${m.aguaMl}.`]);
  if (S.perfil.objetivo === 'perderPeso' && kg != null && kg > -0.1 && a.diasEnMeta >= 5) lista.push(['🎚️', 'Pequeño ajuste de meta', 'Cumples tu meta pero el peso no baja. Prueba bajar 100 kcal o sumar 2.000 pasos diarios por 2 semanas.']);
  if (!lista.length) lista.push(['⭐', '¡Sigue así!', 'Todo va en buen camino. Si quieres un reto, sube un poco el peso en tus rutinas de glúteo.']);
  return lista.slice(0, 4);
}

VISTAS_EXTRA.revision = function () {
  const actual = resumenSemana(diasAtras(0, 7)), anterior = resumenSemana(diasAtras(7, 7));
  const areas = areasSemana(actual, anterior), puntaje = r0(areas.reduce((s, x) => s + x.p, 0) / areas.length);
  const kg = tendenciaPeso(), cintura = cambioCintura();
  const mensaje = puntaje >= 80 ? '¡Semana excelente! Mantén lo que estás haciendo.' : puntaje >= 60 ? 'Buena semana. Con un par de ajustes llegas al siguiente nivel.'
    : puntaje >= 40 ? 'Vas avanzando. Enfócate en uno o dos ajustes esta semana.' : 'Empecemos de a poco: elige un solo ajuste para esta semana.';
  const dias = diasAtras(0, 7), m = metas();
  const barras = dias.map((k) => { const d = dia(k), c = r0(totales(d).calorias); return { y: c, color: c > m.calorias + 100 ? '#FF5E62' : '#F5A524' }; });
  const color = (p) => (p >= 70 ? '#22C47A' : p >= 40 ? '#FF8A3D' : '#FF5E62');
  return cabecera('Revisión semanal', '‹ Atrás') + `<div class="hoja-cuerpo pila">
    <div class="portada fila" style="background:linear-gradient(135deg,#9B5CFF,#FF4F8B);gap:18px">
      <div class="anillo" style="width:110px;height:110px">${anillo(puntaje / 100, 110, 11)}<div class="centro-anillo"><span class="grande" style="font-size:30px">${puntaje}</span><span class="mini">de 100</span></div></div>
      <div><div style="font-size:20px;font-weight:800">Tu semana</div><div class="peq" style="opacity:.95">${mensaje}</div></div></div>
    ${areas.map((x) => `<div class="tarjeta pila" style="gap:8px">
      <div class="fila entre"><span class="negrita">${x.icono} ${x.nombre}</span><b style="font-size:22px;color:${color(x.p)}">${x.p}</b></div>
      <div class="barra clara"><i style="width:${x.p}%;background:${color(x.p)}"></i></div>
      <div class="mini suave">${x.detalle}</div>
      <div class="mini negrita" style="color:${x.t >= 0 ? 'var(--verde)' : 'var(--coral)'}">${x.t > 0 ? '↗︎ Mejor' : x.t < 0 ? '↘︎ Peor' : '→ Igual'} que la semana pasada</div></div>`).join('')}
    <div class="tarjeta"><h3>🔥 Calorías de la semana</h3>${grafica(barras, { barras: true, meta: m.calorias, etiquetas: dias.map((k) => fechaDeClave(k).toLocaleDateString('es', { weekday: 'narrow' })) })}
      <div class="mini suave">Promedio ${actual.caloriasPromedio} kcal en ${actual.diasRegistrados} días · ejercicio ${actual.kcalEjercicio} kcal</div></div>
    <div class="tarjeta"><h3>📉 Tendencia (4 semanas)</h3><div class="peq">${textoTendencia(kg)}</div>
      ${cintura != null ? `<div class="peq suave" style="margin-top:6px">Cintura: ${cintura > 0 ? '+' : ''}${fmt(cintura)} cm desde tu primera medida.</div>` : ''}</div>
    <div class="subtitulo">Pequeños ajustes para esta semana</div>
    ${ajustesSemana(actual, kg).map(([e, t, d]) => `<div class="tarjeta fila" style="align-items:flex-start"><div class="icono-caja" style="background:var(--principal)">${e}</div><div><div class="negrita">${t}</div><div class="peq suave">${d}</div></div></div>`).join('')}
    <div class="mini tenue">Se compara con los 7 días anteriores. Son sugerencias generales; ante dudas de salud consulta a un profesional.</div>
  </div>`;
};

// ───────────────────────── Medidas corporales ─────────────────────────

const TIPOS_MEDIDA = [
  { id: 'pesoKg', nombre: 'Peso', u: 'kg', paso: 0.1, min: 30, max: 300, ayuda: 'En ayunas, después de ir al baño.' },
  { id: 'cinturaCm', nombre: 'Cintura', u: 'cm', paso: 0.5, min: 10, max: 250, ayuda: 'A la altura del ombligo, sin apretar.' },
  { id: 'caderaCm', nombre: 'Cadera', u: 'cm', paso: 0.5, min: 10, max: 250, ayuda: 'En la parte más ancha de los glúteos.' },
  { id: 'bustoCm', nombre: 'Busto', u: 'cm', paso: 0.5, min: 10, max: 250, ayuda: 'En la parte más llena del pecho, sin apretar.', nuevo: true },
  { id: 'abdomenBajoCm', nombre: 'Abdomen bajo', u: 'cm', paso: 0.5, min: 10, max: 250, ayuda: 'Unos 5 cm debajo del ombligo.', nuevo: true },
  { id: 'brazoCm', nombre: 'Brazo', u: 'cm', paso: 0.5, min: 10, max: 250, ayuda: 'A mitad del brazo, relajado.' },
  { id: 'musloCm', nombre: 'Muslo', u: 'cm', paso: 0.5, min: 10, max: 250, ayuda: 'En la parte más ancha del muslo.' },
  { id: 'pantorrillaCm', nombre: 'Pantorrilla', u: 'cm', paso: 0.5, min: 10, max: 150, ayuda: 'En la parte más ancha, de pie.', nuevo: true },
  { id: 'cuelloCm', nombre: 'Cuello', u: 'cm', paso: 0.5, min: 10, max: 250, ayuda: 'Debajo de la manzana de Adán.' }
];

const medidasEscritas = (h) => TIPOS_MEDIDA.filter((t) => { const v = leerNum(h.valores[t.id]); return v != null && v >= t.min && v <= t.max; }).length;
function textoGuardarMedidas(h) {
  const n = medidasEscritas(h);
  return n ? `✓ Guardar ${n} medida${n === 1 ? '' : 's'}` : '✓ Guardar medidas';
}
function actualizarBotonMedidas(h) { const b = document.getElementById('btn-medidas'); if (b) b.textContent = textoGuardarMedidas(h); }

function ultimaMedida(tipo) {
  const l = S.medidas.filter((m) => m[tipo] != null).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  return l.length ? l[l.length - 1][tipo] : null;
}

VISTAS_EXTRA.medidas = function (h) {
  if (!h.valores) {
    h.valores = {};
    for (const t of TIPOS_MEDIDA) h.valores[t.id] = '';   // 1.7: empiezan vacías; solo se guarda lo que escribas hoy
    h.sel = h.sel || 'cinturaCm';
  }
  const tipo = TIPOS_MEDIDA.find((t) => t.id === h.sel);
  const puntos = S.medidas.filter((m) => m[h.sel] != null).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const cintura = ultimaMedida('cinturaCm'), cadera = ultimaMedida('caderaCm');
  const icc = cintura && cadera ? cintura / cadera : null, ica = cintura && S.perfil.alturaCm ? cintura / S.perfil.alturaCm : null;
  const [bajo, alto] = S.perfil.sexo === 'masculino' ? [0.9, 1.0] : [0.8, 0.85];
  const historial = S.medidas.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 12);
  return cabecera('Medidas corporales', '‹ Atrás') + `<div class="hoja-cuerpo pila">
    ${tarjetaSilueta(h)}
    <div class="tarjeta pila">
      <h3>📏 Medidas de hoy</h3><div class="mini suave">Solo se guarda lo que escribas hoy. Lo que dejes vacío no cambia. Con − y + partes de tu última medida.</div>
      ${TIPOS_MEDIDA.map((t) => { const ult = ultimaMedida(t.id) ?? (t.id === 'pesoKg' ? S.perfil.pesoActualKg : null); return `<div class="pila" style="gap:4px">
        <div class="fila entre"><span><span class="negrita">${t.nombre}</span>${t.nuevo && ult == null ? ' <span class="mini" style="color:var(--violeta);font-weight:700">nuevo</span>' : ''}</span>
          <span class="numerico" style="width:200px"><button class="circulo" data-a="medida-paso" data-t="${t.id}" data-n="${-t.paso}">−</button>
          <input type="text" inputmode="decimal" data-medida="${t.id}" value="${esc(h.valores[t.id])}" placeholder="—" style="padding:9px 6px;font-size:17px">
          <button class="circulo" data-a="medida-paso" data-t="${t.id}" data-n="${t.paso}">+</button></span></div>
        <div class="mini tenue">${ult != null ? `<b class="suave">Última: ${fmt(ult)} ${t.u}</b> · ` : ''}${t.ayuda}${ult != null ? '' : ` (${t.u})`}</div></div>`; }).join('')}
      <button class="boton" id="btn-medidas" style="background:linear-gradient(135deg,#2F8CFF,#5B5CE6)" data-a="guardar-medidas">${textoGuardarMedidas(h)}</button>
    </div>
    ${S.medidas.length ? `<div class="tarjeta pila">
      <div class="fila entre"><h3 style="margin:0">📈 Evolución</h3>
        <select id="medida-sel" style="width:auto;padding:8px 34px 8px 12px">${TIPOS_MEDIDA.map((t) => `<option value="${t.id}" ${t.id === h.sel ? 'selected' : ''}>${t.nombre}</option>`).join('')}</select></div>
      ${puntos.length >= 2 ? grafica(puntos.map((p) => ({ y: p[h.sel] })), { color: '#2F8CFF', etiquetas: puntos.map((p) => new Date(p.fecha).toLocaleDateString('es', { day: 'numeric', month: 'short' })) })
        : `<div class="vacio peq">Necesitas al menos 2 registros de ${tipo.nombre.toLowerCase()} para ver la tendencia.</div>`}
      ${puntos.length >= 2 ? `<div class="fila entre peq"><span class="suave">Cambio total</span><b>${(() => { const c = puntos[puntos.length - 1][h.sel] - puntos[0][h.sel]; return (c > 0 ? '+' : '') + fmt(c) + ' ' + tipo.u; })()}</b></div>` : ''}
    </div>` : ''}
    ${icc || ica ? `<div class="tarjeta pila" style="gap:6px"><h3>❤️ Indicadores de salud</h3>
      ${icc ? `<div class="fila entre"><span>Cintura / cadera</span><b>${icc.toFixed(2)}</b></div><div class="mini suave">${icc < bajo ? 'Riesgo bajo' : icc <= alto ? 'Riesgo moderado' : 'Riesgo alto: reducir cintura ayuda a tu salud'}</div>` : ''}
      ${ica ? `<div class="fila entre"><span>Cintura / altura</span><b>${ica.toFixed(2)}</b></div><div class="mini suave">${ica < 0.5 ? 'Saludable (menor a 0.5)' : 'Por encima de 0.5: meta, cintura < media altura'}</div>` : ''}
      <div class="mini tenue">Son referencias generales, no un diagnóstico.</div></div>` : ''}
    ${historial.length ? `<div class="subtitulo">Historial</div><div class="lista">${historial.map((m) => `<div class="item"><span class="crece">
      <div class="nombre">${new Date(m.fecha).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
      <div class="mini suave">${TIPOS_MEDIDA.filter((t) => m[t.id] != null).map((t) => `${t.nombre} ${fmt(m[t.id])}`).join(' · ')}</div></span>
      <button class="tenue" data-a="borrar-medida" data-fecha="${esc(m.fecha)}" aria-label="Eliminar">✕</button></div>`).join('')}</div>` : ''}
  </div>`;
};

// ───────────────────────── Fotos de progreso (IndexedDB) ─────────────────────────

const VISTAS_FOTO = { frente: 'Frente', lado: 'Lado', espalda: 'Espalda' };
let bdFotos = null;

function abrirBD() {
  if (bdFotos) return Promise.resolve(bdFotos);
  return new Promise((ok, mal) => {
    const req = indexedDB.open('fitapp-fotos', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('fotos', { keyPath: 'id' });
    req.onsuccess = () => { bdFotos = req.result; ok(bdFotos); };
    req.onerror = () => mal(req.error);
  });
}
async function tx(modo, fn) {
  const bd = await abrirBD();
  return new Promise((ok, mal) => {
    const t = bd.transaction('fotos', modo), store = t.objectStore('fotos');
    const r = fn(store);
    t.oncomplete = () => ok(r && 'result' in r ? r.result : undefined);
    t.onerror = () => mal(t.error);
  });
}
const todasLasFotos = () => tx('readonly', (s) => s.getAll()).then((l) => (l || []).sort((a, b) => (a.fecha < b.fecha ? 1 : -1)));
const guardarFoto = (f) => tx('readwrite', (s) => s.put(f));
const borrarFoto = (id) => tx('readwrite', (s) => s.delete(id));

function comprimir(archivo, maximo = 1400) {
  return new Promise((ok, mal) => {
    const img = new Image(), url = URL.createObjectURL(archivo);
    img.onload = () => {
      const esc = Math.min(1, maximo / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo leer la foto'))), 'image/jpeg', 0.78);
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No se pudo leer la foto')); };
    img.src = url;
  });
}

const blobABase64 = (b) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(b); });
const base64ABlob = (t) => { const bin = atob(t), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new Blob([arr], { type: 'image/jpeg' }); };

window.fotosParaRespaldo = async function () {
  try {
    const fotos = await todasLasFotos();
    return Promise.all(fotos.map(async (f) => ({ fecha: f.fecha, vista: f.vista, imagen: await blobABase64(f.blob) })));
  } catch (e) { return []; }
};
window.importarFotos = async function (lista) {
  try {
    await tx('readwrite', (s) => s.clear());
    for (const f of lista) await guardarFoto({ id: uid(), fecha: f.fecha, vista: f.vista || 'frente', blob: base64ABlob(f.imagen) });
  } catch (e) { console.warn('fotos', e); }
};

let urlsFotos = [];
VISTAS_EXTRA.fotos = function (h) {
  h.vista = h.vista || 'frente';
  return cabecera('Fotos de progreso', '‹ Atrás') + `<div class="hoja-cuerpo pila">
    <div class="segmentos">${Object.entries(VISTAS_FOTO).map(([k, v]) => `<button class="${h.vista === k ? 'sel' : ''}" data-a="vista-foto" data-v="${k}">${v}</button>`).join('')}</div>
    <div class="tarjeta pila"><h3>📸 Nueva foto de ${VISTAS_FOTO[h.vista].toLowerCase()}</h3>
      <div class="peq suave">Cada 2–4 semanas, misma luz, misma ropa y misma distancia. Las fotos y las medidas muestran el cambio aunque la balanza no se mueva.</div>
      <button class="boton" style="background:linear-gradient(135deg,#FF4F8B,#9B5CFF)" data-a="abrir-camara">📷 Tomar foto con guía</button>
      <label class="boton secundario">🖼️ Elegir de la galería<input type="file" accept="image/*" id="foto-progreso" hidden></label>
      <div class="mini tenue">🔒 Privadas: se guardan solo en este teléfono (y en tu respaldo si lo eliges).</div></div>
    <div id="fotos-contenido"><div class="vacio peq">Cargando…</div></div></div>`;
};

/** Último valor de una medida registrado hasta esa fecha (el peso también sale de tus registros diarios). */
function valorEn(fecha, id) {
  const k = claveFecha(new Date(fecha));
  let mejor = null, fechaMejor = '';
  for (const m of S.medidas) { const km = claveFecha(new Date(m.fecha)); if (m[id] != null && km <= k && km >= fechaMejor) { mejor = m[id]; fechaMejor = km; } }
  if (id === 'pesoKg') for (const [kd, d] of Object.entries(S.dias)) if (d.pesoKg && kd <= k && kd >= fechaMejor) { mejor = d.pesoKg; fechaMejor = kd; }
  return mejor;
}

async function pintarFotos() {
  const h = hojaActual();
  const cont = $('#fotos-contenido');
  if (!h || h.tipo !== 'fotos' || !cont) return;
  urlsFotos.forEach((u) => URL.revokeObjectURL(u)); urlsFotos = [];
  let lista = [];
  try { lista = (await todasLasFotos()).filter((f) => f.vista === h.vista); } catch (e) { cont.innerHTML = '<div class="vacio peq">Este navegador no permite guardar fotos.</div>'; return; }
  const url = (f) => { const u = URL.createObjectURL(f.blob); urlsFotos.push(u); return u; };
  const fecha = (f) => new Date(f.fecha).toLocaleDateString('es', { day: 'numeric', month: 'short', year: '2-digit' });
  let html = '';
  if (lista.length >= 2) {
    const antes = lista.find((f) => f.id === h.antes) || lista[lista.length - 1], despues = lista.find((f) => f.id === h.despues) || lista[0];
    const sel = (campo, actual) => `<select data-comparar="${campo}" style="padding:8px 30px 8px 10px;font-size:13px">${lista.map((f) => `<option value="${f.id}" ${f.id === actual.id ? 'selected' : ''}>${fecha(f)}</option>`).join('')}</select>`;
    const dias = Math.abs(Math.round((new Date(despues.fecha) - new Date(antes.fecha)) / 864e5));
    const cambio = (id) => { const a = valorEn(antes.fecha, id), b = valorEn(despues.fecha, id); return a != null && b != null ? b - a : null; };
    const txt = (v, u) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v))} ${u}`);
    const pos = h.corte ?? 50;
    html += `<div class="tarjeta pila"><h3>↔️ Antes y después</h3>
      <div class="comparador" id="comparador">
        <img src="${url(despues)}" alt="Después">
        <img src="${url(antes)}" alt="Antes" id="comp-antes" style="clip-path:inset(0 ${100 - pos}% 0 0)">
        <div class="comp-linea" id="comp-linea" style="left:${pos}%"><span>⇆</span></div>
        <span class="comp-fecha" style="left:10px">${fecha(antes)}</span><span class="comp-fecha" style="right:10px">${fecha(despues)}</span>
      </div>
      <div class="mini suave centro">Arrastra la línea para ver el cambio</div>
      <div class="cuadricula">${sel('antes', antes)}${sel('despues', despues)}</div>
      <div class="macros" style="margin-top:0"><div class="macro"><div class="mini">Días</div><b>${dias}</b></div>
        <div class="macro"><div class="mini">Peso</div><b>${txt(cambio('pesoKg'), 'kg')}</b></div>
        <div class="macro"><div class="mini">Cintura</div><b>${txt(cambio('cinturaCm'), 'cm')}</b></div></div></div>`;
  }
  if (lista.length >= 2) html += `<button class="boton" style="background:linear-gradient(135deg,#2A2733,#5B5CE6)" data-a="abrir-timelapse">🎬 Ver mi evolución (${lista.length} fotos)</button>`;
  html += `<div class="subtitulo">Todas (${lista.length})</div>`;
  contarFotos();
  html += lista.length ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${lista.map((f) => `<div class="pila" style="gap:4px">
      <img src="${url(f)}" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px">
      <div class="fila entre mini"><span class="suave">${fecha(f)}</span><button class="tenue" data-a="borrar-foto" data-id="${f.id}" aria-label="Eliminar">✕</button></div></div>`).join('')}</div>`
    : `<div class="vacio peq">Aún no tienes fotos de ${VISTAS_FOTO[h.vista].toLowerCase()}.</div>`;
  cont.innerHTML = html;
}

// ───────────────────────── Entradas en Progreso ─────────────────────────

EXTRA_PROGRESO.unshift(function () {
  const acceso = (a, icono, titulo, detalle, g) => `<button class="tarjeta fila" style="text-align:left;background:${g};color:#fff" data-a="${a}">
    <div class="icono-caja" style="background:rgba(255,255,255,.22)">${icono}</div>
    <div class="crece"><div class="negrita">${titulo}</div><div class="mini" style="opacity:.92">${detalle}</div></div><span>›</span></button>`;
  return `<div class="pila">
    ${acceso('abrir-logros', '🏅', `Logros · ${calcularLogros().filter((l) => l.hecho).length} de ${LOGROS.length}`, 'Medallas por rachas, récords, agua, fotos y programas', 'linear-gradient(135deg,#FFC233,#FF8A3D)')}
    ${acceso('abrir-mes', '🌸', `Tu ${nombreMes(claveFecha().slice(0, 7))}`, 'Resumen del mes: entrenos, constancia, medidas y récords', 'linear-gradient(135deg,#FF4F8B,#FF8A3D)')}
    ${acceso('abrir-revision', '✨', 'Revisión semanal', 'Cómo vas y pequeños ajustes', 'linear-gradient(135deg,#9B5CFF,#FF4F8B)')}
    ${acceso('abrir-medidas', '📏', 'Medidas corporales', 'Cintura, cadera, busto, brazos, muslos y más', 'linear-gradient(135deg,#2F8CFF,#5B5CE6)')}
    ${acceso('abrir-fotos', '📸', 'Fotos de progreso', 'Antes y después: frente, lado y espalda', 'linear-gradient(135deg,#FF8A3D,#FF4F8B)')}
  </div>`;
});

// ───────────────────────── Acciones ─────────────────────────

Object.assign(acciones, {
  'abrir-revision': () => abrir({ tipo: 'revision' }),
  'abrir-logros': () => abrir({ tipo: 'logros' }),
  zona: (b) => { const h = hojaActual(); h.sel = b.dataset.t; pintarHoja(); },
  'abrir-timelapse': () => { const h = hojaActual(); abrir({ tipo: 'timelapse', clase: 'hoja-sesion', vista: h.vista, vel: 900, alPintar: iniciarTimelapse }); },
  'tl-pausa': () => { TL.pausado = !TL.pausado; const b = $('#tl-pausa'); if (b) b.textContent = TL.pausado ? '▶ Seguir' : '⏸ Pausa'; },
  'tl-vel': (b) => { const h = hojaActual(); h.vel = Number(b.dataset.v); TL.vel = h.vel; document.querySelectorAll('[data-a="tl-vel"]').forEach((x) => x.classList.toggle('sel', x === b)); },
  'tl-guardar': () => grabarTimelapse(),
  'tl-cerrar': () => { pararTimelapse(); cerrar(); },
  'abrir-mes': () => abrir({ tipo: 'mes', mes: claveFecha().slice(0, 7) }),
  'mes-paso': (b) => { const h = hojaActual(); h.mes = sumarMes(h.mes, Number(b.dataset.n)); pintarHoja(); },
  'abrir-medidas': () => abrir({ tipo: 'medidas' }),
  'abrir-fotos': () => abrir({ tipo: 'fotos', alPintar: pintarFotos }),
  'abrir-camara': () => { const h = hojaActual(); abrir({ tipo: 'camara', clase: 'hoja-sesion', vista: h.vista, frontal: true, espera: 10, opacidad: 40, alPintar: conectarCamara }); },
  'cerrar-camara': () => { apagarCamara(); cerrar(); },
  'girar-camara': () => { const h = hojaActual(); h.frontal = !h.frontal; apagarCamara(); pintarHoja(); },
  'espera-camara': (b) => { const h = hojaActual(); h.espera = Number(b.dataset.s); document.querySelectorAll('[data-a="espera-camara"]').forEach((x) => x.classList.toggle('sel', x === b)); },
  disparar: () => disparar(),
  sentir: (b) => {
    const d = dia(b.dataset.k, true), c = b.dataset.c, v = Number(b.dataset.v);
    d.sensaciones = Object.assign({}, d.sensaciones);
    if (c === 'periodo') d.sensaciones.periodo = !d.sensaciones.periodo; else d.sensaciones[c] = d.sensaciones[c] === v ? null : v;
    guardar(); pintar();
  },
  'medida-paso': (b) => {
    const h = hojaActual(), t = TIPOS_MEDIDA.find((x) => x.id === b.dataset.t);
    const actual = leerNum(h.valores[t.id]) ?? ultimaMedida(t.id) ?? (t.id === 'pesoKg' ? S.perfil.pesoActualKg : t.id === 'pantorrillaCm' ? 35 : t.id === 'bustoCm' ? 90 : t.id === 'cuelloCm' ? 33 : t.id === 'brazoCm' ? 28 : t.id === 'musloCm' ? 55 : 80);
    h.valores[t.id] = fmt(clamp(actual + Number(b.dataset.n), t.min, t.max));
    const input = document.querySelector(`[data-medida="${t.id}"]`); if (input) input.value = h.valores[t.id];
    actualizarBotonMedidas(h);
  },
  'guardar-medidas': () => {
    const h = hojaActual(), m = { fecha: iso(new Date()) };
    let alguna = false;
    for (const t of TIPOS_MEDIDA) {
      const v = leerNum(h.valores[t.id]);
      if (v != null && v >= t.min && v <= t.max) { m[t.id] = r1(v); alguna = true; }
    }
    if (!alguna) return aviso('Escribe al menos una medida');
    S.medidas.push(m);
    if (m.pesoKg) { S.perfil.pesoActualKg = m.pesoKg; dia(claveFecha(), true).pesoKg = m.pesoKg; aplicarMetas(); }
    const n = medidasEscritas(h);
    h.valores = null;
    guardar(); pintarHoja(); aviso(n === 1 ? 'Medida guardada' : `${n} medidas guardadas`);
  },
  'borrar-medida': async (b) => {
    if (!(await preguntar('¿Eliminar este registro?', 'Eliminar'))) return;
    S.medidas = S.medidas.filter((m) => m.fecha !== b.dataset.fecha); guardar(); pintarHoja();
  },
  'vista-foto': (b) => { const h = hojaActual(); h.vista = b.dataset.v; h.antes = h.despues = null; pintarHoja(); },
  'borrar-foto': async (b) => { if (!(await preguntar('¿Eliminar esta foto?', 'Eliminar'))) return; await borrarFoto(b.dataset.id); pintarFotos(); }
});

document.addEventListener('input', (ev) => {
  const el = ev.target, h = hojaActual();
  if (h && h.tipo === 'medidas' && el.dataset.medida) { h.valores[el.dataset.medida] = el.value; actualizarBotonMedidas(h); }
  if (h && h.tipo === 'camara' && el.id === 'cam-op') {
    h.opacidad = Number(el.value);
    const g = $('#cam-guia'); if (g) g.style.opacity = h.opacidad / 100;
    const t = $('#cam-op-t'); if (t) t.textContent = h.opacidad + ' %';
  }
});
document.addEventListener('change', async (ev) => {
  const el = ev.target, h = hojaActual();
  if (!h) return;
  if (el.id === 'medida-sel') { h.sel = el.value; pintarHoja(); }
  if (el.dataset.comparar) { h[el.dataset.comparar] = el.value; pintarFotos(); }
  if (el.id === 'foto-progreso' && el.files && el.files[0]) {
    try {
      const blob = await comprimir(el.files[0]);
      await guardarFoto({ id: uid(), fecha: iso(new Date()), vista: h.vista, blob });
      if (h.tipo === 'camara') { apagarCamara(); cerrar(); }
      aviso('Foto guardada'); pintarFotos();
    } catch (e) { avisoLargo(e.message); }
    el.value = '';
  }
});

// ───────────────────────── Resumen del mes (1.7) ─────────────────────────

const nombreMes = (mes) => new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1, 1).toLocaleDateString('es', { month: 'long' });
function sumarMes(mes, n) { const d = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1); return claveFecha(d).slice(0, 7); }
const enMes = (fecha, mes) => claveFecha(new Date(fecha)).slice(0, 7) === mes;

/** Cambio de una medida dentro del mes: última menos primera (null si hay menos de 2). */
function cambioMes(lista) { return lista.length >= 2 ? lista[lista.length - 1] - lista[0] : null; }

function datosMes(mes) {
  const hoy = claveFecha(), primero = mes + '-01', ultimoDia = sumarDias(sumarMes(mes, 1) + '-01', -1);
  const fin = ultimoDia < hoy ? ultimoDia : hoy, diasMes = Number(ultimoDia.slice(8));
  const transcurridos = primero > hoy ? 0 : Number(fin.slice(8));
  const ses = S.sesiones.filter((x) => enMes(x.fecha, mes));
  const diasConEntreno = new Set(ses.map((x) => claveFecha(new Date(x.fecha))));
  const meta = typeof diasMeta === 'function' ? diasMeta() : 4;
  const esperados = Math.max(1, Math.round(meta * transcurridos / 7));
  const pesos = [];
  for (let i = 0; i < transcurridos; i++) { const d = dia(sumarDias(primero, i)); if (d && d.pesoKg) pesos.push(d.pesoKg); }
  const med = S.medidas.filter((m) => enMes(m.fecha, mes)).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const serieDe = (id) => med.filter((m) => m[id] != null).map((m) => m[id]);
  // Mejor subida de peso en un ejercicio este mes, comparado con antes del mes.
  let mejora = null;
  const porEj = {};
  for (const s of S.series) (porEj[s.ejercicio] = porEj[s.ejercicio] || []).push(s);
  for (const [nombre, regs] of Object.entries(porEj)) {
    const antes = regs.filter((r) => claveFecha(new Date(r.fecha)) < primero), ahora = regs.filter((r) => enMes(r.fecha, mes));
    if (!antes.length || !ahora.length) continue;
    const dif = Math.max(...ahora.map((r) => r.kg || 0)) - Math.max(...antes.map((r) => r.kg || 0));
    if (dif > 0 && (!mejora || dif > mejora.dif)) mejora = { nombre, dif };
  }
  // Día de la semana con más entrenos del plan sin hacer.
  const faltas = {};
  if (typeof diaPlan === 'function') for (let i = 0; i < transcurridos; i++) {
    const k = sumarDias(primero, i); if (k >= hoy) break;
    const n = fechaDeClave(k).getDay() + 1, d = diaPlan(n);
    if (d && d.codigoRutina && !diasConEntreno.has(k)) faltas[n] = (faltas[n] || 0) + 1;
  }
  const peorDia = Object.entries(faltas).sort((a, b) => b[1] - a[1])[0];
  return {
    hechos: diasConEntreno.size, esperados, meta, transcurridos, diasMes, futuro: primero > hoy,
    minutos: ses.reduce((a, x) => a + (x.minutos || 0), 0),
    records: ses.reduce((a, x) => a + (x.records || 0), 0),
    peso: cambioMes(pesos), cintura: cambioMes(serieDe('cinturaCm')), cadera: cambioMes(serieDe('caderaCm')),
    mejora, peorDia: diasConEntreno.size && peorDia && peorDia[1] >= 2 ? NOMBRE_DIA[Number(peorDia[0]) - 1] : null
  };
}

VISTAS_EXTRA.mes = function (h) {
  const d = datosMes(h.mes), hoyMes = claveFecha().slice(0, 7), nombre = nombreMes(h.mes);
  const Nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
  const constancia = Math.min(100, Math.round(d.hechos / d.esperados * 100));
  const signo = (v, u) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v))} ${u}`);
  const horas = d.minutos >= 60 ? `${fmt(Math.round(d.minutos / 6) / 10)} horas` : `${d.minutos} minuto${d.minutos === 1 ? '' : 's'}`;
  const mini = (t, v, nota) => `<div class="mini-tarjeta"><span class="mini suave">${t}</span><span class="valor">${v}</span>${nota ? `<span class="mini suave">${nota}</span>` : ''}</div>`;
  const notas = [];
  if (d.mejora) notas.push(`🌟 Mejoraste: ${esc(d.mejora.nombre)} +${fmt(d.mejora.dif)} kg`);
  else if (d.hechos) notas.push(`🌟 Entrenaste ${d.hechos} ${d.hechos === 1 ? 'día' : 'días'} este mes`);
  if (d.peorDia) notas.push(`🌱 Puedes trabajar: los ${d.peorDia.toLowerCase()} se te suelen pasar`);
  if (!d.futuro) notas.push(`🎯 ${h.mes === hoyMes ? 'Meta' : 'Para el próximo mes'}: ${d.meta} días por semana${constancia >= 90 ? ' (¡vas perfecto!)' : ''}`);
  return cabecera(`Tu ${nombre}`, '‹ Atrás') + `<div class="hoja-cuerpo pila">
    <div class="fila entre">
      <button class="boton secundario" style="width:auto;padding:8px 14px" data-a="mes-paso" data-n="-1">‹ ${nombreMes(sumarMes(h.mes, -1))}</button>
      <b>${Nombre} ${h.mes.slice(0, 4)}</b>
      <button class="boton secundario" style="width:auto;padding:8px 14px;${h.mes >= hoyMes ? 'visibility:hidden' : ''}" data-a="mes-paso" data-n="1">${nombreMes(sumarMes(h.mes, 1))} ›</button>
    </div>
    <div class="portada" style="background:linear-gradient(135deg,#FF4F8B,#FF8A3D)">
      <div class="peq negrita" style="opacity:.92">🌸 Entrenamientos</div>
      <div style="font-size:34px;font-weight:800">${d.hechos} de ${d.esperados}</div>
      <div class="peq" style="opacity:.95">${d.minutos ? `Dedicaste ${horas} a cuidarte` : h.mes === hoyMes ? 'Tu mes apenas empieza: el primer entreno cuenta 💪' : 'Sin entrenamientos guardados este mes'}</div>
      ${h.mes === hoyMes ? `<div class="mini" style="opacity:.85;margin-top:4px">Día ${d.transcurridos} de ${d.diasMes} · meta de ${d.meta} días por semana</div>` : ''}
    </div>
    <div class="cuadricula">
      ${mini('Constancia', `${constancia} %`, `${d.hechos} de ${d.esperados} esperados`)}
      ${mini('Peso', signo(d.peso, 'kg'), d.peso == null ? 'pésate 2 veces en el mes' : '')}
      ${mini('Cintura', signo(d.cintura, 'cm'), d.cintura == null ? 'mídete 2 veces en el mes' : '')}
      ${mini('Cadera', signo(d.cadera, 'cm'), d.cadera == null ? 'mídete 2 veces en el mes' : '')}
      ${mini('Récords', `🏆 ${d.records}`, 'en tus rutinas')}
      ${mini('Tiempo', d.minutos >= 60 ? `${fmt(Math.round(d.minutos / 6) / 10)} h` : `${d.minutos} min`, 'entrenando')}
    </div>
    ${notas.length ? `<div class="tarjeta pila" style="gap:8px">${notas.map((n) => `<div class="peq">${n}</div>`).join('')}</div>` : ''}
    <div class="mini tenue">Los récords se cuentan desde la versión 1.7. El peso sale de tus registros diarios; cintura y cadera, de Medidas.</div>
  </div>`;
};

// ───────────────────────── Cámara con guía (1.8) ─────────────────────────
// La foto anterior se ve transparente encima para ponerte igual. Nada sale del teléfono.

let camStream = null, camGuiaUrl = null, camCuenta = null;

function apagarCamara() {
  clearInterval(camCuenta); camCuenta = null;
  if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; }
  if (camGuiaUrl) { URL.revokeObjectURL(camGuiaUrl); camGuiaUrl = null; }
}

VISTAS_EXTRA.camara = function (h) {
  const espejo = h.frontal ? 'transform:scaleX(-1);' : '';
  return `<div style="min-height:100%;display:flex;flex-direction:column;background:#1C1B22;color:#fff">
    <div class="hoja-cab" style="background:transparent;color:#fff">
      <button style="color:#fff" data-a="cerrar-camara">✕ Cerrar</button><h2 style="color:#fff">Foto de ${VISTAS_FOTO[h.vista].toLowerCase()}</h2>
      <button style="color:#fff" data-a="girar-camara" aria-label="Cambiar de cámara">🔄</button></div>
    <div class="visor">
      <video id="cam-video" playsinline autoplay muted style="${espejo}"></video>
      <img id="cam-guia" alt="" style="opacity:${h.opacidad / 100}" hidden>
      <div class="visor-guia"><i style="left:50%;top:0;bottom:0;width:0;border-left:2px dashed rgba(255,123,172,.8)"></i><i style="top:33%;left:0;right:0;height:0;border-top:2px dashed rgba(255,123,172,.8)"></i><i style="top:66%;left:0;right:0;height:0;border-top:2px dashed rgba(255,123,172,.8)"></i></div>
      <div id="cam-estado" class="visor-estado">Abriendo la cámara…</div>
      <div id="cam-cuenta" class="visor-cuenta" hidden></div>
    </div>
    <div class="pila" style="padding:12px 16px calc(14px + env(safe-area-inset-bottom));gap:10px">
      <div class="fila entre mini"><span id="cam-guia-t">Sin foto anterior de esta vista</span><span id="cam-op-t">${h.opacidad} %</span></div>
      <input type="range" id="cam-op" min="0" max="80" step="5" value="${h.opacidad}" aria-label="Transparencia de la foto anterior">
      <div class="segmentos oscuro">${[[0, 'Al instante'], [3, '3 s'], [10, '10 s']].map(([v, t]) => `<button class="${h.espera === v ? 'sel' : ''}" data-a="espera-camara" data-s="${v}">${t}</button>`).join('')}</div>
      <button class="boton" style="background:linear-gradient(135deg,#FF4F8B,#9B5CFF)" data-a="disparar" id="cam-boton">📷 Tomar foto</button>
      <div class="mini centro" style="opacity:.75">Colócate dentro de la foto anterior. Se guarda solo en tu teléfono.</div>
    </div></div>`;
};

async function conectarCamara() {
  const h = hojaActual(), video = $('#cam-video'), estado = $('#cam-estado');
  if (!h || h.tipo !== 'camara' || !video) return;
  try {
    const previa = (await todasLasFotos()).find((f) => f.vista === h.vista);
    if (previa) {
      if (camGuiaUrl) URL.revokeObjectURL(camGuiaUrl);
      camGuiaUrl = URL.createObjectURL(previa.blob);
      const g = $('#cam-guia'); if (g) { g.src = camGuiaUrl; g.hidden = false; }
      const t = $('#cam-guia-t'); if (t) t.textContent = 'Foto anterior: ' + new Date(previa.fecha).toLocaleDateString('es', { day: 'numeric', month: 'short' });
    }
  } catch (e) { /* sin fotos guardadas */ }
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('sin cámara');
    if (!camStream) camStream = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { facingMode: h.frontal ? 'user' : 'environment', width: { ideal: 1920 }, height: { ideal: 1920 } } });
    if (hojaActual() !== h) return apagarCamara();
    video.srcObject = camStream;
    await video.play().catch(() => {});
    estado.hidden = true;
  } catch (e) {
    estado.hidden = false;
    estado.innerHTML = `<div class="pila" style="gap:10px;max-width:260px">
      <div>No pude abrir la cámara.</div><div class="mini" style="opacity:.85">Revisa en Ajustes del iPhone que Safari tenga permiso de Cámara, o elige una foto de la galería.</div>
      <label class="boton blanco">🖼️ Elegir de la galería<input type="file" accept="image/*" id="foto-progreso" hidden></label></div>`;
  }
}

function disparar() {
  const h = hojaActual(), video = $('#cam-video');
  if (!h || !video || !camStream || camCuenta) return;
  let quedan = h.espera || 0;
  const cuenta = $('#cam-cuenta'), boton = $('#cam-boton');
  const tomar = async () => {
    clearInterval(camCuenta); camCuenta = null;
    if (cuenta) cuenta.hidden = true;
    const w = video.videoWidth, alto = video.videoHeight;
    if (!w || !alto) return aviso('La cámara aún no está lista');
    const escala = Math.min(1, 1400 / Math.max(w, alto)), c = document.createElement('canvas');
    c.width = Math.round(w * escala); c.height = Math.round(alto * escala);
    const ctx = c.getContext('2d');
    if (h.frontal) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }   // igual que la vista previa
    ctx.drawImage(video, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.78));
    if (!blob) return aviso('No se pudo tomar la foto');
    await guardarFoto({ id: uid(), fecha: iso(new Date()), vista: h.vista, blob });
    apagarCamara(); cerrar(); aviso('Foto guardada 📸');
  };
  if (!quedan) return tomar();
  if (boton) boton.textContent = 'Cancelar';
  boton.dataset.a = 'cancelar-disparo';
  cuenta.hidden = false; cuenta.textContent = quedan;
  camCuenta = setInterval(() => { quedan--; if (quedan <= 0) tomar(); else cuenta.textContent = quedan; }, 1000);
}
acciones['cancelar-disparo'] = () => {
  clearInterval(camCuenta); camCuenta = null;
  const cuenta = $('#cam-cuenta'), boton = $('#cam-boton');
  if (cuenta) cuenta.hidden = true;
  if (boton) { boton.textContent = '📷 Tomar foto'; boton.dataset.a = 'disparar'; }
};
{ const cerrarAntes = acciones.cerrar; acciones.cerrar = () => { if (hojaActual() && hojaActual().tipo === 'camara') apagarCamara(); cerrarAntes(); }; }
document.addEventListener('visibilitychange', () => {
  const h = hojaActual();
  if (!h || h.tipo !== 'camara') return;
  if (document.visibilityState === 'hidden') apagarCamara(); else conectarCamara();
});

// Comparador: arrastrar la línea
let arrastrando = null;
const moverCorte = (ev) => {
  const caja = arrastrando && arrastrando.getBoundingClientRect(), h = hojaActual();
  if (!caja || !h) return;
  const pos = clamp((ev.clientX - caja.left) / caja.width * 100, 0, 100);
  h.corte = pos;
  const a = $('#comp-antes'), l = $('#comp-linea');
  if (a) a.style.clipPath = `inset(0 ${100 - pos}% 0 0)`;
  if (l) l.style.left = pos + '%';
};
document.addEventListener('pointerdown', (ev) => { const c = ev.target.closest && ev.target.closest('#comparador'); if (c) { arrastrando = c; moverCorte(ev); ev.preventDefault(); } });
document.addEventListener('pointermove', (ev) => { if (arrastrando) moverCorte(ev); });
document.addEventListener('pointerup', () => { arrastrando = null; });
document.addEventListener('pointercancel', () => { arrastrando = null; });

// ───────────────────────── ¿Cómo me siento? (1.8) ─────────────────────────

const SENSACIONES = [
  { id: 'energia', nombre: '⚡ Energía', ops: ['Baja', 'Normal', 'Alta'] },
  { id: 'animo', nombre: '💭 Ánimo', ops: ['Bajo', 'Normal', 'Bien'] },
  { id: 'hinchazon', nombre: '🎈 Hinchazón', ops: ['No', 'Un poco', 'Mucha'] },
  { id: 'hambre', nombre: '🍽️ Hambre', ops: ['Poca', 'Normal', 'Mucha'] },
  { id: 'ropa', nombre: '👖 La ropa me queda', ops: ['Apretada', 'Igual', 'Más suelta'] },
  { id: 'digestion', nombre: '🌿 Digestión', ops: ['Mal', 'Normal', 'Bien'] }
];

window.tarjetaSensaciones = function (k) {
  const d = dia(k), s = (d && d.sensaciones) || {};
  const hechas = SENSACIONES.filter((x) => s[x.id]).length;
  return `<div class="tarjeta pila" style="gap:10px">
    <div class="fila entre"><h3 style="margin:0">💜 ¿Cómo te sientes hoy?</h3><span class="mini suave">${hechas ? `${hechas} de ${SENSACIONES.length}` : '1 toque cada una'}</span></div>
    ${SENSACIONES.map((x) => `<div class="pila" style="gap:5px"><span class="peq negrita">${x.nombre}</span>
      <div class="segmentos sentir">${x.ops.map((o, i) => `<button class="${s[x.id] === i + 1 ? 'sel' : ''}" data-a="sentir" data-k="${k}" data-c="${x.id}" data-v="${i + 1}">${o}</button>`).join('')}</div></div>`).join('')}
    <div class="fila entre"><span class="peq negrita">🌸 Período</span>
      <button class="chip ${s.periodo ? 'sel' : ''}" data-a="sentir" data-k="${k}" data-c="periodo">${s.periodo ? '✓ Sí, hoy' : 'Marcar'}</button></div>
    <div class="mini suave">El sueño ya lo registras arriba. Solo es para que veas tus patrones; la app no saca conclusiones médicas.</div>
  </div>`;
};

EXTRA_PROGRESO.push(function () {
  const hoy = claveFecha(), dias = [];
  for (let i = 13; i >= 0; i--) dias.push(sumarDias(hoy, -i));
  const sen = (k) => (dia(k) && dia(k).sensaciones) || {};
  const alguna = dias.some((k) => Object.values(sen(k)).some(Boolean));
  const tono = ['rgba(120,100,180,.10)', '#E3DDF5', '#A99BEF', '#6E55E0'];
  const celda = (color, titulo) => `<span title="${titulo}" style="flex:1;height:16px;border-radius:5px;background:${color}"></span>`;
  const fila = (nombre, celdas, nota) => `<div class="pila" style="gap:4px"><div class="fila entre"><span class="peq negrita">${nombre}</span><span class="mini suave">${nota}</span></div>
    <div style="display:flex;gap:3px">${celdas}</div></div>`;
  const filas = SENSACIONES.filter((x) => dias.some((k) => sen(k)[x.id])).map((x) =>
    fila(x.nombre, dias.map((k) => celda(tono[sen(k)[x.id] || 0], x.ops[(sen(k)[x.id] || 1) - 1])).join(''), `claro ${x.ops[0].toLowerCase()} · oscuro ${x.ops[2].toLowerCase()}`));
  const sueno = (k) => { const h = dia(k) ? dia(k).horasSueno : 0; return !h ? tono[0] : h < 6 ? tono[1] : h < 7.5 ? tono[2] : tono[3]; };
  return `<div class="tarjeta pila" style="gap:12px">
    <h3 style="margin:0">💜 Cómo me he sentido · 14 días</h3>
    ${alguna ? '' : '<div class="peq suave">Marca en Hoy cómo te sientes. Aquí verás tus patrones junto a tus entrenos, tu sueño y tu período.</div>'}
    ${filas.join('')}
    ${fila('😴 Sueño', dias.map((k) => celda(sueno(k), '')).join(''), 'claro &lt;6 h · oscuro 7½ h o más')}
    ${fila('🌸 Período', dias.map((k) => celda(sen(k).periodo ? '#FF7BAC' : tono[0], '')).join(''), '')}
    ${fila('🏋️ Entreno', dias.map((k) => celda(sesionesDe(k).length ? '#22C47A' : tono[0], '')).join(''), '')}
    <div class="fila entre mini suave"><span>${fechaDeClave(dias[0]).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</span><span>hoy</span></div>
  </div>`;
});

// ───────────────────────── Silueta de medidas (1.9) ─────────────────────────

const ZONAS_CUERPO = [
  { id: 'cuelloCm', y: 40, x1: 45, x2: 55 }, { id: 'bustoCm', y: 62, x1: 30, x2: 70 }, { id: 'brazoCm', y: 72, x1: 17, x2: 29, lado: true },
  { id: 'cinturaCm', y: 88, x1: 31, x2: 69 }, { id: 'abdomenBajoCm', y: 102, x1: 30, x2: 70 }, { id: 'caderaCm', y: 116, x1: 28, x2: 72 },
  { id: 'musloCm', y: 146, x1: 33, x2: 49, lado: true }, { id: 'pantorrillaCm', y: 178, x1: 36, x2: 48, lado: true }
];
function tarjetaSilueta(h) {
  const sel = ZONAS_CUERPO.some((z) => z.id === h.sel) ? h.sel : 'cinturaCm';
  const t = TIPOS_MEDIDA.find((x) => x.id === sel);
  const l = S.medidas.filter((m) => m[sel] != null).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const ult = l.length ? l[l.length - 1][sel] : null, cambio = l.length >= 2 ? ult - l[0][sel] : null;
  const desde = l.length >= 2 ? new Date(l[0].fecha).toLocaleDateString('es', { month: 'long' }) : '';
  const linea = (z) => { const on = z.id === sel, tiene = S.medidas.some((m) => m[z.id] != null);
    return `<g data-a="zona" data-t="${z.id}" style="cursor:pointer"><rect x="${z.x1 - 4}" y="${z.y - 8}" width="${z.x2 - z.x1 + 8}" height="16" fill="transparent"/>
      <line x1="${z.x1}" y1="${z.y}" x2="${z.x2}" y2="${z.y}" stroke="${on ? '#7B5CF0' : tiene ? '#F27BA8' : '#D9CFE8'}" stroke-width="${on ? 4.5 : 3}" stroke-linecap="round"/></g>`; };
  return `<div class="tarjeta fila" style="gap:12px;align-items:center">
    <svg viewBox="0 0 100 210" width="110" height="231" role="img" aria-label="Silueta: toca una zona para ver su medida">
      <g fill="#F3D5C0" stroke="#D9B49A" stroke-width="1">
        <circle cx="50" cy="20" r="14"/><rect x="44" y="33" width="12" height="9" rx="3"/>
        <path d="M28 46 Q50 39 72 46 L74 96 Q76 112 72 120 L66 202 L54 202 L52 132 L48 132 L46 202 L34 202 L28 120 Q24 112 26 96 Z"/>
        <path d="M28 48 L15 104 L21 106 L33 62 Z"/><path d="M72 48 L85 104 L79 106 L67 62 Z"/></g>
      ${ZONAS_CUERPO.map(linea).join('')}
    </svg>
    <div class="crece pila" style="gap:4px">
      <div class="mini suave">Toca una línea del cuerpo</div>
      <div class="negrita" style="font-size:18px">${t.nombre}</div>
      <div style="font-size:30px;font-weight:800" class="num">${ult != null ? fmt(ult) + ' <span class="peq suave">cm</span>' : '—'}</div>
      ${cambio != null ? `<div class="peq negrita" style="color:${cambio <= 0 ? 'var(--verde)' : 'var(--naranja)'}">${cambio > 0 ? '+' : cambio < 0 ? '−' : ''}${fmt(Math.abs(cambio))} cm desde ${desde}</div>` : `<div class="peq suave">${ult != null ? 'Con otra medida verás cuánto cambió.' : 'Aún sin medir: escríbela abajo.'}</div>`}
      ${l.length >= 2 ? grafica(l.map((m) => ({ y: m[sel] })), { color: '#7B5CF0', etiquetas: l.map((m) => new Date(m.fecha).toLocaleDateString('es', { day: 'numeric', month: 'short' })) }) : ''}
      <div class="mini suave">${l.length} registro${l.length === 1 ? '' : 's'}</div>
    </div></div>`;
}

// ───────────────────────── Logros (1.9) ─────────────────────────

let numFotos = Number(almacen.get('fitapp.nfotos') || 0);
function contarFotos() { todasLasFotos().then((l) => { if (l.length !== numFotos) { numFotos = l.length; almacen.set('fitapp.nfotos', String(numFotos)); } }).catch(() => {}); }
setTimeout(contarFotos, 1500);

function estadisticasLogros() {
  const m = metas(), dias = Object.keys(S.dias).sort();
  let rachaMax = 0, racha = 0, prev = null, agua = 0, comidas = 0, enMeta = 0, sentir = 0, dormir = 0;
  for (const k of dias) {
    const d = S.dias[k];
    if (d.entradas && d.entradas.length) { racha = prev && sumarDias(prev, 1) === k ? racha + 1 : 1; prev = k; rachaMax = Math.max(rachaMax, racha);
      comidas += d.entradas.length; const meta = d.metaDelDia > 0 ? d.metaDelDia : m.calorias, kc = totales(d).calorias; if (kc <= meta + 100 && kc >= meta * 0.7) enMeta++; }
    if (d.aguaMl >= m.aguaMl) agua++;
    if (d.sensaciones && Object.values(d.sensaciones).some(Boolean)) sentir++;
    if (d.horasSueno >= 7) dormir++;
  }
  const semanas = {};
  for (const s of S.sesiones) { const f = new Date(s.fecha), lunes = new Date(f); lunes.setDate(f.getDate() - ((f.getDay() + 6) % 7)); const k = claveFecha(lunes); (semanas[k] = semanas[k] || new Set()).add(claveFecha(f)); }
  const meta = typeof diasMeta === 'function' ? diasMeta() : 4;
  const pesos = S.medidas.filter((x) => x.pesoKg).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map((x) => x.pesoKg);
  const primero = pesos[0] || S.perfil.pesoActualKg;
  return {
    ses: S.sesiones.length, rec: S.sesiones.reduce((a, x) => a + (x.records || 0), 0), rachaMax, agua, comidas, enMeta, sentir, dormir,
    medidas: S.medidas.length, fotos: numFotos, kilo: Math.max(0, r1(primero - S.perfil.pesoActualKg)),
    semanaCompleta: Object.values(semanas).some((x) => x.size >= meta) ? 1 : 0, express: S.sesiones.some((x) => /express/.test(x.nombre)) ? 1 : 0,
    progSemana: (S.perfil.programa && typeof semanaPrograma === 'function' && semanaPrograma() >= 2) || S.perfil.programasHechos ? 1 : 0, progHecho: S.perfil.programasHechos || 0
  };
}
const LOGROS = [
  ['🎉', 'Primera rutina', 'ses', 1], ['💪', '5 entrenos', 'ses', 5], ['🏋️', '25 entrenos', 'ses', 25], ['🦾', '50 entrenos', 'ses', 50],
  ['🏆', 'Primer récord', 'rec', 1], ['🥇', '10 récords', 'rec', 10], ['🔥', 'Racha de 3 días', 'rachaMax', 3], ['🔥', 'Racha de 7 días', 'rachaMax', 7],
  ['🌟', 'Racha de 30 días', 'rachaMax', 30], ['💧', 'Meta de agua', 'agua', 1], ['🌊', 'Agua 7 días', 'agua', 7], ['🥗', '100 comidas', 'comidas', 100],
  ['🎯', '7 días en meta', 'enMeta', 7], ['📏', 'Primera medida', 'medidas', 1], ['📐', 'Medidas 4 veces', 'medidas', 4], ['📸', 'Primera foto', 'fotos', 1],
  ['🖼️', '3 fotos', 'fotos', 3], ['⚖️', 'Primer kilo menos', 'kilo', 1], ['🗓️', 'Semana completa', 'semanaCompleta', 1], ['⏱️', 'Modo express', 'express', 1],
  ['💜', 'Me escucho 7 días', 'sentir', 7], ['😴', 'Dormir bien 7 días', 'dormir', 7], ['🚀', 'Semana 2 de un programa', 'progSemana', 1], ['👑', 'Programa completado', 'progHecho', 1]
];
function calcularLogros() {
  const e = estadisticasLogros();
  return LOGROS.map(([icono, nombre, k, meta]) => ({ icono, nombre, valor: Math.min(e[k] || 0, meta), meta, hecho: (e[k] || 0) >= meta }));
}
VISTAS_EXTRA.logros = function () {
  const l = calcularLogros(), n = l.filter((x) => x.hecho).length;
  const fondos = ['#FFE3EE', '#E4F7EE', '#FFF4D6', '#E6EEFF', '#F1EDFA'];
  return cabecera('Logros', '‹ Atrás') + `<div class="hoja-cuerpo pila">
    <div class="portada" style="background:linear-gradient(135deg,#FFC233,#FF8A3D)">
      <div class="peq negrita" style="opacity:.92">🏅 Tus logros</div>
      <div style="font-size:34px;font-weight:800">${n} de ${l.length}</div>
      <div style="height:8px;border-radius:8px;background:rgba(255,255,255,.3);margin-top:6px"><div style="height:8px;border-radius:8px;background:#fff;width:${Math.max(3, n / l.length * 100)}%"></div></div></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">${l.map((x, i) => `<div class="tarjeta pila centro" style="gap:4px;padding:12px 6px;${x.hecho ? '' : 'opacity:.55'}">
      <div style="width:48px;height:48px;border-radius:50%;margin:0 auto;display:flex;align-items:center;justify-content:center;font-size:24px;background:${x.hecho ? fondos[i % 5] : 'var(--campo)'};${x.hecho ? '' : 'filter:grayscale(1)'}">${x.icono}</div>
      <div class="mini negrita">${x.nombre}</div><div class="mini suave">${x.hecho ? '✓ Logrado' : fmt(x.valor) + ' de ' + x.meta}</div></div>`).join('')}</div>
  </div>`;
};

// ───────────────────────── Tu evolución en video (1.9) ─────────────────────────

const TL = { fotos: [], i: 0, timer: null, pausado: false, vel: 900, grabando: false };
function pararTimelapse() { clearTimeout(TL.timer); TL.timer = null; TL.fotos.forEach((f) => f.img && f.img.close && f.img.close()); TL.fotos = []; }
VISTAS_EXTRA.timelapse = function (h) {
  const puede = typeof MediaRecorder !== 'undefined' && HTMLCanvasElement.prototype.captureStream;
  return `<div style="min-height:100%;display:flex;flex-direction:column;background:#1C1B22;color:#fff">
    <div class="hoja-cab" style="background:transparent;color:#fff"><button style="color:#fff" data-a="tl-cerrar">✕ Cerrar</button><h2 style="color:#fff">🎬 Mi evolución · ${VISTAS_FOTO[h.vista]}</h2><span style="min-width:64px"></span></div>
    <div style="padding:0 14px"><canvas id="tl-lienzo" width="900" height="1200" style="width:100%;aspect-ratio:3/4;border-radius:20px;background:#2A2733;display:block"></canvas></div>
    <div class="pila" style="padding:12px 16px calc(14px + env(safe-area-inset-bottom));gap:10px">
      <div class="segmentos oscuro">${[[1400, 'Lento'], [900, 'Normal'], [500, 'Rápido']].map(([v, t]) => `<button class="${h.vel === v ? 'sel' : ''}" data-a="tl-vel" data-v="${v}">${t}</button>`).join('')}</div>
      <div class="fila"><button class="boton" style="background:rgba(255,255,255,.18);box-shadow:none" data-a="tl-pausa" id="tl-pausa">⏸ Pausa</button>
      ${puede ? '<button class="boton" style="background:linear-gradient(135deg,#FF4F8B,#9B5CFF)" data-a="tl-guardar" id="tl-guardar">💾 Guardar video</button>' : ''}</div>
      <div class="mini centro" style="opacity:.75">Tus fotos siguen solo en tu teléfono.</div></div></div>`;
};
async function iniciarTimelapse() {
  const h = hojaActual(); if (!h || h.tipo !== 'timelapse') return;
  pararTimelapse(); TL.vel = h.vel; TL.pausado = false; TL.i = 0;
  const lista = (await todasLasFotos()).filter((f) => f.vista === h.vista).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  for (const f of lista) { try { TL.fotos.push({ f, img: await createImageBitmap(f.blob) }); } catch (e) {} }
  if (hojaActual() !== h) return pararTimelapse();
  const paso = () => { if (!TL.pausado) { dibujarCuadro(TL.i); TL.i = (TL.i + 1) % TL.fotos.length; } TL.timer = setTimeout(paso, TL.vel); };
  if (TL.fotos.length) paso();
}
function dibujarCuadro(i) {
  const c = $('#tl-lienzo'); if (!c || !TL.fotos[i]) return;
  const g = c.getContext('2d'), { f, img } = TL.fotos[i], W = c.width, H = c.height;
  const esc = Math.max(W / img.width, H / img.height), w = img.width * esc, h = img.height * esc;
  g.fillStyle = '#2A2733'; g.fillRect(0, 0, W, H); g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  const grad = g.createLinearGradient(0, H - 260, 0, H); grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,.65)');
  g.fillStyle = grad; g.fillRect(0, H - 260, W, 260);
  const primera = new Date(TL.fotos[0].f.fecha), dia = Math.round((new Date(f.fecha) - primera) / 864e5) + 1, peso = valorEn(f.fecha, 'pesoKg'), cint = valorEn(f.fecha, 'cinturaCm');
  g.fillStyle = '#fff'; g.font = 'bold 64px -apple-system, system-ui, sans-serif'; g.textBaseline = 'alphabetic';
  g.fillText(new Date(f.fecha).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }), 44, H - 110);
  g.font = '600 40px -apple-system, system-ui, sans-serif';
  g.fillText(['Día ' + dia, peso ? fmt(peso) + ' kg' : '', cint ? 'cintura ' + fmt(cint) + ' cm' : ''].filter(Boolean).join(' · '), 44, H - 50);
  g.font = 'bold 34px -apple-system, system-ui, sans-serif'; g.textAlign = 'right'; g.fillText((i + 1) + '/' + TL.fotos.length, W - 44, 70); g.textAlign = 'left';
}
async function grabarTimelapse() {
  const c = $('#tl-lienzo'), b = $('#tl-guardar');
  if (!c || TL.grabando || !TL.fotos.length) return;
  const tipo = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
  if (!tipo) return aviso('Este teléfono no permite guardar el video');
  TL.grabando = true; TL.pausado = true; if (b) b.textContent = '⏺ Grabando…';
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: tipo }), partes = [];
  rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
  const listo = new Promise((ok) => { rec.onstop = ok; });
  rec.start();
  for (let i = 0; i < TL.fotos.length; i++) { dibujarCuadro(i); await sleep(TL.vel); }
  await sleep(TL.vel); rec.stop(); await listo;
  TL.grabando = false; TL.pausado = false; if (b) b.textContent = '💾 Guardar video';
  const ext = tipo.includes('mp4') ? 'mp4' : 'webm', archivo = new File([new Blob(partes, { type: tipo.split(';')[0] })], `mi-evolucion.${ext}`, { type: tipo.split(';')[0] });
  try {
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) { await navigator.share({ files: [archivo], title: 'Mi evolución' }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(archivo); a.download = archivo.name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
{ const antes = acciones.cerrar; acciones.cerrar = () => { if (hojaActual() && hojaActual().tipo === 'timelapse') pararTimelapse(); antes(); }; }
