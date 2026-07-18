/* ============================================================
   utils.js - shared helpers used across every page
   ============================================================ */

const CATEGORIES = [
  { id:'Food', icon:'fa-utensils', color:'--cat-food' },
  { id:'Shopping', icon:'fa-bag-shopping', color:'--cat-shopping' },
  { id:'Travel', icon:'fa-plane', color:'--cat-travel' },
  { id:'Rent', icon:'fa-house', color:'--cat-rent' },
  { id:'Medical', icon:'fa-briefcase-medical', color:'--cat-medical' },
  { id:'Entertainment', icon:'fa-film', color:'--cat-entertainment' },
  { id:'Bills', icon:'fa-file-invoice-dollar', color:'--cat-bills' },
  { id:'Education', icon:'fa-graduation-cap', color:'--cat-education' },
  { id:'Investment', icon:'fa-chart-line', color:'--cat-investment' },
  { id:'Other', icon:'fa-ellipsis', color:'--cat-other' },
];
const PAYMENT_METHODS = ['UPI','Debit Card','Credit Card','Cash','Net Banking','Wallet'];

function catMeta(id){ return CATEGORIES.find(c => c.id === id) || CATEGORIES[CATEGORIES.length-1]; }
function catColorVar(id){ return `var(${catMeta(id).color})`; }

function formatCurrency(n){
  const num = Number(n) || 0;
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}
function formatCurrencyPrecise(n){
  const num = Number(n) || 0;
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function formatDate(iso){
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
}
function formatDateShort(iso){
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day:'2-digit', month:'short' });
}
function genId(){ return 'e_' + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }

function monthKeyOf(date){
  const y = date.getFullYear();
  const m = String(date.getMonth()+1).padStart(2,'0');
  return `${y}-${m}`;
}
function currentMonthKey(){ return monthKeyOf(new Date()); }
function monthLabel(key){
  const [y,m] = key.split('-').map(Number);
  return new Date(y, m-1, 1).toLocaleDateString('en-IN', { month:'long', year:'numeric' });
}
function monthShortLabel(key){
  const [y,m] = key.split('-').map(Number);
  return new Date(y, m-1, 1).toLocaleDateString('en-IN', { month:'short' });
}
function daysInMonth(key){
  const [y,m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
function currentDayInMonth(key){
  const today = new Date();
  if(key === currentMonthKey()) return today.getDate();
  return daysInMonth(key); // past month -> full days count
}
function shiftMonthKey(key, delta){
  const [y,m] = key.split('-').map(Number);
  const d = new Date(y, m-1+delta, 1);
  return monthKeyOf(d);
}

/* ---------------- Toast system ---------------- */
function ensureToastStack(){
  let stack = document.querySelector('.toast-stack');
  if(!stack){
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  return stack;
}
function showToast(title, message='', type='success'){
  const stack = ensureToastStack();
  const icons = { success:'fa-circle-check', error:'fa-circle-xmark', warning:'fa-triangle-exclamation' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <i class="fa-solid ${icons[type]||icons.success}"></i>
    <div class="toast-body"><strong>${title}</strong>${message ? `<p>${message}</p>` : ''}</div>
    <button class="toast-close" aria-label="Dismiss"><i class="fa-solid fa-xmark"></i></button>
  `;
  stack.appendChild(el);
  el.querySelector('.toast-close').addEventListener('click', () => el.remove());
  setTimeout(() => { el.style.transition='opacity .3s'; el.style.opacity='0'; setTimeout(()=>el.remove(),300); }, 4200);
}

/* ---------------- Modal helpers ---------------- */
function openModal(id){ document.getElementById(id)?.classList.add('open'); }
function closeModal(id){ document.getElementById(id)?.classList.remove('open'); }
function bindOverlayClose(overlayEl){
  overlayEl.addEventListener('click', e => { if(e.target === overlayEl) overlayEl.classList.remove('open'); });
}

/* ---------------- Confirm dialog (simple wrapper) ---------------- */
function confirmAction(message){ return window.confirm(message); }

function debounce(fn, wait=250){
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(()=>fn(...args), wait); };
}

function initials(name){
  return (name||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0].toUpperCase()).join('');
}

function csvEscape(v){
  const s = String(v ?? '');
  if(/[",\n]/.test(s)) return `"${s.replace(/"/g,'""')}"`;
  return s;
}
function downloadCSV(filename, rows){
  const csv = rows.map(r => r.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
