// ==================================================================================================
// CONFIGURACIÓN DE SUPABASE
// ==================================================================================================
const SUPABASE_URL = 'https://mswqaawnyphydifpipsp.supabase.co';
const SUPABASE_KEY = 'sb_publishable_P6VyGm7qWzHMJqINq1pbYw_RF6ZhQ0b';

// ==================================================================================================
// CLIENTE Y HELPERS
// ==================================================================================================
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $  = s => document.querySelector(s);

const fmt = n => new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const MES = m => new Date(m + '-15').toLocaleDateString('es-DO', { month: 'short', year: '2-digit' });

// ==================================================================================================
// ESTADO GLOBAL
// ==================================================================================================
const S = {
  user: null,
  cats: [],
  tx: [],
  bud: [],
  month: new Date().toISOString().slice(0, 7),
  view: 'resumen',
  mode: 'login',
  charts: [],
  q: '',
  ft: '',
  editing: null,
};

const cat = id => S.cats.find(c => c.id === id);
const sum = (a, t) => a.filter(x => x.type === t).reduce((s, x) => s + Number(x.amount), 0);
const monthTx = () => S.tx.filter(t => t.date.startsWith(S.month));

function toast(m, err) {
  const t = $('#toast');
  t.textContent = m;
  t.className = err ? 'err' : '';
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.className = 'hide', 3200);
}

// ==================================================================================================
// AUTENTICACIÓN
// ==================================================================================================
function setMode(m) {
  S.mode = m;
  const r = m === 'register';
  $('#tl').classList.toggle('on', !r);
  $('#tr').classList.toggle('on', r);
  $('#namew').classList.toggle('hide', !r);
  $('#atitle').textContent = r ? 'Crear cuenta' : 'Iniciar sesión';
  $('#asubmit').textContent = r ? 'Crear cuenta' : 'Entrar';
  $('#apass').autocomplete = r ? 'new-password' : 'current-password';
  $('#amsg').textContent = '';
}

$('#tl').onclick = () => setMode('login');
$('#tr').onclick = () => setMode('register');

$('#aform').onsubmit = async e => {
  e.preventDefault();
  const email = $('#aemail').value.trim();
  const password = $('#apass').value;
  const msg = $('#amsg');
  msg.textContent = '';

  if (S.mode === 'register') {
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { name: $('#aname').value.trim() } },
    });
    if (error) return msg.textContent = error.message;
    if (!data.session) {
      msg.style.color = 'var(--in)';
      msg.textContent = 'Cuenta creada. Revisa tu correo para confirmarla y luego entra.';
    }
  } else {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      msg.textContent = error.message === 'Invalid login credentials'
        ? 'Correo o contraseña incorrectos.'
        : error.message;
    }
  }
};

sb.auth.onAuthStateChange((_e, session) => {
  S.user = session?.user || null;
  boot();
});

async function boot() {
  $('#auth').classList.toggle('hide', !!S.user);
  $('#app').classList.toggle('hide', !S.user);
  if (S.user) {
    await load();
  } else {
    S.cats = [];
    S.tx = [];
    S.bud = [];
  }
}

// ==================================================================================================
// CARGA DE DATOS
// ==================================================================================================
async function load() {
  const [c, t, b] = await Promise.all([
    sb.from('categories').select('*').order('name'),
    sb.from('transactions').select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(5000),
    sb.from('budgets').select('*'),
  ]);

  const err = c.error || t.error || b.error;
  if (err) return toast('No se pudieron cargar los datos: ' + err.message, 1);

  S.cats = c.data;
  S.tx = t.data;
  S.bud = b.data;
  render();
}

// ==================================================================================================
// NAVEGACIÓN Y RENDER PRINCIPAL
// ==================================================================================================
const NAV = [
  ['resumen', 'Resumen'],
  ['movimientos', 'Movimientos'],
  ['presupuestos', 'Presupuestos'],
  ['categorias', 'Categorías'],
];

function render() {
  $('#nav').innerHTML =
    '<div class="logo">Cuentas</div>' +
    NAV.map(([k, l]) => `<button data-v="${k}" class="${S.view === k ? 'on' : ''}">${l}</button>`).join('') +
    `<div class="who">${esc(S.user.user_metadata?.name || S.user.email)}<br>
      <button id="out" class="btn ghost sm" style="margin-top:8px;color:#cbd3e3;border-color:#34436a">Cerrar sesión</button>
    </div>`;

  $('#nav').querySelectorAll('[data-v]').forEach(b => {
    b.onclick = () => { S.view = b.dataset.v; render(); };
  });
  $('#out').onclick = () => sb.auth.signOut();

  S.charts.forEach(c => c.destroy());
  S.charts = [];

  ({ resumen: vResumen, movimientos: vMov, presupuestos: vBud, categorias: vCat })[S.view]();

  const mp = $('#mp');
  if (mp) mp.onchange = e => { if (e.target.value) { S.month = e.target.value; render(); } };
}

const head = (t, extra = '', month = true) => `
  <div class="top">
    <h1>${t}</h1>
    <div class="r">
      ${month ? `<input type="month" id="mp" value="${S.month}" aria-label="Mes">` : ''}
      ${extra}
    </div>
  </div>`;

// ==================================================================================================
// VISTA: RESUMEN
// ==================================================================================================
function vResumen() {
  const tx = monthTx();
  const ing = sum(tx, 'ingreso');
  const gas = sum(tx, 'gasto');

  const por = {};
  tx.filter(t => t.type === 'gasto').forEach(t => {
    por[t.category_id] = (por[t.category_id] || 0) + Number(t.amount);
  });
  const ids = Object.keys(por);

  $('#main').innerHTML = head('Resumen', '<button class="btn" id="add">Nuevo movimiento</button>') + `
    <div class="grid3">
      <div class="card"><div class="k">Ingresos</div><div class="v in">${fmt(ing)}</div></div>
      <div class="card"><div class="k">Gastos</div><div class="v out">${fmt(gas)}</div></div>
      <div class="card"><div class="k">Balance</div><div class="v">${fmt(ing - gas)}</div></div>
    </div>
    <div class="grid2">
      <div class="card">
        <h3>Gastos por categoría</h3>
        ${ids.length ? '<canvas id="c1" height="220"></canvas>' : '<div class="empty">Sin gastos este mes.</div>'}
      </div>
      <div class="card"><h3>Últimos 6 meses</h3><canvas id="c2" height="220"></canvas></div>
    </div>
    <div class="card"><h3>Movimientos recientes</h3>${txTable(S.tx.slice(0, 6), false)}</div>`;

  $('#add').onclick = () => openTx();
  bindRows();

  if (ids.length) {
    S.charts.push(new Chart($('#c1'), {
      type: 'doughnut',
      data: {
        labels: ids.map(i => cat(i)?.name || 'Sin categoría'),
        datasets: [{
          data: ids.map(i => por[i]),
          backgroundColor: ids.map(i => cat(i)?.color || '#8d99ae'),
          borderWidth: 2,
        }],
      },
      options: { plugins: { legend: { position: 'right' } } },
    }));
  }

  const ms = [...Array(6)].map((_, i) => {
    const d = new Date(S.month + '-15');
    d.setMonth(d.getMonth() - 5 + i);
    return d.toISOString().slice(0, 7);
  });
  const pm = t => ms.map(m => sum(S.tx.filter(x => x.date.startsWith(m)), t));

  S.charts.push(new Chart($('#c2'), {
    type: 'bar',
    data: {
      labels: ms.map(MES),
      datasets: [
        { label: 'Ingresos', data: pm('ingreso'), backgroundColor: '#2d6a4f' },
        { label: 'Gastos', data: pm('gasto'), backgroundColor: '#c2410c' },
      ],
    },
    options: { scales: { y: { beginAtZero: true } } },
  }));
}

// ==================================================================================================
// COMPONENTE: TABLA DE TRANSACCIONES
// ==================================================================================================
function txTable(list, actions = true) {
  if (!list.length) {
    return '<div class="empty">Aún no hay movimientos. Usa "Nuevo movimiento" para registrar el primero.</div>';
  }

  return `<div class="tw"><table>
    <thead>
      <tr>
        <th>Fecha</th><th>Descripción</th><th>Categoría</th><th class="n">Monto</th>
        ${actions ? '<th></th>' : ''}
      </tr>
    </thead>
    <tbody>` +
    list.map(t => {
      const c = cat(t.category_id);
      return `<tr>
        <td>${t.date}</td>
        <td>${esc(t.description) || '—'}</td>
        <td><span class="dot" style="background:${c?.color || '#8d99ae'}"></span>${esc(c?.name || 'Sin categoría')}</td>
        <td class="n ${t.type === 'ingreso' ? 'in' : 'out'}">
          <b>${t.type === 'ingreso' ? '+' : '−'}${fmt(t.amount)}</b>
        </td>
        ${actions ? `<td class="n" style="white-space:nowrap">
          <button class="btn ghost sm" data-e="${t.id}">Editar</button>
          <button class="btn ghost sm" data-d="${t.id}">Eliminar</button>
        </td>` : ''}
      </tr>`;
    }).join('') +
    '</tbody></table></div>';
}

function bindRows() {
  document.querySelectorAll('[data-e]').forEach(b => {
    b.onclick = () => openTx(S.tx.find(t => t.id === b.dataset.e));
  });
  document.querySelectorAll('[data-d]').forEach(b => {
    b.onclick = async () => {
      if (!confirm('¿Eliminar este movimiento?')) return;
      const { error } = await sb.from('transactions').delete().eq('id', b.dataset.d);
      error ? toast(error.message, 1) : (toast('Movimiento eliminado'), load());
    };
  });
}

// ==================================================================================================
// VISTA: MOVIMIENTOS
// ==================================================================================================
function vMov() {
  const q = S.q.toLowerCase();
  const list = monthTx().filter(t =>
    (!S.ft || t.type === S.ft) &&
    (!q ||
      (t.description || '').toLowerCase().includes(q) ||
      (cat(t.category_id)?.name || '').toLowerCase().includes(q))
  );

  $('#main').innerHTML = head('Movimientos',
    '<button class="btn ghost" id="csv">Exportar CSV</button><button class="btn" id="add">Nuevo movimiento</button>'
  ) + `
    <div class="filters">
      <input id="q" placeholder="Buscar por descripción o categoría" value="${esc(S.q)}" aria-label="Buscar">
      <select id="ft" aria-label="Tipo">
        <option value="">Todos</option>
        <option value="gasto"${S.ft === 'gasto' ? ' selected' : ''}>Gastos</option>
        <option value="ingreso"${S.ft === 'ingreso' ? ' selected' : ''}>Ingresos</option>
      </select>
    </div>
    <div class="card">
      ${txTable(list)}
      <div class="row" style="margin-top:12px">
        <span class="k">${list.length} movimientos</span>
        <b>Total: ${fmt(sum(list, 'ingreso') - sum(list, 'gasto'))}</b>
      </div>
    </div>`;

  $('#add').onclick = () => openTx();
  bindRows();

  $('#q').oninput = e => {
    S.q = e.target.value;
    const p = e.target.selectionStart;
    vMov();
    const i = $('#q');
    i.focus();
    i.setSelectionRange(p, p);
  };
  $('#ft').onchange = e => { S.ft = e.target.value; render(); };

  $('#csv').onclick = () => {
    const rows = [
      ['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Monto'],
      ...list.map(t => [t.date, t.type, cat(t.category_id)?.name || '', t.description || '', t.amount]),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(
      ['\ufeff' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')],
      { type: 'text/csv' }
    ));
    a.download = `movimientos-${S.month}.csv`;
    a.click();
  };
}

// ==================================================================================================
// VISTA: PRESUPUESTOS
// ==================================================================================================
function vBud() {
  const gasCats = S.cats.filter(c => c.type === 'gasto');
  const tx = monthTx().filter(t => t.type === 'gasto');

  $('#main').innerHTML = head('Presupuestos') + `
    <div class="card">
      <p class="k" style="margin-top:0">
        Fija un límite mensual por categoría. La barra muestra cuánto llevas gastado en el mes elegido.
      </p>
      ${gasCats.length
        ? gasCats.map(c => {
            const b = S.bud.find(x => x.category_id === c.id);
            const lim = b ? Number(b.monthly_limit) : 0;
            const gas = sum(tx.filter(t => t.category_id === c.id), 'gasto');
            const p = lim ? Math.min(100, gas / lim * 100) : 0;
            return `<div style="padding:12px 0;border-top:1px solid var(--line)">
              <div class="row">
                <div>
                  <span class="dot" style="background:${c.color}"></span><b>${esc(c.name)}</b>
                  <div class="k">
                    ${fmt(gas)} ${lim ? `de ${fmt(lim)}` : '· sin límite'}
                    ${lim && gas > lim ? ` · <span class="out">excedido por ${fmt(gas - lim)}</span>` : ''}
                  </div>
                </div>
                <input type="number" min="0" step="100" style="width:140px"
                  placeholder="Límite" value="${lim || ''}" data-b="${c.id}"
                  aria-label="Límite de ${esc(c.name)}">
              </div>
              <div class="bar"><i class="${lim && gas > lim ? 'over' : ''}" style="width:${p}%"></i></div>
            </div>`;
          }).join('')
        : '<div class="empty">Crea categorías de gasto primero.</div>'}
    </div>`;

  document.querySelectorAll('[data-b]').forEach(i => {
    i.onchange = async () => {
      const v = Number(i.value || 0);
      const id = i.dataset.b;
      const { error } = v > 0
        ? await sb.from('budgets').upsert(
            { user_id: S.user.id, category_id: id, monthly_limit: v },
            { onConflict: 'user_id,category_id' }
          )
        : await sb.from('budgets').delete().eq('category_id', id);
      error ? toast(error.message, 1) : (toast('Presupuesto guardado'), load());
    };
  });
}

// ==================================================================================================
// VISTA: CATEGORÍAS
// ==================================================================================================
function vCat() {
  $('#main').innerHTML = head('Categorías', '', false) + `
    <div class="card" style="margin-bottom:14px">
      <h3>Nueva categoría</h3>
      <form id="cform" class="two" style="grid-template-columns:2fr 1fr 80px auto;align-items:end">
        <div><label for="cn" style="margin-top:0">Nombre</label><input id="cn" required maxlength="40"></div>
        <div>
          <label for="ct" style="margin-top:0">Tipo</label>
          <select id="ct"><option value="gasto">Gasto</option><option value="ingreso">Ingreso</option></select>
        </div>
        <div>
          <label for="cc" style="margin-top:0">Color</label>
          <input id="cc" type="color" value="#0f766e" style="padding:2px;height:40px">
        </div>
        <button class="btn">Agregar categoría</button>
      </form>
    </div>
    <div class="card">
      <div class="tw"><table>
        <thead><tr><th>Categoría</th><th>Tipo</th><th></th></tr></thead>
        <tbody>
          ${S.cats.map(c => `<tr>
            <td><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</td>
            <td>${c.type === 'gasto' ? 'Gasto' : 'Ingreso'}</td>
            <td class="n"><button class="btn ghost sm" data-x="${c.id}">Eliminar</button></td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>`;

  $('#cform').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.from('categories').insert({
      name: $('#cn').value.trim(),
      type: $('#ct').value,
      color: $('#cc').value,
    });
    error ? toast(error.message, 1) : (toast('Categoría agregada'), load());
  };

  document.querySelectorAll('[data-x]').forEach(b => {
    b.onclick = async () => {
      if (!confirm('¿Eliminar la categoría? Sus movimientos quedarán como "Sin categoría".')) return;
      const { error } = await sb.from('categories').delete().eq('id', b.dataset.x);
      error ? toast(error.message, 1) : (toast('Categoría eliminada'), load());
    };
  });
}

// ==================================================================================================
// MODAL: NUEVO / EDITAR MOVIMIENTO
// ==================================================================================================
function fillCats(sel) {
  $('#tcat').innerHTML = S.cats
    .filter(c => c.type === $('#ttype').value)
    .map(c => `<option value="${c.id}">${esc(c.name)}</option>`)
    .join('');
  if (sel) $('#tcat').value = sel;
}

$('#ttype').onchange = () => fillCats();

function openTx(t) {
  S.editing = t || null;
  $('#dtitle').textContent = t ? 'Editar movimiento' : 'Nuevo movimiento';
  $('#ttype').value = t?.type || 'gasto';
  fillCats(t?.category_id);
  $('#tamount').value = t?.amount || '';
  $('#tdate').value = t?.date || new Date().toISOString().slice(0, 10);
  $('#tdesc').value = t?.description || '';
  $('#dlg').showModal();
}

$('#tcancel').onclick = () => $('#dlg').close();

$('#tform').onsubmit = async e => {
  e.preventDefault();
  const row = {
    type: $('#ttype').value,
    amount: Number($('#tamount').value),
    category_id: $('#tcat').value || null,
    date: $('#tdate').value,
    description: $('#tdesc').value.trim(),
  };

  const { error } = S.editing
    ? await sb.from('transactions').update(row).eq('id', S.editing.id)
    : await sb.from('transactions').insert(row);

  if (error) return toast(error.message, 1);

  $('#dlg').close();
  toast('Movimiento guardado');
  load();
};

// ==================================================================================================
// ARRANQUE
// ==================================================================================================
sb.auth.getSession().then(({ data }) => {
  if (!data.session) {
    S.user = null;
    boot();
  }
});