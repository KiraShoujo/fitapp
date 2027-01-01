'use strict';
async function preguntarIA(texto,archivo,lado=1024){
 if(!iaFit())throw Error('Conecta la nube y activa la IA en Perfil. Necesitas internet.')
 if(!await preguntar('Se enviarán la imagen comprimida y los detalles a tu servidor y a Cloudflare AI para estimar los nutrientes. Sin costo dentro de la cuota gratuita. Revisa las estimaciones antes de guardarlas.','Analizar'))throw Error('Análisis cancelado.')
 return fotoFit(texto,await blobABase64(await comprimir(archivo,lado)))
}
const num = (v) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };

// ───────────────────────── Tabla nutricional ─────────────────────────

window.leerTablaIA = async function (archivo) {
  const r = await preguntarIA(`Lee la tabla de información nutricional de la foto (puede estar en español o inglés).
Copia los valores tal como aparecen impresos, sin inventar. Si la tabla tiene columna por porción y por 100 g, usa la de la porción.
Responde solo con este JSON:
{"nombre": "nombre del producto si se ve en el empaque, o null",
 "porcion_g": número de gramos o ml de la porción o null,
 "por_100g": true si los valores son por 100 g / 100 ml y no hay porción,
 "calorias": número o null, "proteina": número o null, "carbohidratos": número o null, "grasa": número o null, "fibra": número o null}
Si no hay una tabla nutricional legible, responde {"calorias": null}.`, archivo, 1280);
  const d = {
    nombre: r && typeof r.nombre === 'string' ? r.nombre.slice(0, 80) : '',
    porcion: num(r && r.porcion_g), por100: !!(r && r.por_100g),
    calorias: num(r && r.calorias), proteina: num(r && r.proteina), carbohidratos: num(r && r.carbohidratos),
    grasa: num(r && r.grasa), fibra: num(r && r.fibra)
  };
  if (d.calorias == null && (d.proteina != null || d.carbohidratos != null || d.grasa != null)) {
    d.calorias = Math.round((d.proteina || 0) * 4 + (d.carbohidratos || 0) * 4 + (d.grasa || 0) * 9);
  }
  d.encontro = d.calorias != null;
  return d;
};

// ───────────────────────── Foto del plato ─────────────────────────

async function analizarPlato(archivo, detalle) {
  const r = await preguntarIA(`Eres una nutricionista experta. Mira la foto de una comida (contexto: Panamá y Latinoamérica).
${detalle ? 'Detalles que da la persona: «' + detalle.replace(/[«»]/g, '') + '».\n' : ''}Identifica cada alimento visible por separado (por ejemplo: arroz, pollo, ensalada, salsa, bebida).
Las calorías de cada alimento deben coincidir con 4 × proteína + 4 × carbohidratos + 9 × grasa. Si el usuario da detalles (leche, azúcar, aceite), úsalos en el cálculo. Estima el peso en gramos de cada uno según el tamaño del plato, los cubiertos y la profundidad del recipiente; si hay aceite o salsa visible, inclúyelo.
Calcula calorías, proteína, carbohidratos y grasa de cada alimento con valores típicos de tablas nutricionales para esa cantidad.
Responde solo con este JSON:
{"es_comida": true,
 "alimentos": [{"nombre": "Arroz blanco cocido", "gramos": 150, "calorias": 195, "proteina": 4, "carbohidratos": 43, "grasa": 0.4, "confianza": "alta"}],
 "nota": "una frase corta sobre lo que fue difícil estimar, o vacío"}
"confianza" es "alta", "media" o "baja". Si la foto no muestra comida, responde {"es_comida": false, "alimentos": [], "nota": "qué se ve"}.`, archivo);
  const lista = Array.isArray(r && r.alimentos) ? r.alimentos : [];
  return {
    esComida: !!(r && r.es_comida) && lista.length > 0,
    nota: r && typeof r.nota === 'string' ? r.nota.slice(0, 240) : '',
    items: lista.slice(0, 12).map((a) => {
      const g = Math.max(num(a.gramos) || 100, 1);
      // Si las calorías no cuadran con los macros (4·P + 4·C + 9·G), se marca para revisar.
      const kc = num(a.calorias) || 0, km = 4 * (num(a.proteina) || 0) + 4 * (num(a.carbohidratos) || 0) + 9 * (num(a.grasa) || 0);
      const noCuadra = kc > 25 && Math.abs(kc - km) > Math.max(25, kc * 0.35);
      if (noCuadra) a.confianza = 'baja';
      return {
        nombre: String(a.nombre || 'Alimento').slice(0, 80), gramosBase: g, gramos: Math.round(g),
        k: (num(a.calorias) || 0) / g, p: (num(a.proteina) || 0) / g, c: (num(a.carbohidratos) || 0) / g, gr: (num(a.grasa) || 0) / g,
        confianza: ['alta', 'media', 'baja'].includes(a.confianza) ? a.confianza : 'media', incluir: true
      };
    })
  };
}

const valoresItem = (it) => ({ calorias: it.k * it.gramos, proteina: it.p * it.gramos, carbohidratos: it.c * it.gramos, grasa: it.gr * it.gramos });

// Cambiar un alimento que la IA confundió: se busca en tu base y se recalcula con sus valores por gramo.
function resultadosIA(i, q) {
  const lista = q && q.trim() ? buscar(q).slice(0, 6) : [];
  if (!q || !q.trim()) return '<div class="mini suave">Escribe el alimento correcto. Los gramos se mantienen y las calorías se recalculan.</div>';
  if (!lista.length) return '<div class="mini suave">No lo encontré en tu base. Puedes corregir el nombre arriba y ajustar a mano, o crearlo en «Nuevo alimento».</div>';
  return lista.map((a) => `<button class="fila entre resultado-ia" data-a="ia-elegir" data-i="${i}" data-codigo="${esc(a.codigo)}">
    <span class="crece" style="text-align:left"><span class="negrita">${esc(a.nombre)}</span><div class="mini suave">${esc(a.descripcion_porcion)} · P ${fmt(a.proteina)} · C ${fmt(a.carbohidratos)} · G ${fmt(a.grasa)} por 100 g</div></span>
    <b class="num">${r0(a.calorias)}<span class="mini suave"> kcal/100 g</span></b></button>`).join('');
}

VISTAS_EXTRA.fotoIA = function (h) {
  const t = tipoInfo(h.tipoComida);
  const items = h.items || [];
  const total = items.filter((i) => i.incluir).reduce((s, i) => { const v = valoresItem(i); s.k += v.calorias; s.p += v.proteina; return s; }, { k: 0, p: 0 });
  const color = { alta: 'var(--verde)', media: 'var(--naranja)', baja: 'var(--coral)', tuya: 'var(--violeta)' };
  let resultado = '';
  if (h.estado === 'trabajando') resultado = '<div class="tarjeta centro peq negrita">⏳ Analizando tu plato con IA…</div>';
  if (h.error) resultado = `<div class="tarjeta peq negrita" style="color:var(--coral)">⚠️ ${esc(h.error)}</div>`;
  if (h.noComida) resultado = `<div class="tarjeta peq">🤔 No vi comida en la foto.${h.nota ? ' ' + esc(h.nota) : ''} Prueba con otra foto.</div>`;
  if (items.length) {
    resultado = `${h.nota ? `<div class="tarjeta peq suave">💡 ${esc(h.nota)}</div>` : ''}
    ${items.map((it, i) => {
      const v = valoresItem(it);
      return `<div class="tarjeta pila" style="gap:8px;opacity:${it.incluir ? 1 : 0.5}">
        <div class="fila entre"><input type="text" data-ia-nombre="${i}" value="${esc(it.nombre)}" style="padding:9px 12px;font-weight:700">
          <label class="fila mini" style="flex:none"><input type="checkbox" data-ia-incluir="${i}" ${it.incluir ? 'checked' : ''}> Incluir</label></div>
        ${it.buscando ? `<div class="pila" style="gap:6px"><div class="fila" style="gap:6px"><input type="search" data-ia-q="${i}" value="${esc(it.q || '')}" placeholder="¿Qué es en realidad? Ej.: huevo, arroz…" style="padding:9px 12px">
            <button class="chip" data-a="ia-cancelar-cambio" data-i="${i}">Cancelar</button></div>
          <div class="pila" style="gap:4px" id="ia-res-${i}">${resultadosIA(i, it.q)}</div></div>`
        : `<button class="chip" style="align-self:flex-start" data-a="ia-cambiar" data-i="${i}">🔄 No es esto, cambiar alimento</button>`}
        <div class="fila entre"><span class="numerico"><button class="circulo" data-a="ia-gramos" data-i="${i}" data-n="-10" aria-label="Restar 10 g">−</button>
          <span class="fila" style="gap:2px;flex:none"><input type="text" inputmode="decimal" data-ia-gramos="${i}" value="${it.gramos}" style="width:64px;padding:8px 4px;text-align:center;font-weight:700"><span class="mini suave">g</span></span>
          <button class="circulo" data-a="ia-gramos" data-i="${i}" data-n="10" aria-label="Sumar 10 g">+</button></span>
          <span style="text-align:right"><b class="num" id="ia-k-${i}">${r0(v.calorias)} kcal</b><div class="mini suave" id="ia-m-${i}">P ${fmt(v.proteina)} · C ${fmt(v.carbohidratos)} · G ${fmt(v.grasa)}</div></span></div>
        <input type="range" class="barra-cant" data-ia-barra="${i}" min="0" max="${Math.max(400, Math.ceil((it.gramosBase * 3) / 50) * 50, it.gramos)}" step="5" value="${it.gramos}" aria-label="Gramos de ${esc(it.nombre)}">
        <div class="mini" style="color:${color[it.confianza]}">${it.confianza === 'tuya' ? '✓ Elegido por ti: calorías de tu base de alimentos' : 'Confianza ' + it.confianza + (it.confianza !== 'alta' ? ': ajusta los gramos si ves que no cuadra' : '')}</div></div>`;
    }).join('')}
    <button class="boton" style="background:${t.g}" data-a="ia-agregar" id="ia-total">Añadir a ${t.nombre} · ${r0(total.k)} kcal · ${r0(total.p)} g proteína</button>
    <div class="mini tenue">Las porciones son una estimación por foto. Para más precisión pesa lo que puedas o usa las medidas con la mano.</div>`;
  }
  return cabecera('Foto del plato', '‹ Atrás') + `<div class="hoja-cuerpo pila">
    <div class="portada" style="background:linear-gradient(135deg,#FF8A3D,#FF4F8B)">
      <div style="font-size:42px">📸</div>
      <div style="font-size:20px;font-weight:800">Toma una foto de tu comida</div>
      <div class="peq" style="opacity:.94;margin-top:4px">La IA identifica cada alimento, calcula la porción en gramos y sus calorías y macros. Tú revisas y guardas.</div></div>
    <div class="campo"><label for="ia-detalle">Detalles (opcional)</label>
      <input type="text" id="ia-detalle" value="${esc(h.detalle || '')}" placeholder="Ej.: frito con aceite, pollo sin piel, plato hondo"></div>
    <label class="boton">📷 Tomar o elegir foto<input type="file" accept="image/*" id="ia-foto" hidden></label>
    <div class="mini suave centro">Toma la foto desde arriba, con todo el plato a la vista y buena luz. Si hay un cubierto al lado, mejor: sirve de escala.</div>
    ${resultado}</div>`;
};

async function procesarFotoIA(archivo) {
  const h = hojaActual();
  Object.assign(h, { estado: 'trabajando', error: '', noComida: false, items: [], nota: '' });
  pintarHoja();
  try {
    const r = await analizarPlato(archivo, h.detalle);
    if (hojaActual() !== h) return;
    h.estado = '';
    if (!r.esComida) { h.noComida = true; h.nota = r.nota; } else { h.items = r.items; h.nota = r.nota; }
  } catch (e) {
    h.estado = ''; h.error = e.message;
  }
  if (hojaActual() === h) pintarHoja();
}

Object.assign(acciones, {
  'abrir-foto-ia': () => {
    const h = hojaActual();
    abrir({ tipo: 'fotoIA', tipoComida: (h && h.tipoComida) || 'almuerzo', items: [] });
  },
  'ia-gramos': (b) => {
    const it = hojaActual().items[Number(b.dataset.i)];
    it.gramos = Math.max(it.gramos + Number(b.dataset.n), 0);
    pintarHoja();
  },
  'ia-cambiar': (b) => {
    const it = hojaActual().items[Number(b.dataset.i)];
    it.buscando = true; it.q = it.q || (it.nombre || '').split(/\s+/)[0] || '';
    pintarHoja();
    setTimeout(() => { const el = document.querySelector(`[data-ia-q="${b.dataset.i}"]`); if (el) { el.focus(); el.select(); } }, 50);
  },
  'ia-cancelar-cambio': (b) => { hojaActual().items[Number(b.dataset.i)].buscando = false; pintarHoja(); },
  'ia-elegir': (b) => {
    const it = hojaActual().items[Number(b.dataset.i)], a = alimento(b.dataset.codigo);
    if (!a) return;
    Object.assign(it, { nombre: a.nombre, codigo: a.codigo, k: a.calorias / 100, p: a.proteina / 100, c: a.carbohidratos / 100, gr: a.grasa / 100, confianza: 'tuya', buscando: false, incluir: true });
    pintarHoja(); aviso('Cambiado a ' + a.nombre);
  },
  'ia-agregar': () => {
    const h = hojaActual(), d = dia(ui.fecha, true);
    let n = 0;
    for (const it of h.items) {
      if (!it.incluir || !(it.gramos > 0)) continue;
      const v = valoresItem(it);
      d.entradas.push({ id: uid(), codigoAlimento: it.codigo || null, nombre: it.nombre.trim() || 'Alimento', gramos: it.gramos, tipo: h.tipoComida,
        fechaHora: horaPara(ui.fecha), calorias: r1(v.calorias), proteina: r1(v.proteina), carbohidratos: r1(v.carbohidratos), grasa: r1(v.grasa) });
      n++;
    }
    if (!n) return aviso('Marca al menos un alimento');
    guardar(); cerrarTodo(); aviso(`${n} ${n === 1 ? 'alimento añadido' : 'alimentos añadidos'} a ${tipoInfo(h.tipoComida).nombre}`);
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target, h = hojaActual();
  if (!h || h.tipo !== 'fotoIA') return;
  if (el.id === 'ia-foto' && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; procesarFotoIA(f); }
  if (el.dataset.iaIncluir != null) { h.items[Number(el.dataset.iaIncluir)].incluir = el.checked; pintarHoja(); }
});
document.addEventListener('input', (ev) => {
  const el = ev.target, h = hojaActual();
  if (!h || h.tipo !== 'fotoIA') return;
  if (el.id === 'ia-detalle') h.detalle = el.value;
  if (el.dataset.iaNombre != null) h.items[Number(el.dataset.iaNombre)].nombre = el.value;
  if (el.dataset.iaQ != null) { const i = Number(el.dataset.iaQ); h.items[i].q = el.value; const r = $('#ia-res-' + i); if (r) r.innerHTML = resultadosIA(i, el.value); return; }
  const gi = el.dataset.iaBarra ?? el.dataset.iaGramos;
  if (gi != null) {
    const i = Number(gi), it = h.items[i], n = Number(String(el.value).replace(',', '.'));
    if (!(n >= 0)) return;
    it.gramos = Math.round(n);
    const v = valoresItem(it);
    $('#ia-k-' + i).textContent = r0(v.calorias) + ' kcal';
    $('#ia-m-' + i).textContent = `P ${fmt(v.proteina)} · C ${fmt(v.carbohidratos)} · G ${fmt(v.grasa)}`;
    const otro = el.dataset.iaBarra != null ? document.querySelector(`[data-ia-gramos="${i}"]`) : document.querySelector(`[data-ia-barra="${i}"]`);
    if (otro) { if (otro.type === 'range' && it.gramos > Number(otro.max)) otro.max = it.gramos; otro.value = it.gramos; }
    const t = tipoInfo(h.tipoComida), tot = h.items.filter((x) => x.incluir).reduce((s, x) => { const w = valoresItem(x); s.k += w.calorias; s.p += w.proteina; return s; }, { k: 0, p: 0 });
    $('#ia-total').textContent = `Añadir a ${t.nombre} · ${r0(tot.k)} kcal · ${r0(tot.p)} g proteína`;
  }
});

// Botón en «Añadir alimento», el primero de la lista.
EXTRA_BUSCADOR.unshift({ a: 'abrir-foto-ia', t: '📸 Foto del plato', d: 'La IA calcula porción y calorías', g: 'linear-gradient(135deg,#FF8A3D,#FF4F8B)' });
