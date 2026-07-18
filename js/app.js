/* ============================================================
   app.js - runs on every protected page (dashboard, add-expense,
   history, analytics, report, settings). Handles the shared
   shell: sidebar, topbar, theme, income/budget gate, shortcuts.
   ============================================================ */

let CURRENT_USER = null;

function initShell(pageTitle, pageSub){
  CURRENT_USER = requireAuth();
  if(!CURRENT_USER) return;

  applyTheme();
  renderSidebarUser();
  highlightActiveNav();
  bindShellEvents();

  const titleEl = document.getElementById('topbarTitle');
  const subEl = document.getElementById('topbarSub');
  if(titleEl) titleEl.textContent = pageTitle || '';
  if(subEl) subEl.textContent = pageSub || '';

  checkIncomeBudgetGate();
  hideLoadingScreen();
}

function hideLoadingScreen(){
  const ls = document.getElementById('loadingScreen');
  if(!ls) return;
  setTimeout(() => ls.classList.add('hide'), 350);
}

function applyTheme(){
  const settings = DB.getSettings(CURRENT_USER.id) || {};
  const theme = settings.theme || 'light';
  document.documentElement.setAttribute('data-theme', theme);
  const icon = document.getElementById('themeIcon');
  if(icon) icon.className = theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
}
function toggleTheme(){
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  DB.updateSettings(CURRENT_USER.id, { theme: next });
  const icon = document.getElementById('themeIcon');
  if(icon) icon.className = next === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
}

function renderSidebarUser(){
  const nameEl = document.getElementById('sidebarUserName');
  const emailEl = document.getElementById('sidebarUserEmail');
  const avatarEl = document.getElementById('sidebarAvatar');
  if(nameEl) nameEl.textContent = CURRENT_USER.name;
  if(emailEl) emailEl.textContent = CURRENT_USER.email;
  if(avatarEl) avatarEl.textContent = initials(CURRENT_USER.name);
}

function highlightActiveNav(){
  const page = window.location.pathname.split('/').pop() || 'dashboard.html';
  document.querySelectorAll('.sidebar-nav a[data-page]').forEach(a => {
    a.classList.toggle('active', a.dataset.page === page);
  });
}

function bindShellEvents(){
  document.getElementById('sidebarToggle')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.toggle('collapsed');
  });
  document.getElementById('topbarMenuBtn')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.toggle('mobile-open');
  });
  document.getElementById('themeToggleBtn')?.addEventListener('click', toggleTheme);
  document.getElementById('logoutBtn')?.addEventListener('click', logout);

  const userMenuTrigger = document.getElementById('sidebarUser');
  const userMenu = document.getElementById('sidebarUserMenu');
  if(userMenuTrigger && userMenu){
    userMenuTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      userMenu.classList.toggle('open');
    });
    document.addEventListener('click', () => userMenu.classList.remove('open'));
  }

  const notifBtn = document.getElementById('notifBtn');
  const notifMenu = document.getElementById('notifMenu');
  if(notifBtn && notifMenu){
    notifBtn.addEventListener('click', (e) => { e.stopPropagation(); notifMenu.classList.toggle('open'); });
    document.addEventListener('click', () => notifMenu.classList.remove('open'));
  }

  /* keyboard shortcuts: "n" add expense, "/" focus search, "g d" dashboard */
  document.addEventListener('keydown', (e) => {
    if(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if(e.key === 'n'){ window.location.href = 'add-expense.html'; }
    if(e.key === '/'){ e.preventDefault(); document.getElementById('globalSearch')?.focus(); }
  });
}

/* ---------------- Income / Budget gate ----------------
   If the current month has no income set yet, prompt the user
   immediately (per spec: "after first login every month"). */
function checkIncomeBudgetGate(){
  const key = currentMonthKey();
  const month = DB.getMonth(CURRENT_USER.id, key);
  if(!month || !month.setAt){
    openModal('incomeBudgetModal');
    const label = document.getElementById('ibmMonthLabel');
    if(label) label.textContent = monthLabel(key);
  }
}
function submitIncomeBudget(form){
  clearFieldErrors(form);
  const income = Number(form.income.value);
  const budget = Number(form.budget.value);
  let ok = true;
  if(!income || income <= 0){ setFieldError(form.income, 'Enter your monthly income'); ok = false; }
  if(!budget || budget <= 0){ setFieldError(form.budget, 'Enter your monthly budget'); ok = false; }
  if(ok && budget > income){ setFieldError(form.budget, 'Budget should not exceed income'); ok = false; }
  if(!ok) return;

  DB.setIncomeBudget(CURRENT_USER.id, currentMonthKey(), income, budget);
  closeModal('incomeBudgetModal');
  showToast('All set', `Income and budget saved for ${monthLabel(currentMonthKey())}.`);
  if(typeof onIncomeBudgetSaved === 'function') onIncomeBudgetSaved();
}

/* renders the notification bell/dropdown content based on budget usage */
function renderBudgetNotifications(){
  const dot = document.querySelector('#notifBtn .dot');
  const menu = document.getElementById('notifMenu');
  if(!menu) return;
  const key = currentMonthKey();
  const month = DB.getMonth(CURRENT_USER.id, key);
  if(!month || !month.budget){ menu.innerHTML = `<div style="padding:14px;font-size:.82rem;color:var(--text-muted)">No alerts yet.</div>`; if(dot) dot.style.display='none'; return; }
  const spent = month.expenses.reduce((s,e)=>s+Number(e.amount),0);
  const pct = month.budget ? (spent / month.budget) * 100 : 0;
  let html = '';
  if(pct >= 100){
    html += `<div style="padding:12px;font-size:.82rem"><strong style="color:var(--danger)"><i class="fa-solid fa-triangle-exclamation"></i> Budget exceeded</strong><p style="color:var(--text-muted);margin-top:4px">You've used ${pct.toFixed(0)}% of your ${monthShortLabel(key)} budget.</p></div>`;
  } else if(pct >= 80){
    html += `<div style="padding:12px;font-size:.82rem"><strong style="color:var(--warning)"><i class="fa-solid fa-circle-exclamation"></i> Approaching limit</strong><p style="color:var(--text-muted);margin-top:4px">You've used ${pct.toFixed(0)}% of your ${monthShortLabel(key)} budget.</p></div>`;
  }
  if(!html) html = `<div style="padding:14px;font-size:.82rem;color:var(--text-muted)">You're within budget. Nice work!</div>`;
  menu.innerHTML = html;
  if(dot) dot.style.display = pct >= 80 ? 'block' : 'none';
}

function renderTopBudgetBanner(containerId){
  const el = document.getElementById(containerId);
  if(!el) return;
  const key = currentMonthKey();
  const month = DB.getMonth(CURRENT_USER.id, key);
  if(!month || !month.budget) { el.innerHTML=''; return; }
  const spent = month.expenses.reduce((s,e)=>s+Number(e.amount),0);
  const pct = (spent / month.budget) * 100;
  if(pct >= 100){
    el.innerHTML = `<div class="notif-banner danger anim-fade-in"><i class="fa-solid fa-circle-exclamation"></i><div><strong>You have exceeded your monthly budget.</strong> You've spent ${formatCurrency(spent)} of ${formatCurrency(month.budget)}.</div></div>`;
  } else if(pct >= 80){
    el.innerHTML = `<div class="notif-banner warning anim-fade-in"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>You have used ${pct.toFixed(0)}% of your monthly budget.</strong> ${formatCurrency(month.budget-spent)} remaining.</div></div>`;
  } else {
    el.innerHTML = '';
  }
}
