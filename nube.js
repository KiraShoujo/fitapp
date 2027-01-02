'use strict';
(()=>{
const key='fitapp.conexion2', read=()=>JSON.parse(almacen.get(key)||'null')
let cfg=read(),busy=false,timer,conflict=false,msg=cfg?'Conectando…':'Solo en este dispositivo'
const persist=()=>{if(!almacen.set(key,JSON.stringify(cfg)))throw Error('Sin espacio para guardar la conexión')}
const status=t=>{msg=t;const el=document.querySelector('#estadoFit');if(el)el.textContent=t}
const data=()=>Object.assign(Object.fromEntries(Object.keys(estadoVacio()).map(k=>[k,S[k]])),{_mod:S._mod||{}})
// ── Combinación automática (1.6.1) ──
// Cada parte del diario (cada día, el perfil, el plan…) lleva la hora de su último cambio en _mod.
// Si dos equipos cambian a la vez, se combinan parte por parte: gana el cambio más reciente,
// y en un mismo día se juntan las comidas de los dos equipos.
const hash=t=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h.toString(36)}
function partes(d){const p={};for(const k of Object.keys(estadoVacio()))if(k!=='dias'&&k!=='version')p[k]=JSON.stringify(d[k]??null);for(const [k,v] of Object.entries(d.dias||{}))p['dias/'+k]=JSON.stringify(v);return p}
const huellas=d=>Object.fromEntries(Object.entries(partes(d)).map(([k,v])=>[k,hash(v)]))
function marcar(){
 const ahora=Date.now(),h=huellas(S);S._mod=S._mod||{}
 for(const [k,v] of Object.entries(h))if(cfg.h&&cfg.h[k]!==v)S._mod[k]=ahora
 cfg.h=h
}
// Un mismo día cambiado en los dos equipos: se compara campo por campo con la última versión
// sincronizada (cfg.b, solo los últimos 7 días). Lo que cambió un solo equipo se conserva;
// si los dos cambiaron el mismo campo, gana el más reciente. Las comidas se juntan.
function combinarDia(dl,dr,base,localNuevo){
 const b=base||{pesoKg:null,aguaMl:0,pasos:0,caloriasActivas:0,caloriasEntrenamiento:0,horasSueno:0,notas:''},igual=(x,y)=>JSON.stringify(x)===JSON.stringify(y),out={}
 for(const k of new Set([...Object.keys(dl),...Object.keys(dr)])){
  if(['entradas','_agua','_borradas'].includes(k))continue
  out[k]=igual(dl[k],dr[k])?dl[k]:igual(dl[k],b[k])?dr[k]:igual(dr[k],b[k])?dl[k]:(localNuevo?dl[k]:dr[k])
 }
 // Un identificador por pulsación. Reintentar un envío no repite el vaso.
 const al=dl._agua,ar=dr._agua
 if(al||ar){
  const mov={...al?.mov,...ar?.mov}
  const inicio=al?.inicio??ar.inicio
  if(al&&ar&&al.inicio!==ar.inicio)throw Error('Bases de agua diferentes. Revisa los respaldos antes de sincronizar.')
  out._agua={inicio,mov}
  out.aguaMl=clamp(inicio+Object.values(mov).reduce((a,b)=>a+b,0),0,8000)
 }
 const eliminadas=new Set([...(dl._borradas||[]),...(dr._borradas||[])])
 if(eliminadas.size)out._borradas=[...eliminadas]
 const bi=new Map((b.entradas||[]).map(e=>[e.id,e])),li=new Map((dl.entradas||[]).map(e=>[e.id,e])),ri=new Map((dr.entradas||[]).map(e=>[e.id,e]))
 out.entradas=[]
 for(const id of new Set([...li.keys(),...ri.keys()])){
  if(eliminadas.has(id))continue
  const l=li.get(id),r=ri.get(id),e=bi.get(id)
  if(l&&r)out.entradas.push(igual(l,r)?l:igual(l,e)?r:igual(r,e)?l:(localNuevo?l:r))
  else if(l&&!(e&&igual(l,e)))out.entradas.push(l)   // nueva aquí, o editada aquí aunque allá se borró
  else if(r&&!(e&&igual(r,e)))out.entradas.push(r)
 }
 return out
}
function guardarBase(){const hoy=claveFecha(),b={};for(const [k,v] of Object.entries(S.dias||{}))if(k>=sumarDias(hoy,-7))b[k]=JSON.parse(JSON.stringify(v));cfg.b=b}
function combinar(loc,rem){
 const lm=loc._mod||{},rm=rem._mod||{},out=Object.assign(estadoVacio(),rem,{dias:{...(rem.dias||{})},_mod:{...rm}})
 for(const k of Object.keys(estadoVacio())){
  if(k==='dias'||k==='version'||!(k in loc))continue
  if(JSON.stringify(loc[k])!==JSON.stringify(rem[k])&&(lm[k]||0)>(rm[k]||0)){out[k]=loc[k];out._mod[k]=lm[k]}
 }
 for(const [f,dl] of Object.entries(loc.dias||{})){
  const u='dias/'+f,dr=rem.dias?.[f]
  if(!dr){out.dias[f]=dl;out._mod[u]=lm[u]||0;continue}
  if(JSON.stringify(dl)===JSON.stringify(dr))continue
  out.dias[f]=combinarDia(dl,dr,cfg.b?.[f],(lm[u]||0)>(rm[u]||0))
  out._mod[u]=Math.max(lm[u]||0,rm[u]||0)
 }
 return out
}
function summary(){
 const fecha=claveFecha(),d=dia(fecha),m=metas(),t=totales(d),ses=sesionesDe(fecha)
 const num=v=>Number.isFinite(Number(v))?Number(v):0
 const meta=d?.metaDelDia>0?d.metaDelDia:m.calorias
 return {fecha,kcal:r0(meta+quemadas(d)-t.calorias),agua:d?.aguaMl||0,rutina:tituloDia(diaPlan(hoyNumero())),
 macros:[[num(t.proteina),num(m.proteinaG)],[num(t.carbohidratos),num(m.carbohidratosG)],[num(t.grasa),num(m.grasaG)]],
 ejercicio:ses.length>0||num(d?.caloriasEntrenamiento)>0,min:ses.reduce((a,s)=>a+num(s.minutos),0),gasto:num(d?.caloriasEntrenamiento),consumo:r0(t.calorias),x:extraWidget(fecha,d,m,meta)}
}
// 1.8.1 · Datos extra para el widget de Scriptable (sueño, peso, racha, semana, comidas, récords, nivel).
function extraWidget(fecha,d,m,meta){
 try{
  const num=v=>Number.isFinite(Number(v))?Number(v):0
  let racha=0
  for(let i=0;i<366;i++){const x=dia(sumarDias(fecha,-i));if(x&&x.entradas.length)racha++;else if(i>0)break}
  const mes=fecha.slice(0,7),delMes=S.sesiones.filter(s=>claveFecha(new Date(s.fecha)).slice(0,7)===mes)
  const comidas={};for(const t of TIPOS)comidas[t.id]=!!(d&&d.entradas.some(e=>e.tipo===t.id))
  const semana=typeof diasMeta==='function'?{hechos:hechosSemana(),meta:diasMeta(),minimo:diasMinimo(),dias:DIAS_ORDEN.map(n=>estadoDia(n))}:null
  const hoyPlan=typeof diaPlan==='function'?diaPlan(hoyNumero()):null
  return {nombre:String(S.perfil.nombre||'').slice(0,20),meta:r0(meta),aguaMeta:num(m.aguaMl),sueno:num(d?.horasSueno),
   peso:num(d?.pesoKg||S.perfil.pesoActualKg),energia:num(d?.sensaciones?.energia),racha,comidas,semana,
   descanso:typeof esDescanso==='function'?(esDescanso(hoyPlan)||esOpcional(hoyPlan)):false,
   records:delMes.reduce((a,s)=>a+num(s.records),0),
   // Por cada día del mes: 1 = entrenó, 2 = cumplió su meta de calorías, 4 = cumplió el agua
   mes:Array.from({length:Number(fecha.slice(8))},(_,i)=>{const k=mes+'-'+String(i+1).padStart(2,'0'),x=dia(k);if(!x)return 0
    const kc=totales(x).calorias,mt=x.metaDelDia>0?x.metaDelDia:metas().calorias
    return (S.sesiones.some(s=>claveFecha(new Date(s.fecha))===k)?1:0)|(x.entradas.length&&kc<=mt+100&&kc>=mt*0.7?2:0)|(x.aguaMl>=metas().aguaMl?4:0)}),entrenosMes:new Set(delMes.map(s=>claveFecha(new Date(s.fecha)))).size,total:S.sesiones.length}
 }catch(e){return null}
}
async function api(path,body){
 if(!cfg)throw Error('Conecta la nube en Perfil.')
 const r=await fetch(cfg.url+path,{method:body?(path==='/foto'?'POST':'PUT'):'GET',headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(path==='/foto'?60000:15000)})
 if(r.status===409)setTimeout(()=>sync(),1200)
 if(!r.ok)throw Error(({401:'Revisa la clave de acceso.',409:'Otro equipo guardó cambios. Vuelve a sincronizar.',413:'Diario demasiado grande. Guarda un respaldo.',429:'Límite diario de análisis alcanzado.',502:'La IA no devolvió una respuesta válida. Prueba otra foto o registra a mano.',503:'Falta activar la IA en el servidor.'})[r.status]||'Comprueba la configuración del servidor.')
 return r.json()
}
window.fotoFit=async(texto,imagen)=>api('/foto',{texto,imagen})
window.iaFit=()=>!!cfg?.ia && navigator.onLine
window.tarjetaNube=()=>`<div class="tarjeta pila"><h3>☁️ FitApp personal</h3>
<div class="peq negrita" id="estadoFit">${esc(msg)}</div>
<div class="peq suave">Se sincroniza el diario completo mientras la app está abierta. Las fotos de progreso se quedan aquí. La conexión se guarda en este navegador.</div>
${cfg?`<button class="boton" data-fit="sync">${conflict?'Resolver diferencias':'Sincronizar ahora'}</button>
<button class="boton secundario" data-fit="exit">Desconectar y conservar copia local</button>`:
'<button class="boton" data-fit="login">Conectar otro dispositivo o activar nube</button>'}</div>`
async function sync(manual=false){
 if(!cfg||busy||(!manual&&(conflict||hojaActual()||document.hidden)))return
 busy=true
 try{
  const remote=await api('/diario')
  cfg.ia=remote.ia;persist()
  const local=JSON.stringify(data())
  const same=JSON.stringify(remote.datos)===local
  let push=false,pull=false,mezcla=null
  if(!remote.datos){
   if(S.perfil && cfg.rev!==0){
    if(!manual||!await preguntar('La nube está vacía. ¿Subir tu diario completo sin las fotos de progreso?','Subir')){status('Pendiente de autorización. Toca Sincronizar ahora.');return}
   }
   push=!!S.perfil
  }else if(!same){
   if(!S.perfil || (!cfg.dirty && cfg.rev!=null && remote.rev>cfg.rev))pull=true
   else if(cfg.rev===remote.rev && cfg.dirty)push=true
   else if(cfg.rev!=null && remote.datos.perfil){mezcla=combinar(JSON.parse(local),remote.datos);pull=true;push=true}
   else{
    conflict=true;status('Hay dos versiones. Respalda ambas antes de elegir.')
    if(!manual){aviso("Hay dos versiones. Revisa Perfil.");return}
    if(await preguntar('¿Reemplazar este diario por la copia de la nube? Guarda un respaldo primero.','Usar nube','Otra opción'))pull=true
    else if(await preguntar('¿Reemplazar la copia de la nube con los datos de aquí? Esto afecta a tus otros dispositivos.','Usar este dispositivo'))push=true
    else return
   }
  }
  if(local!==JSON.stringify(data())){status('Cambios pendientes');return}
  if(pull){
   if(hojaActual()||document.querySelector('.dialogo-fondo')){status('Cierra la ventana para actualizar');return}
   const next=Object.assign(estadoVacio(),mezcla||remote.datos)
   if(!next.perfil||!next.dias||!almacen.set(CLAVE,JSON.stringify(next)))throw Error('No se pudo guardar la copia local.')
   S=next;cacheTodos=null;cfg.h=huellas(S);pintar()
  }
  if(S.perfil && !pull && same && (manual || cfg.day!==claveFecha() || cfg.summaryVersion!==3))push=true
  if(push){
   const enviar=JSON.stringify(data())
   const result=await api('/diario',{rev:remote.rev,datos:JSON.parse(enviar),resumen:summary()})
   cfg.summaryVersion=3;cfg.rev=result.rev;cfg.dirty=enviar!==JSON.stringify(data())
  }else{cfg.rev=remote.rev;cfg.dirty=false}
  if(mezcla)aviso('Cambios de tus dos equipos combinados')
  if(!cfg.h)cfg.h=huellas(S)
  if(!cfg.dirty)guardarBase()
  conflict=false;cfg.day=claveFecha();persist()
  await traerSalud().catch(()=>{})
  status((cfg.dirty?'Pendiente':'Sincronizado')+' · '+new Date().toLocaleTimeString('es')+(cfg.ia?' · IA activa':' · IA sin configurar'))
 }catch(e){status('Sin sincronizar · '+(e instanceof TypeError?'Revisa la conexión y la URL.':e.message))}
 finally{busy=false}
}
// 1.9 · Datos de Salud del iPhone que manda tu Atajo (pasos, sueño, calorías activas, minutos, peso).
let ultimaSalud=0,saludHoy=null
async function traerSalud(){
 if(!cfg||Date.now()-ultimaSalud<120000)return
 ultimaSalud=Date.now()
 const hoy=claveFecha(),r=await api('/salud?desde='+sumarDias(hoy,-14))
 let cambio=false
 for(const s of r.dias||[]){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s.fecha)||s.fecha>hoy)continue
  const d=dia(s.fecha,true),antes=JSON.stringify(d)
  d.salud={pasos:s.pasos??null,activa:s.activa??null,ejercicio:s.ejercicio??null,sueno:s.sueno??null,peso:s.peso??null,hora:s.hora||0}
  if(s.pasos!=null)d.pasos=s.pasos
  if(s.sueno!=null&&(!d.horasSueno||d._suenoSalud)){d.horasSueno=Math.round(s.sueno*10)/10;d._suenoSalud=true}
  if(s.peso!=null&&!d.pesoKg){d.pesoKg=s.peso;if(s.fecha===hoy){S.perfil.pesoActualKg=s.peso;if(typeof aplicarMetas==='function')aplicarMetas()}}
  if(JSON.stringify(d)!==antes)cambio=true
  if(s.fecha===hoy)saludHoy=s
 }
 if(cambio){guardar();pintar()}
}
window.tarjetaSalud=()=>{
 if(!cfg)return ''
 const d=dia(claveFecha()),s=d&&d.salud
 return `<div class="tarjeta pila" style="gap:8px"><div class="fila entre"><h3 style="margin:0">❤️ Salud del iPhone</h3>
 <span class="mini negrita" style="color:${s?'#1E7B4F':'var(--suave)'}">${s&&s.hora?'✓ '+new Date(s.hora).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'}):'Sin datos hoy'}</span></div>
 ${s?`<div class="cuadricula">${[['👟 Pasos',s.pasos!=null?fmt(s.pasos):'—'],['😴 Sueño',s.sueno!=null?fmt(s.sueno)+' h':'—'],['🔥 Activa',s.activa!=null?r0(s.activa)+' kcal':'—'],['⚖️ Peso',s.peso!=null?fmt(s.peso)+' kg':'—']].map(([a,b])=>`<div class="mini-tarjeta"><span class="mini suave">${a}</span><span class="negrita">${b}</span></div>`).join('')}</div>`:''}
 <div class="peq suave">Un Atajo de Apple lee tus datos de Salud y los manda a tu nube; FitApp los pone solos en Hoy. Las calorías activas se muestran, pero no cambian tu meta (así no se cuentan dos veces).</div>
 <details><summary class="peq negrita" style="color:var(--violeta)">Datos para armar el Atajo</summary>
 <div class="mini suave" style="margin-top:6px;line-height:1.5">Dirección: <b>${esc(cfg.url)}/salud</b><br>Método: <b>POST</b> · Cuerpo: <b>JSON</b><br>Encabezado: <b>Authorization</b> = <b>Bearer</b> + tu FIT_KEY<br>Campos: <b>pasos</b>, <b>sueno</b> (horas), <b>activa</b> (kcal), <b>ejercicio</b> (min), <b>peso</b> (kg). Todos opcionales.</div></details>
 </div>`
}
window.alGuardarNube=()=>{
 if(!cfg)return
 marcar();almacen.set(CLAVE,JSON.stringify(S))
 cfg.dirty=true;persist();status('Cambios pendientes');clearTimeout(timer);timer=setTimeout(()=>sync(),850)
}
window.iniciarNube=()=>{sync();setInterval(()=>sync(),30000);window.addEventListener('online',()=>sync());document.addEventListener('visibilitychange',()=>sync())}
document.addEventListener('click',async e=>{
 const action=e.target.closest('[data-fit]')?.dataset.fit
 if(!action)return
 if(busy)return aviso('Espera a que termine la sincronización.')
 if(action==='exit'){localStorage.removeItem(key);cfg=null;conflict=false;msg='Solo en este dispositivo';pintar();return}
 if(action==='login'){
  const url=prompt('URL HTTPS de tu Worker personal')?.trim().replace(/\/$/,'')
  if(!url)return
  if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/i.test(url))return aviso('Revisa la URL de workers.dev')
  const dialog=document.createElement('dialog')
  dialog.innerHTML='<form method="dialog" class="pila"><label>Clave personal FIT_KEY<input type="password" autocomplete="off"></label><button class="boton" value="ok">Conectar</button><button class="boton secundario" value="no">Cancelar</button></form>'
  document.body.append(dialog);dialog.showModal()
  await new Promise(resolve=>dialog.onclose=resolve)
  const token=dialog.querySelector('input').value.trim();dialog.remove()
  if(dialog.returnValue!=='ok'||busy||cfg)return
  if(token.length<32)return aviso('Clave demasiado corta')
  cfg={url,token,rev:null,dirty:!!S.perfil};persist();pintar()
 }
 await sync(true)
 if(!hojaActual())pintar()
})
})()
