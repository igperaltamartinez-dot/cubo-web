// ── CALCULADORA DE FLIPPING ──
// Tres modos sobre los mismos datos: MAO (cuánto pagar), ARV (a cuánto vender) y resultado (qué deja).
// El % objetivo es el ROI anual real del inversor, según su aporte y su parte de la ganancia.

const FL_KEY = 'cubo_flipping_v1';
const FL_ESC_KEY = 'cubo_flipping_escenarios_v1';

const FL_DEFAULT = {
  modo: 'mao', dir: '', arv: 119000, compra: 67467,
  m2c: 45, m2s: 2, m2d: 5, obra: 23000, tenMes: 167, meses: 6, r: 20,
  gc: 7, gcU: '%', cv: 3, cvU: '%', aporta: 100, lleva: 50,
};

let fl = null;
let flIniciado = false;

function flLeerLS(key, def) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? def; } catch { return def; }
}
function flGuardarLS(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

const flUSD = n => isFinite(n) ? 'US$ ' + Math.round(n).toLocaleString('es-AR') : '—';
const flPct = n => isFinite(n) ? (n * 100).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%' : '—';
const flNum = (n, d = 1) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: d });

function iniciarFlipping() {
  if (!flIniciado) {
    fl = { ...FL_DEFAULT, ...flLeerLS(FL_KEY, {}) };
    document.querySelectorAll('#page-flipping [data-fl]').forEach(inp => {
      inp.addEventListener('input', () => flOnInput(inp));
    });
    flIniciado = true;
  }
  flPintarInputs();
  flCalcular();
  flRenderEscenarios();
}

function flPintarInputs() {
  document.querySelectorAll('#page-flipping [data-fl]').forEach(inp => {
    const k = inp.dataset.fl;
    if (k === 'obraM2') return;
    inp.value = fl[k] ?? '';
  });
  const comp = flComputables();
  document.querySelector('[data-fl="obraM2"]').value = comp > 0 ? Math.round(fl.obra / comp) : '';
  document.querySelectorAll('#page-flipping .fl-modo').forEach(b => b.classList.toggle('act', b.dataset.modo === fl.modo));
  document.querySelectorAll('#page-flipping .fl-unid').forEach(b => b.classList.toggle('act', fl[b.dataset.campo] === b.dataset.u));
  document.getElementById('fl-campo-arv').style.display = fl.modo === 'arv' ? 'none' : '';
  document.getElementById('fl-campo-compra').style.display = fl.modo === 'mao' ? 'none' : '';
  document.getElementById('fl-objetivo-wrap').style.display = fl.modo === 'resultado' ? 'none' : '';
  document.getElementById('fl-modo-desc').textContent = {
    mao: 'Sabés a cuánto se vende. Te da hasta cuánto podés ofertar para que el inversor gane lo que le prometés.',
    arv: 'Sabés a cuánto se compra. Te da a cuánto hay que vender para que el inversor gane lo que le prometés.',
    resultado: 'Tenés compra y venta. Te muestra cuánto deja el proyecto y cómo se reparte.',
  }[fl.modo];
}

function flComputables() {
  return (+fl.m2c || 0) + (+fl.m2s || 0) * 0.5 + (+fl.m2d || 0) * 0.25;
}

function flOnInput(inp) {
  const k = inp.dataset.fl;
  const v = inp.type === 'number' ? (inp.value === '' ? 0 : +inp.value) : inp.value;
  if (k === 'obraM2') {
    fl.obra = Math.round(v * flComputables());
    document.querySelector('[data-fl="obra"]').value = fl.obra;
  } else {
    fl[k] = v;
    if (['obra', 'm2c', 'm2s', 'm2d'].includes(k)) {
      const comp = flComputables();
      document.querySelector('[data-fl="obraM2"]').value = comp > 0 ? Math.round(fl.obra / comp) : '';
    }
  }
  flCalcular();
}

function flSetModo(modo) {
  fl.modo = modo;
  flPintarInputs();
  flCalcular();
}

function flSetUnidad(campo, u) {
  if (fl[campo] === u) return;
  // Al cambiar de % a US$ (o al revés) se convierte el valor para que el resultado no salte.
  const base = campo === 'gcU' ? fl.compra : fl.arv;
  const k = campo === 'gcU' ? 'gc' : 'cv';
  fl[k] = u === '$' ? Math.round(base * fl[k] / 100) : (base > 0 ? +(fl[k] / base * 100).toFixed(2) : 0);
  fl[campo] = u;
  flPintarInputs();
  flCalcular();
}

function flMotor(d) {
  const t = d.meses / 12;
  const a = d.aporta / 100, s = d.lleva / 100, r = d.r / 100;
  const gastoCompra = p => d.gcU === '%' ? p * d.gc / 100 : d.gc;
  const costoVenta = v => d.cvU === '%' ? v * d.cv / 100 : d.cv;
  const tenencia = d.tenMes * d.meses;

  // Retorno del período sobre la inversión total que hace que el inversor cobre r anual:
  // s·U / (a·I) = r·t  →  U/I = r·t·a/s
  let k, aviso = '';
  if (a > 0 && s > 0) k = r * t * a / s;
  else if (a <= 0) { k = r * t; aviso = 'El inversor no pone capital: el objetivo se aplica al rendimiento del proyecto.'; }
  else { k = NaN; aviso = 'El inversor no se lleva nada de la ganancia: no hay oferta que le dé un retorno.'; }

  let arv = d.arv, compra = d.compra;
  if (d.modo === 'mao') {
    const arvNeto = arv - costoVenta(arv);
    const inv = arvNeto / (1 + k);
    const resto = inv - d.obra - tenencia;
    compra = d.gcU === '%' ? resto / (1 + d.gc / 100) : resto - d.gc;
  } else if (d.modo === 'arv') {
    const inv = compra + gastoCompra(compra) + d.obra + tenencia;
    const arvNeto = inv * (1 + k);
    arv = d.cvU === '%' ? arvNeto / (1 - d.cv / 100) : arvNeto + d.cv;
  }

  const gc = gastoCompra(compra), cv = costoVenta(arv);
  const inv = compra + gc + d.obra + tenencia;
  const arvNeto = arv - cv;
  const util = arvNeto - inv;
  const ret = util / inv;
  const gInv = util * s, capInv = inv * a;
  const gMgr = util * (1 - s), capMgr = inv * (1 - a);
  return {
    arv, compra, gc, cv, tenencia, inv, arvNeto, util, ret, retAnual: ret / t,
    margen: util / arv, gInv, capInv, roiInv: gInv / capInv, roiInvAnual: gInv / capInv / t,
    gMgr, capMgr, roiMgr: gMgr / capMgr, roiMgrAnual: gMgr / capMgr / t, aviso,
  };
}

function flCalcular() {
  const x = flMotor(fl);
  if (fl.modo === 'mao' && isFinite(x.compra)) fl.compra = Math.round(x.compra);
  if (fl.modo === 'arv' && isFinite(x.arv)) fl.arv = Math.round(x.arv);
  flGuardarLS(FL_KEY, fl);

  const set = (id, txt) => { document.getElementById(id).textContent = txt; };
  const comp = flComputables();
  const tot = (+fl.m2c || 0) + (+fl.m2s || 0) + (+fl.m2d || 0);
  set('fl-m2-hint', `${flNum(comp)} m² computables para la obra (cubiertos 100%, semicubiertos 50%, descubiertos 25%). ${flNum(tot)} m² totales para comparar precio por m², que es como publica el mercado.`);
  set('fl-gc-hint', fl.gcU === '%' ? `Sobre la compra: ${flUSD(x.gc)}` : `Son el ${flPct(x.gc / x.compra)} de la compra`);
  set('fl-cv-hint', fl.cvU === '%' ? `Intermediarios e impuestos: ${flUSD(x.cv)}` : `Son el ${flPct(x.cv / x.arv)} del ARV`);
  set('fl-aporta-hint', `CUBO pone el ${flNum(100 - fl.aporta, 0)}%`);
  set('fl-lleva-hint', `CUBO se lleva el ${flNum(100 - fl.lleva, 0)}%`);

  const heroVal = { mao: x.compra, arv: x.arv, resultado: x.util }[fl.modo];
  set('fl-hero-lbl', { mao: 'Oferta máxima admisible (MAO)', arv: 'ARV objetivo · precio de venta necesario', resultado: 'Utilidad del proyecto' }[fl.modo]);
  set('fl-hero-num', flUSD(heroVal));
  const ref = fl.modo === 'arv' ? x.arv : x.compra;
  set('fl-hero-m2', fl.modo === 'resultado' ? `Retorno ${flPct(x.ret)} en ${fl.meses} meses · ${flPct(x.retAnual)} anualizado`
    : `${flUSD(ref / tot)} por m² total · ${flUSD(ref / fl.m2c)} por m² cubierto`);
  set('fl-hero-desc', fl.modo === 'mao' ? `Lo máximo que podés pagar para que el inversor gane ${flNum(fl.r)}% anual en ${fl.meses} meses.`
    : fl.modo === 'arv' ? `El precio de venta necesario para que el inversor gane ${flNum(fl.r)}% anual en ${fl.meses} meses.`
    : `Lo que queda después de la compra, la obra, la tenencia y los costos de venta.`);
  const alerta = document.getElementById('fl-alerta');
  const negativo = (fl.modo === 'mao' && x.compra <= 0) || x.util < 0;
  alerta.textContent = x.aviso || (negativo ? (fl.modo === 'mao' ? 'Con estos números no hay precio de compra que cierre: la obra y los gastos se comen la venta.' : 'El proyecto pierde plata con estos números.') : '');
  alerta.style.display = alerta.textContent ? '' : 'none';

  set('fl-r-arv', flUSD(x.arv));
  set('fl-r-compra', flUSD(x.compra));
  set('fl-r-inv', flUSD(x.inv));
  set('fl-r-util', flUSD(x.util));
  set('fl-r-cv', flUSD(x.cv));
  set('fl-r-cv-sub', `Intermediarios e impuestos · ${flPct(x.cv / x.arv)} del ARV`);
  set('fl-r-gc', flUSD(x.gc));
  set('fl-r-gc-sub', `${flPct(x.gc / x.compra)} de la compra`);
  set('fl-r-ten', flUSD(x.tenencia));
  set('fl-r-ten-sub', `${fl.meses} meses`);
  set('fl-r-arvneto', flUSD(x.arvNeto));
  set('fl-r-ret', flPct(x.ret));
  set('fl-r-ret-sub', `${flPct(x.retAnual)} anualizado`);
  set('fl-r-margen', flPct(x.margen));

  set('fl-inv-tit', `Inversor · ${flNum(fl.lleva, 0)}%`);
  set('fl-inv-gan', flUSD(x.gInv));
  set('fl-inv-roi', x.capInv > 0 ? flPct(x.roiInv) : '—');
  set('fl-inv-roi-sub', x.capInv > 0 ? `${flPct(x.roiInvAnual)} anualizado` : 'No pone capital');
  set('fl-inv-cap', flUSD(x.capInv));
  set('fl-mgr-tit', `CUBO · ${flNum(100 - fl.lleva, 0)}%`);
  set('fl-mgr-gan', flUSD(x.gMgr));
  set('fl-mgr-roi', x.capMgr > 0 ? flPct(x.roiMgr) : '—');
  set('fl-mgr-roi-sub', x.capMgr > 0 ? `${flPct(x.roiMgrAnual)} anualizado` : 'No pone capital');
  set('fl-mgr-cap', flUSD(x.capMgr));
}

// ── ESCENARIOS ──
function flGuardarEscenario() {
  const inp = document.getElementById('fl-esc-nombre');
  const nombre = inp.value.trim() || fl.dir || 'Escenario sin nombre';
  const lista = flLeerLS(FL_ESC_KEY, []);
  lista.unshift({ nombre, fecha: new Date().toISOString(), datos: { ...fl } });
  flGuardarLS(FL_ESC_KEY, lista);
  inp.value = '';
  flRenderEscenarios();
  toast('Escenario guardado');
}

function flAbrirEscenario(i) {
  const e = flLeerLS(FL_ESC_KEY, [])[i];
  if (!e) return;
  fl = { ...FL_DEFAULT, ...e.datos };
  flPintarInputs();
  flCalcular();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function flBorrarEscenario(i) {
  const lista = flLeerLS(FL_ESC_KEY, []);
  if (!confirm(`¿Borrar "${lista[i].nombre}"?`)) return;
  lista.splice(i, 1);
  flGuardarLS(FL_ESC_KEY, lista);
  flRenderEscenarios();
}

function flRenderEscenarios() {
  const lista = flLeerLS(FL_ESC_KEY, []);
  const cont = document.getElementById('fl-esc-lista');
  if (!lista.length) { cont.innerHTML = '<p class="fl-vacio">Todavía no guardaste ninguno.</p>'; return; }
  const modos = { mao: 'MAO', arv: 'ARV', resultado: 'Resultado' };
  cont.innerHTML = lista.map((e, i) => {
    const x = flMotor(e.datos);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return `<div class="fl-esc">
      <button class="fl-esc-abrir" onclick="flAbrirEscenario(${i})">
        <span class="fl-esc-nom">${esc(e.nombre)}</span>
        <span class="fl-esc-det">${modos[e.datos.modo]} · compra ${flUSD(x.compra)} · venta ${flUSD(x.arv)} · utilidad ${flUSD(x.util)}</span>
      </button>
      <button class="btn-sm danger" onclick="flBorrarEscenario(${i})">Borrar</button>
    </div>`;
  }).join('');
}

// ── EXCEL CON FÓRMULAS VIVAS ──
async function flDescargarExcel() {
  if (!window.XLSX) {
    await new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    }).catch(() => { toast('No se pudo cargar el generador de Excel', 'err'); });
    if (!window.XLSX) return;
  }
  const x = flMotor(fl);
  const gcPct = fl.gcU === '%', cvPct = fl.cvU === '%';
  // Filas: [etiqueta, valor o {f: fórmula}, formato]
  const filas = [
    ['CUBO · Calculadora de flipping', null],
    ['Dirección', fl.dir || ''],
    [],
    ['DATOS', null],
    ['ARV — precio de venta (US$)', Math.round(x.arv), 'usd'],                         // B5
    ['Precio de compra (US$)', Math.round(x.compra), 'usd'],                           // B6
    ['m² cubiertos', fl.m2c],                                                          // B7
    ['m² semicubiertos', fl.m2s],                                                      // B8
    ['m² descubiertos', fl.m2d],                                                       // B9
    ['Obra / remodelación total (US$)', fl.obra, 'usd'],                               // B10
    ['Tenencia mensual (US$)', fl.tenMes, 'usd'],                                      // B11
    ['Duración (meses)', fl.meses],                                                    // B12
    ['Rentabilidad anual objetivo del inversor', fl.r / 100, 'pct'],                  // B13
    [gcPct ? 'Gastos de compra (%)' : 'Gastos de compra (US$)', gcPct ? fl.gc / 100 : fl.gc, gcPct ? 'pct' : 'usd'], // B14
    [cvPct ? 'Costos de venta (%)' : 'Costos de venta (US$)', cvPct ? fl.cv / 100 : fl.cv, cvPct ? 'pct' : 'usd'],   // B15
    ['El inversor aporta', fl.aporta / 100, 'pct'],                                    // B16
    ['El inversor se lleva', fl.lleva / 100, 'pct'],                                   // B17
    [],
    ['RESULTADO', null],                                                               // 19
    ['m² computables', { f: 'B7+B8*0.5+B9*0.25' }],                                    // B20
    ['m² totales', { f: 'B7+B8+B9' }],                                                 // B21
    ['Obra por m² computable', { f: 'B10/B20' }, 'usd'],                               // B22
    ['Gastos de compra (US$)', { f: gcPct ? 'B6*B14' : 'B14' }, 'usd'],                // B23
    ['Costos de venta (US$)', { f: cvPct ? 'B5*B15' : 'B15' }, 'usd'],                 // B24
    ['Tenencia del período', { f: 'B11*B12' }, 'usd'],                                 // B25
    ['Inversión total', { f: 'B6+B23+B10+B25' }, 'usd'],                               // B26
    ['ARV neto', { f: 'B5-B24' }, 'usd'],                                              // B27
    ['Utilidad del proyecto', { f: 'B27-B26' }, 'usd'],                                // B28
    ['Retorno del proyecto', { f: 'B28/B26' }, 'pct'],                                 // B29
    ['Retorno anualizado', { f: 'B29*12/B12' }, 'pct'],                                // B30
    ['Margen sobre el ARV', { f: 'B28/B5' }, 'pct'],                                   // B31
    ['Precio de compra por m² total', { f: 'B6/B21' }, 'usd'],                         // B32
    ['Precio de venta por m² total', { f: 'B5/B21' }, 'usd'],                          // B33
    [],
    ['INVERSOR', null],                                                                // 35
    ['Ganancia', { f: 'B28*B17' }, 'usd'],                                             // B36
    ['Capital que pone', { f: 'B26*B16' }, 'usd'],                                     // B37
    ['ROI del período', { f: 'IF(B37>0,B36/B37,"")' }, 'pct'],                         // B38
    ['ROI anualizado', { f: 'IF(B37>0,B38*12/B12,"")' }, 'pct'],                       // B39
    [],
    ['CUBO', null],                                                                    // 41
    ['Ganancia', { f: 'B28*(1-B17)' }, 'usd'],                                         // B42
    ['Capital que pone', { f: 'B26*(1-B16)' }, 'usd'],                                 // B43
    ['ROI del período', { f: 'IF(B43>0,B42/B43,"")' }, 'pct'],                         // B44
    [],
    ['OBJETIVOS (con los datos de arriba)', null],                                     // 46
    ['Retorno del período que necesita el proyecto', { f: 'IF(B16>0,B13*B12/12*B16/B17,B13*B12/12)' }, 'pct'], // B47
    ['Oferta máxima admisible (MAO)', { f: gcPct ? '((B27/(1+B47))-B10-B25)/(1+B14)' : '(B27/(1+B47))-B10-B25-B14' }, 'usd'], // B48
    ['ARV objetivo para el precio de compra', { f: cvPct ? 'B26*(1+B47)/(1-B15)' : 'B26*(1+B47)+B15' }, 'usd'],              // B49
  ];
  const ws = {};
  filas.forEach((f, i) => {
    if (!f.length) return;
    const r = i + 1;
    ws['A' + r] = { t: 's', v: f[0] };
    if (f[1] === null || f[1] === undefined) return;
    const c = typeof f[1] === 'object' ? { t: 'n', f: f[1].f } : (typeof f[1] === 'number' ? { t: 'n', v: f[1] } : { t: 's', v: f[1] });
    if (f[2] === 'usd') c.z = '"US$" #,##0';
    if (f[2] === 'pct') c.z = '0.0%';
    ws['B' + r] = c;
  });
  ws['!ref'] = 'A1:B' + filas.length;
  ws['!cols'] = [{ wch: 46 }, { wch: 18 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Flipping');
  const nombre = (fl.dir || 'flipping').replace(/[^\w\sáéíóúñÁÉÍÓÚÑ-]/g, '').trim().replace(/\s+/g, '-');
  XLSX.writeFile(wb, `CUBO-${nombre}.xlsx`);
}
