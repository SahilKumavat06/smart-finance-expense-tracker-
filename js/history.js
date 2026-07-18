/* ============================================================
   history.js
   ============================================================ */

let histViewMonth = currentMonthKey();
let histSort = { field:'date', dir:'desc' };
let histSelected = new Set();
let histEditCategory = null;

function initHistoryPage(){
  populateHistMonthSelect();
  bindHistoryControls();
  renderHistoryTable();
}

function populateHistMonthSelect(){
  const sel = document.getElementById('histMonthSelect');
  if(!sel) return;
  const keys = new Set(DB.getAllMonthKeys(CURRENT_USER.id));
  keys.add(currentMonthKey());
  const sorted = [...keys].sort().reverse();
  sel.innerHTML = `<option value="all">All months</option>` + sorted.map(k => `<option value="${k}">${monthLabel(k)}</option>`).join('');
  sel.value = histViewMonth;
  sel.addEventListener('change', () => { histViewMonth = sel.value; renderHistoryTable(); });
}

function bindHistoryControls(){
  document.getElementById('histSearch')?.addEventListener('input', debounce(renderHistoryTable, 200));
  document.getElementById('histCategoryFilter')?.addEventListener('change', renderHistoryTable);
  document.getElementById('histPaymentFilter')?.addEventListener('change', renderHistoryTable);
  document.querySelectorAll('[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const field = th.dataset.sort;
      if(histSort.field === field) histSort.dir = histSort.dir === 'asc' ? 'desc' : 'asc';
      else histSort = { field, dir:'asc' };
      renderHistoryTable();
    });
  });
  document.getElementById('histSelectAll')?.addEventListener('change', (e) => {
    document.querySelectorAll('.row-check-input').forEach(cb => {
      cb.checked = e.target.checked;
      if(e.target.checked) histSelected.add(cb.dataset.id); else histSelected.delete(cb.dataset.id);
    });
    updateBulkBar();
  });
  document.getElementById('bulkDeleteBtn')?.addEventListener('click', () => {
    if(histSelected.size === 0) return;
    if(!confirmAction(`Delete ${histSelected.size} selected transaction(s)? This cannot be undone.`)) return;
    const byMonth = {};
    histSelected.forEach(id => {
      const mk = DB.findExpenseMonth(CURRENT_USER.id, id);
      if(!mk) return;
      (byMonth[mk] ||= []).push(id);
    });
    Object.entries(byMonth).forEach(([mk, ids]) => DB.deleteExpenses(CURRENT_USER.id, mk, ids));
    showToast('Transactions deleted', `${histSelected.size} removed.`);
    histSelected.clear();
    renderHistoryTable();
  });

  const filterCat = document.getElementById('histCategoryFilter');
  if(filterCat) filterCat.innerHTML = `<option value="">All categories</option>` + CATEGORIES.map(c=>`<option value="${c.id}">${c.id}</option>`).join('');
  const filterPay = document.getElementById('histPaymentFilter');
  if(filterPay) filterPay.innerHTML = `<option value="">All payment methods</option>` + PAYMENT_METHODS.map(p=>`<option value="${p}">${p}</option>`).join('');
}

function collectHistoryRows(){
  const data = DB.getUserData(CURRENT_USER.id);
  let rows = [];
  const monthKeys = histViewMonth === 'all' ? Object.keys(data.months) : [histViewMonth];
  monthKeys.forEach(mk => {
    (data.months[mk]?.expenses || []).forEach(e => rows.push({...e, monthKey:mk}));
  });
  return rows;
}

function renderHistoryTable(){
  let rows = collectHistoryRows();

  const q = (document.getElementById('histSearch')?.value || '').toLowerCase().trim();
  const catF = document.getElementById('histCategoryFilter')?.value || '';
  const payF = document.getElementById('histPaymentFilter')?.value || '';

  if(q) rows = rows.filter(r => r.title.toLowerCase().includes(q) || r.notes?.toLowerCase().includes(q));
  if(catF) rows = rows.filter(r => r.category === catF);
  if(payF) rows = rows.filter(r => r.paymentMethod === payF);

  rows.sort((a,b) => {
    let av = a[histSort.field], bv = b[histSort.field];
    if(histSort.field === 'amount'){ av = Number(av); bv = Number(bv); }
    if(av < bv) return histSort.dir === 'asc' ? -1 : 1;
    if(av > bv) return histSort.dir === 'asc' ? 1 : -1;
    return 0;
  });

  document.querySelectorAll('[data-sort]').forEach(th => {
    th.querySelector('.sort-icon')?.remove();
    if(th.dataset.sort === histSort.field){
      const i = document.createElement('i');
      i.className = `fa-solid sort-icon ${histSort.dir==='asc'?'fa-arrow-up':'fa-arrow-down'}`;
      i.style.marginLeft = '6px';
      th.appendChild(i);
    }
  });

  const tbody = document.getElementById('histTableBody');
  const emptyEl = document.getElementById('histEmpty');
  const wrapEl = document.getElementById('histTableWrap');
  document.getElementById('histCount').textContent = `${rows.length} transaction${rows.length!==1?'s':''}`;

  if(rows.length === 0){
    if(wrapEl) wrapEl.style.display = 'none';
    if(emptyEl) emptyEl.style.display = 'block';
    return;
  }
  if(wrapEl) wrapEl.style.display = 'block';
  if(emptyEl) emptyEl.style.display = 'none';

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td class="row-check" data-label=""><input type="checkbox" class="row-check-input" data-id="${r.id}" ${histSelected.has(r.id)?'checked':''}></td>
      <td data-label="Date">${formatDate(r.date)}</td>
      <td data-label="Title"><strong>${escapeHtml(r.title)}</strong>${r.notes?`<br><span style="color:var(--text-faint);font-size:.76rem">${escapeHtml(r.notes)}</span>`:''}</td>
      <td data-label="Category"><span class="cat-badge" style="--cat-color:${catColorVar(r.category)}">${r.category}</span></td>
      <td data-label="Payment">${r.paymentMethod}</td>
      <td data-label="Amount" class="amount-neg">-${formatCurrency(r.amount)}</td>
      <td data-label="Actions"><div class="row-actions">
        <button class="edit-btn" data-id="${r.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
        <button class="del-btn" data-id="${r.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.row-check-input').forEach(cb => {
    cb.addEventListener('change', () => {
      if(cb.checked) histSelected.add(cb.dataset.id); else histSelected.delete(cb.dataset.id);
      updateBulkBar();
    });
  });
  tbody.querySelectorAll('.edit-btn').forEach(btn => btn.addEventListener('click', () => openEditExpense(btn.dataset.id)));
  tbody.querySelectorAll('.del-btn').forEach(btn => btn.addEventListener('click', () => {
    if(!confirmAction('Delete this transaction? This cannot be undone.')) return;
    const mk = DB.findExpenseMonth(CURRENT_USER.id, btn.dataset.id);
    DB.deleteExpense(CURRENT_USER.id, mk, btn.dataset.id);
    showToast('Transaction deleted');
    histSelected.delete(btn.dataset.id);
    renderHistoryTable();
  }));
  updateBulkBar();
}

function updateBulkBar(){
  const bar = document.getElementById('bulkBar');
  if(!bar) return;
  bar.style.display = histSelected.size > 0 ? 'flex' : 'none';
  const countEl = document.getElementById('bulkCount');
  if(countEl) countEl.textContent = histSelected.size;
}

/* ---------------- Edit modal ---------------- */
function openEditExpense(id){
  const mk = DB.findExpenseMonth(CURRENT_USER.id, id);
  if(!mk) return;
  const month = DB.getMonth(CURRENT_USER.id, mk);
  const expense = month.expenses.find(e => e.id === id);
  if(!expense) return;

  const form = document.getElementById('editExpenseForm');
  form.dataset.id = id;
  form.dataset.month = mk;
  form.title.value = expense.title;
  form.amount.value = expense.amount;
  form.date.value = expense.date;
  form.date.max = new Date().toISOString().slice(0,10);
  form.notes.value = expense.notes || '';
  populatePaymentMethods(form.paymentMethod);
  form.paymentMethod.value = expense.paymentMethod;
  histEditCategory = expense.category;
  renderCategoryPicker(document.getElementById('editCategoryPicker'), histEditCategory, (cat) => histEditCategory = cat);
  openModal('editExpenseModal');
}
function submitEditExpense(form){
  clearFieldErrors(form);
  const title = form.title.value.trim();
  const amount = Number(form.amount.value);
  const date = form.date.value;
  let ok = true;
  if(title.length < 2){ setFieldError(form.title, 'Enter a title'); ok = false; }
  if(!amount || amount <= 0){ setFieldError(form.amount, 'Enter a valid amount'); ok = false; }
  if(!ok) return;

  const oldMonth = form.dataset.month;
  const newMonth = monthKeyOf(new Date(date));
  const id = form.dataset.id;
  const updated = { title, amount, category: histEditCategory, paymentMethod: form.paymentMethod.value, date, notes: form.notes.value.trim() };

  if(oldMonth === newMonth){
    DB.updateExpense(CURRENT_USER.id, oldMonth, id, updated);
  } else {
    DB.deleteExpense(CURRENT_USER.id, oldMonth, id);
    DB.ensureMonth(CURRENT_USER.id, newMonth);
    DB.addExpense(CURRENT_USER.id, newMonth, { ...updated, id, createdAt: new Date().toISOString() });
  }
  closeModal('editExpenseModal');
  showToast('Transaction updated');
  renderHistoryTable();
}
