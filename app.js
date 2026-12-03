import{initializeApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,signOut}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import{getFirestore,collection,addDoc,deleteDoc,doc,updateDoc,onSnapshot,query,orderBy}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import{firebaseConfig}from"./firebase-config.js";

const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const $=s=>document.querySelector(s);
const S={movimientos:[],presupuestos:[],deudas:[],metas:[]};
let user=null,unsubs=[];
const L=n=>"L "+(+n||0).toLocaleString("es-HN",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=t=>String(t??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const CAT_G=["Hogar","Alimentos","Transporte","Diezmos y ofrendas","Compras","Suscripciones","Salud","Educación","Otros"];
const CAT_I=["Salario","Negocio","Regalo","Otros"];
const COLORS=["#527C68","#C8A66A","#B9694D","#735B42","#172B25","#8fae9a","#d9b98a","#a38a6c","#6b8f7d"];
const mesActual=f=>f.slice(0,7)===new Date().toISOString().slice(0,7);
const hoy=()=>new Date().toISOString().slice(0,10);

/* ---------- Autenticación ---------- */
const msg=t=>$("#authMsg").textContent=t;
const errs={"auth/invalid-credential":"Correo o contraseña incorrectos.","auth/email-already-in-use":"Ese correo ya tiene cuenta.","auth/weak-password":"Usa al menos 6 caracteres.","auth/invalid-email":"Correo no válido.","auth/missing-password":"Escribe tu contraseña."};
const fail=e=>msg(errs[e.code]||"Error: "+e.code);
$("#authForm").onsubmit=e=>{e.preventDefault();signInWithEmailAndPassword(auth,$("#email").value,$("#pass").value).catch(fail)};
$("#btnReg").onclick=()=>{if(!$("#email").value||!$("#pass").value)return msg("Completa correo y contraseña.");createUserWithEmailAndPassword(auth,$("#email").value,$("#pass").value).catch(fail)};
$("#btnReset").onclick=e=>{e.preventDefault();if(!$("#email").value)return msg("Escribe tu correo primero.");sendPasswordResetEmail(auth,$("#email").value).then(()=>msg("Te enviamos un correo para restablecerla.")).catch(fail)};
$("#btnOut").onclick=()=>signOut(auth);

onAuthStateChanged(auth,u=>{
  unsubs.forEach(f=>f());unsubs=[];user=u;
  $("#auth").hidden=!!u;$("#app").hidden=!u;
  if(!u)return;
  $("#saludo").textContent="¡Hola, "+u.email.split("@")[0]+"!";
  $("#fecha").textContent=new Date().toLocaleDateString("es-HN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  Object.keys(S).forEach(k=>{
    const q=query(collection(db,"users",u.uid,k),orderBy("creado","desc"));
    unsubs.push(onSnapshot(q,s=>{S[k]=s.docs.map(d=>({id:d.id,...d.data()}));render()},e=>console.error(k,e)));
  });
});

/* ---------- Utilidades de datos ---------- */
const add=(k,d)=>addDoc(collection(db,"users",user.uid,k),{...d,creado:Date.now()});
const upd=(k,id,d)=>updateDoc(doc(db,"users",user.uid,k,id),d);
const del=(k,id)=>confirm("¿Eliminar este registro?")&&deleteDoc(doc(db,"users",user.uid,k,id));

function form(titulo,campos,ok){
  const f=$("#dlgForm");
  f.innerHTML=`<h3>${titulo}</h3>`+campos.map(c=>`<label>${c.l}`+(c.opts?`<select name="${c.n}">${c.opts.map(o=>`<option>${esc(o)}</option>`).join("")}</select>`:`<input name="${c.n}" type="${c.t||"text"}" ${c.t=="number"?'step="0.01" min="0"':""} value="${esc(c.v??"")}" ${c.req===false?"":"required"}>`)+`</label>`).join("")+
  `<div class="acts"><button class="btn alt" value="x" formnovalidate>Cancelar</button><button class="btn" value="ok">Guardar</button></div>`;
  $("#dlg").showModal();
  f.onsubmit=e=>{if(e.submitter?.value!=="ok")return;const d=Object.fromEntries(new FormData(f));campos.forEach(c=>{if(c.t=="number")d[c.n]=+d[c.n]||0});ok(d)};
}

/* ---------- Ilustración: espiga de trigo (10 pares de granos = 100 %) ---------- */
function espiga(p){
  p=Math.max(0,Math.min(100,p));
  let g="";
  for(let i=0;i<10;i++){
    const f=Math.max(0,Math.min(1,p/10-i)),y=112-i*10,c=f>0?"#C8A66A":"#DCE9DF",o=f>0?.45+.55*f:1;
    g+=`<ellipse cx="22" cy="${y}" rx="9" ry="4" transform="rotate(-35 22 ${y})" fill="${c}" opacity="${o}"/><ellipse cx="38" cy="${y}" rx="9" ry="4" transform="rotate(35 38 ${y})" fill="${c}" opacity="${o}"/>`;
  }
  g+=`<ellipse cx="30" cy="8" rx="4" ry="8" fill="${p>=100?"#C8A66A":"#DCE9DF"}"/>`;
  return`<svg viewBox="0 0 60 130" role="img" aria-label="${Math.round(p)} por ciento"><path d="M30 128V14" stroke="#527C68" stroke-width="3" stroke-linecap="round"/>${g}</svg>`;
}
const barra=(p,cls="")=>`<div class="bar" role="progressbar" aria-valuenow="${Math.round(p)}"><i class="${cls}" style="width:${Math.min(100,p)}%"></i></div>`;

/* ---------- Vistas ---------- */
const V={
inicio(){
  const mm=S.movimientos.filter(m=>mesActual(m.fecha));
  const ing=mm.filter(m=>m.tipo=="Ingreso").reduce((a,m)=>a+m.monto,0);
  const gas=mm.filter(m=>m.tipo=="Gasto").reduce((a,m)=>a+m.monto,0);
  const saldo=S.movimientos.reduce((a,m)=>a+(m.tipo=="Ingreso"?m.monto:-m.monto),0);
  const deuda=S.deudas.reduce((a,d)=>a+Math.max(0,d.total-d.abonado),0);
  const porCat={};mm.filter(m=>m.tipo=="Gasto").forEach(m=>porCat[m.categoria]=(porCat[m.categoria]||0)+m.monto);
  const cats=Object.entries(porCat);let acc=0;
  const grad=cats.map(([,v],i)=>{const a=acc/gas*100;acc+=v;return`${COLORS[i%9]} ${a}% ${acc/gas*100}%`}).join(",");
  const prox=S.deudas.filter(d=>d.total>d.abonado&&d.fecha).sort((a,b)=>a.fecha.localeCompare(b.fecha)).slice(0,3);
  const meta=S.metas[0];
  return`<div class="grid">
  <div class="card"><h3>Fondo del hogar</h3><div class="big-num ${saldo<0?"neg":"pos"}">${L(saldo)}</div><span class="muted">Saldo disponible</span></div>
  <div class="card"><h3>Ingresos del mes</h3><div class="big-num pos">${L(ing)}</div></div>
  <div class="card"><h3>Gastos del mes</h3><div class="big-num neg">${L(gas)}</div></div>
  <div class="card"><h3>Deudas pendientes</h3><div class="big-num">${L(deuda)}</div></div></div>
  <div class="grid">
  <div class="card"><h3>Distribución de gastos</h3>${gas?`<div class="donut" style="background:conic-gradient(${grad})"></div><div class="legend">${cats.map(([c,v],i)=>`<span><b style="background:${COLORS[i%9]}"></b>${esc(c)} ${Math.round(v/gas*100)}%</span>`).join("")}</div>`:`<p class="muted">Aún no hay gastos este mes.</p>`}</div>
  <div class="card"><h3>Actividad reciente</h3>${S.movimientos.slice(0,6).map(m=>`<div class="row"><span>${esc(m.descripcion||m.categoria)}<br><small class="muted">${m.fecha} · ${esc(m.categoria)}</small></span><b class="${m.tipo=="Ingreso"?"pos":"neg"}">${m.tipo=="Ingreso"?"+":"−"}${L(m.monto)}</b></div>`).join("")||'<p class="muted">Registra tu primer movimiento.</p>'}</div>
  <div class="card"><h3>Próximos compromisos</h3>${prox.map(d=>`<div class="row"><span>${esc(d.acreedor)}<br><small class="muted">${d.fecha}</small></span><b>${L(d.total-d.abonado)}</b></div>`).join("")||'<p class="muted">Sin compromisos con fecha.</p>'}</div>
  <div class="card"><h3>Cosecha y metas</h3>${meta?`<div class="meta">${espiga(meta.ahorrado/meta.objetivo*100)}<div><b>${esc(meta.nombre)}</b><div class="big-num">${Math.round(meta.ahorrado/meta.objetivo*100)}%</div><span class="muted">${L(meta.ahorrado)} de ${L(meta.objetivo)}</span></div></div>`:'<p class="muted">Crea tu primera meta de ahorro.</p>'}</div>
  <div class="card verse-card"><h3 style="color:#fff">Sabiduría</h3><p class="verse">“Los planes bien pensados llevan a la abundancia.”<small>Proverbios 21:5</small></p></div></div>`;
},
movimientos(){
  return`<div class="toolbar"><h2>Movimientos</h2><span><button class="btn" data-a="ing">+ Ingreso</button> <button class="btn alt" data-a="gas">− Gasto</button></span></div>
  <div class="card">${S.movimientos.map(m=>`<div class="row"><span><b>${esc(m.descripcion||"(sin descripción)")}</b><br><small class="muted">${m.fecha} · <span class="tag">${esc(m.categoria)}</span></small></span><span><b class="${m.tipo=="Ingreso"?"pos":"neg"}">${m.tipo=="Ingreso"?"+":"−"}${L(m.monto)}</b> <button class="btn danger small" data-del="movimientos" data-id="${m.id}">✕</button></span></div>`).join("")||'<p class="muted">Sin movimientos todavía.</p>'}</div>`;
},
presupuestos(){
  return`<div class="toolbar"><h2>Presupuestos del mes</h2><button class="btn" data-a="pre">+ Añadir categoría</button></div>
  <div class="grid">${S.presupuestos.map(p=>{const g=S.movimientos.filter(m=>m.tipo=="Gasto"&&m.categoria==p.categoria&&mesActual(m.fecha)).reduce((a,m)=>a+m.monto,0),pc=p.monto?g/p.monto*100:0;
  return`<div class="card"><h3>${esc(p.categoria)}</h3>${barra(pc,pc>100?"over":pc>80?"mid":"")}<b>${L(g)}</b> <span class="muted">de ${L(p.monto)} (${Math.round(pc)}%)</span><p class="muted">${g>p.monto?"Te pasaste por "+L(g-p.monto):"Disponible: "+L(p.monto-g)}</p><button class="btn alt small" data-edit="presupuestos" data-id="${p.id}">Editar</button> <button class="btn danger small" data-del="presupuestos" data-id="${p.id}">Quitar</button></div>`}).join("")||'<p class="muted">Define cuánto quieres gastar en cada categoría.</p>'}</div>`;
},
deudas(){
  return`<div class="toolbar"><h2>Deudas y compromisos</h2><button class="btn" data-a="deu">+ Nueva deuda</button></div>
  <div class="grid">${S.deudas.map(d=>{const pc=d.total?d.abonado/d.total*100:0;
  return`<div class="card"><h3>${esc(d.acreedor)}</h3>${barra(pc)}<b>${L(d.abonado)}</b> <span class="muted">de ${L(d.total)} abonado</span><p class="muted">Pendiente: <b>${L(Math.max(0,d.total-d.abonado))}</b><br>Tasa: ${d.tasa||0}% · Pago: ${d.fecha||"sin fecha"}</p><button class="btn small" data-abono="deudas" data-id="${d.id}">Abonar</button> <button class="btn danger small" data-del="deudas" data-id="${d.id}">Quitar</button></div>`}).join("")||'<p class="muted">¡Sin deudas registradas!</p>'}</div>`;
},
metas(){
  return`<div class="toolbar"><h2>Ahorros y metas</h2><button class="btn" data-a="met">+ Nueva meta</button></div>
  <div class="grid">${S.metas.map(m=>{const pc=m.objetivo?m.ahorrado/m.objetivo*100:0;
  return`<div class="card"><div class="meta">${espiga(pc)}<div><h3>${esc(m.nombre)}</h3><div class="big-num">${Math.round(pc)}%</div><span class="muted">${L(m.ahorrado)} de ${L(m.objetivo)}</span></div></div><p><button class="btn small" data-abono="metas" data-id="${m.id}">Ahorrar</button> <button class="btn danger small" data-del="metas" data-id="${m.id}">Quitar</button></p></div>`}).join("")||'<p class="muted">Siembra tu primera meta.</p>'}</div>`;
}};

function render(){
  const v=(location.hash||"#inicio").slice(1);
  document.querySelectorAll("#nav a").forEach(a=>a.classList.toggle("on",a.hash=="#"+v));
  $("#view").innerHTML=(V[v]||V.inicio)();
}
addEventListener("hashchange",render);

/* ---------- Acciones ---------- */
const mov=tipo=>form(tipo=="Ingreso"?"Nuevo ingreso":"Nuevo gasto",[{n:"categoria",l:"Categoría",opts:tipo=="Ingreso"?CAT_I:[...new Set([...CAT_G,...S.presupuestos.map(p=>p.categoria)])]},{n:"descripcion",l:"Descripción",req:false},{n:"monto",l:"Cantidad (L)",t:"number"}],d=>add("movimientos",{...d,tipo,fecha:hoy()}));
const presForm=p=>form(p?"Editar presupuesto":"Nueva categoría",[{n:"categoria",l:"Categoría",v:p?.categoria},{n:"monto",l:"Monto mensual (L)",t:"number",v:p?.monto}],d=>p?upd("presupuestos",p.id,d):add("presupuestos",d));
const A={
  ing:()=>mov("Ingreso"),gas:()=>mov("Gasto"),pre:()=>presForm(),
  deu:()=>form("Nueva deuda",[{n:"acreedor",l:"¿A quién le debemos?"},{n:"total",l:"Monto total (L)",t:"number"},{n:"abonado",l:"Ya abonado (L)",t:"number",v:0},{n:"tasa",l:"Tasa de interés (%)",t:"number",v:0,req:false},{n:"fecha",l:"Fecha de pago",t:"date",req:false}],d=>add("deudas",d)),
  met:()=>form("Nueva meta",[{n:"nombre",l:"Nombre de la meta"},{n:"objetivo",l:"Objetivo (L)",t:"number"},{n:"ahorrado",l:"Ya ahorrado (L)",t:"number",v:0}],d=>add("metas",d))
};
$("#view").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  const{a,del:k,edit,abono,id}=b.dataset;
  if(a)A[a]();
  else if(k)del(k,id);
  else if(edit)presForm(S.presupuestos.find(p=>p.id==id));
  else if(abono){const it=S[abono].find(x=>x.id==id),campo=abono=="deudas"?"abonado":"ahorrado";
    form(abono=="deudas"?"Abonar a "+esc(it.acreedor):"Ahorrar para "+esc(it.nombre),[{n:"m",l:"Cantidad (L)",t:"number"}],d=>upd(abono,id,{[campo]:(it[campo]||0)+d.m}))}
};
