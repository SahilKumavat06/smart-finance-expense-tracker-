/* ============================================================
   settings.js
   ============================================================ */

function initSettingsPage(){
  const settings = DB.getSettings(CURRENT_USER.id);
  const profileForm = document.getElementById('profileForm');
  profileForm.name.value = CURRENT_USER.name;
  profileForm.email.value = CURRENT_USER.email;

  document.getElementById('settingsAvatar').textContent = initials(CURRENT_USER.name);

  const themeRadios = document.querySelectorAll('input[name="themeChoice"]');
  themeRadios.forEach(r => {
    r.checked = r.value === (settings.theme || 'light');
    r.addEventListener('change', () => {
      document.documentElement.setAttribute('data-theme', r.value);
      DB.updateSettings(CURRENT_USER.id, { theme: r.value });
      const icon = document.getElementById('themeIcon');
      if(icon) icon.className = r.value === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
      showToast('Theme updated', r.value === 'dark' ? 'Dark mode enabled' : 'Light mode enabled');
    });
  });

  profileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearFieldErrors(profileForm);
    const name = profileForm.name.value.trim();
    if(name.length < 2){ setFieldError(profileForm.name, 'Enter your name'); return; }
    const users = DB.getUsers();
    const u = users.find(u => u.id === CURRENT_USER.id);
    u.name = name;
    DB.saveUsers(users);
    DB.updateSettings(CURRENT_USER.id, { name });
    CURRENT_USER = u;
    renderSidebarUser();
    document.getElementById('settingsAvatar').textContent = initials(name);
    showToast('Profile updated');
  });

  initIncomeBudgetSettings();

  document.getElementById('exportDataBtn')?.addEventListener('click', () => {
    const data = DB.getUserData(CURRENT_USER.id);
    const rows = [['Month','Income','Budget','Date','Title','Category','Payment Method','Amount','Notes']];
    Object.entries(data.months).forEach(([mk,m]) => {
      if(m.expenses.length===0){ rows.push([mk, m.income, m.budget,'','','','','','']); return; }
      m.expenses.forEach(e => rows.push([mk, m.income, m.budget, e.date, e.title, e.category, e.paymentMethod, e.amount, e.notes||'']));
    });
    downloadCSV('all-expense-data.csv', rows);
    showToast('Data exported');
  });

  document.getElementById('resetDataBtn')?.addEventListener('click', () => {
    if(!confirmAction('This will permanently delete every expense you have logged. Continue?')) return;
    localStorage.setItem(`eas_data_${CURRENT_USER.id}`, JSON.stringify({ settings: DB.getSettings(CURRENT_USER.id), months:{} }));
    showToast('Data reset', 'All expenses have been cleared.');
    setTimeout(()=>window.location.href='dashboard.html', 600);
  });
}

function initIncomeBudgetSettings(){
  const key = currentMonthKey();
  const month = DB.getMonth(CURRENT_USER.id, key) || { income:'', budget:'' };
  const form = document.getElementById('budgetSettingsForm');
  if(!form) return;
  form.income.value = month.income || '';
  form.budget.value = month.budget || '';
  document.getElementById('budgetSettingsMonth').textContent = monthLabel(key);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const income = Number(form.income.value);
    const budget = Number(form.budget.value);
    let ok = true;
    if(!income || income<=0){ setFieldError(form.income,'Enter a valid income'); ok=false; }
    if(!budget || budget<=0){ setFieldError(form.budget,'Enter a valid budget'); ok=false; }
    if(!ok) return;
    DB.setIncomeBudget(CURRENT_USER.id, key, income, budget);
    showToast('Budget updated', `Saved for ${monthLabel(key)}.`);
  });
}
