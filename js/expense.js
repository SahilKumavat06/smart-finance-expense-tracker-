/* ============================================================
   expense.js - add-expense page logic (also reused by the
   edit-expense modal on history.html)
   ============================================================ */

function renderCategoryPicker(container, selected, onSelect){
  container.innerHTML = CATEGORIES.map(c => `
    <div class="category-chip ${c.id===selected?'active':''}" data-cat="${c.id}" style="--cat-color:var(${c.color})">
      <i class="fa-solid ${c.icon}"></i>
      <span>${c.id}</span>
    </div>
  `).join('');
  container.querySelectorAll('.category-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      container.querySelectorAll('.category-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      onSelect(chip.dataset.cat);
    });
  });
}

function populatePaymentMethods(select){
  select.innerHTML = PAYMENT_METHODS.map(p => `<option value="${p}">${p}</option>`).join('');
}

function initAddExpensePage(){
  const form = document.getElementById('expenseForm');
  const dateInput = form.date;
  dateInput.value = new Date().toISOString().slice(0,10);
  dateInput.max = new Date().toISOString().slice(0,10);

  let selectedCategory = 'Food';
  renderCategoryPicker(document.getElementById('categoryPicker'), selectedCategory, (cat) => selectedCategory = cat);
  populatePaymentMethods(form.paymentMethod);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const title = form.title.value.trim();
    const amount = Number(form.amount.value);
    const date = form.date.value;
    const notes = form.notes.value.trim();
    let ok = true;
    if(title.length < 2){ setFieldError(form.title, 'Enter a title for this expense'); ok = false; }
    if(!amount || amount <= 0){ setFieldError(form.amount, 'Enter a valid amount'); ok = false; }
    if(!date){ setFieldError(form.date, 'Pick a date'); ok = false; }
    if(!ok) return;

    const monthKey = monthKeyOf(new Date(date));
    DB.ensureMonth(CURRENT_USER.id, monthKey);
    const expense = {
      id: genId(), title, amount, category: selectedCategory,
      paymentMethod: form.paymentMethod.value, date, notes,
      createdAt: new Date().toISOString()
    };
    DB.addExpense(CURRENT_USER.id, monthKey, expense);
    showToast('Expense added', `${title} · ${formatCurrency(amount)}`);
    form.reset();
    dateInput.value = new Date().toISOString().slice(0,10);
    selectedCategory = 'Food';
    renderCategoryPicker(document.getElementById('categoryPicker'), selectedCategory, (cat) => selectedCategory = cat);
    renderTopBudgetBanner('budgetBannerZone');
    checkBudgetToast(monthKey);
  });

  form.addEventListener('reset', () => {
    setTimeout(() => {
      dateInput.value = new Date().toISOString().slice(0,10);
      selectedCategory = 'Food';
      renderCategoryPicker(document.getElementById('categoryPicker'), selectedCategory, (cat) => selectedCategory = cat);
    }, 0);
  });

  renderTopBudgetBanner('budgetBannerZone');
}

function checkBudgetToast(monthKey){
  const month = DB.getMonth(CURRENT_USER.id, monthKey);
  if(!month || !month.budget) return;
  const spent = month.expenses.reduce((s,e)=>s+Number(e.amount),0);
  const pct = (spent/month.budget)*100;
  if(pct >= 100) showToast('Budget exceeded', 'You have exceeded your monthly budget.', 'error');
  else if(pct >= 80) showToast('Budget alert', 'You have used 80% of your monthly budget.', 'warning');
}
