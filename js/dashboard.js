/* ============================================================
   dashboard.js
   ============================================================ */

let dashViewMonth = currentMonthKey();
let dashPieChart = null;
let dashTrendChart = null;

function onIncomeBudgetSaved(){ renderDashboard(); }

function initDashboardPage(){
  renderTopBudgetBanner('budgetBannerZone');
  renderBudgetNotifications();
  populateMonthSwitcher();
  renderDashboard();

  document.getElementById('mPrev')?.addEventListener('click', () => stepMonth(-1));
  document.getElementById('mNext')?.addEventListener('click', () => stepMonth(1));
  document.getElementById('mSelect')?.addEventListener('change', (e) => {
    dashViewMonth = e.target.value;
    renderDashboard();
  });
}

function populateMonthSwitcher(){
  const sel = document.getElementById('mSelect');
  if(!sel) return;
  const keys = new Set(DB.getAllMonthKeys(CURRENT_USER.id));
  keys.add(currentMonthKey());
  const sorted = [...keys].sort().reverse();
  sel.innerHTML = sorted.map(k => `<option value="${k}" ${k===dashViewMonth?'selected':''}>${monthLabel(k)}</option>`).join('');
}
function stepMonth(delta){
  dashViewMonth = shiftMonthKey(dashViewMonth, delta);
  const sel = document.getElementById('mSelect');
  if(sel && ![...sel.options].some(o=>o.value===dashViewMonth)){
    const opt = document.createElement('option');
    opt.value = dashViewMonth; opt.textContent = monthLabel(dashViewMonth);
    sel.appendChild(opt);
  }
  if(sel) sel.value = dashViewMonth;
  renderDashboard();
}

function computeStats(monthKey){
  const month = DB.getMonth(CURRENT_USER.id, monthKey) || { income:0, budget:0, expenses:[] };
  const expenses = month.expenses || [];
  const totalExpense = expenses.reduce((s,e)=>s+Number(e.amount),0);
  const balance = Number(month.income) - totalExpense;
  const savings = Number(month.income) - totalExpense;
  const budgetRemaining = Number(month.budget) - totalExpense;
  const day = currentDayInMonth(monthKey);
  const avgDaily = day > 0 ? totalExpense / day : 0;
  const highest = expenses.reduce((max,e)=> Number(e.amount) > (max?.amount||0) ? e : max, null);

  const byCategory = {};
  expenses.forEach(e => { byCategory[e.category] = (byCategory[e.category]||0) + Number(e.amount); });
  const topCategory = Object.entries(byCategory).sort((a,b)=>b[1]-a[1])[0];

  return {
    month, expenses, totalExpense, balance, savings, budgetRemaining, avgDaily,
    highest, byCategory, topCategory, transactionCount: expenses.length
  };
}

function renderDashboard(){
  const s = computeStats(dashViewMonth);
  const label = document.getElementById('dashMonthLabel');
  if(label) label.textContent = monthLabel(dashViewMonth);
  const label2 = document.getElementById('dashMonthLabel2');
  if(label2) label2.textContent = monthLabel(dashViewMonth);

  /* hero */
  document.getElementById('heroBalance').textContent = formatCurrency(s.balance);
  document.getElementById('heroIncome').textContent = formatCurrency(s.month.income);
  document.getElementById('heroExpense').textContent = formatCurrency(s.totalExpense);
  document.getElementById('heroSavings').textContent = formatCurrency(s.savings);

  const pct = s.month.budget ? Math.min(100, (s.totalExpense / s.month.budget) * 100) : 0;
  const circumference = 2 * Math.PI * 60;
  const offset = circumference - (pct/100) * circumference;
  const ring = document.getElementById('ringFg');
  if(ring){
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = offset;
    ring.style.stroke = pct >= 100 ? 'var(--danger)' : pct >= 80 ? 'var(--warning)' : 'var(--primary)';
  }
  const ringPct = document.getElementById('ringPct');
  if(ringPct) ringPct.textContent = (s.month.budget ? pct.toFixed(0) : 0) + '%';

  /* stat cards */
  setStat('statBudgetRemaining', formatCurrency(s.budgetRemaining));
  setStat('statTransactions', s.transactionCount);
  setStat('statHighest', s.highest ? formatCurrency(s.highest.amount) : '—');
  setStat('statTopCategory', s.topCategory ? s.topCategory[0] : '—');
  setStat('statAvgDaily', formatCurrency(s.avgDaily));
  setStat('statSavings', formatCurrency(s.savings));

  /* budget track */
  const track = document.getElementById('budgetTrackFill');
  if(track){
    track.style.width = Math.min(100,pct) + '%';
    track.className = 'progress-bar-fill ' + (pct>=100?'danger':pct>=80?'warn':'');
  }
  const trackRow = document.getElementById('budgetTrackRow');
  if(trackRow) trackRow.innerHTML = `<span>Spent <strong>${formatCurrency(s.totalExpense)}</strong></span><span>Budget <strong>${formatCurrency(s.month.budget)}</strong></span>`;

  renderCategoryChart(s.byCategory);
  renderTrendChart();
  renderRecentTransactions(s.expenses);
  renderEmptyOrContent(s.expenses.length);
}

function setStat(id, val){ const el = document.getElementById(id); if(el) el.textContent = val; }

function renderEmptyOrContent(count){
  const empty = document.getElementById('dashEmptyState');
  const content = document.getElementById('dashHasData');
  if(!empty || !content) return;
  empty.style.display = count === 0 ? 'block' : 'none';
  content.style.display = count === 0 ? 'none' : 'block';
}

function renderCategoryChart(byCategory){
  const canvas = document.getElementById('categoryPieChart');
  const legendEl = document.getElementById('categoryLegend');
  if(!canvas) return;
  const entries = Object.entries(byCategory).sort((a,b)=>b[1]-a[1]);
  const labels = entries.map(e=>e[0]);
  const values = entries.map(e=>e[1]);
  const colors = entries.map(e => getComputedStyle(document.documentElement).getPropertyValue(catMeta(e[0]).color).trim());

  if(dashPieChart) dashPieChart.destroy();
  if(entries.length === 0){
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
    if(legendEl) legendEl.innerHTML = '';
    return;
  }
  dashPieChart = new Chart(canvas, {
    type:'doughnut',
    data:{ labels, datasets:[{ data:values, backgroundColor:colors, borderWidth:0, hoverOffset:8 }] },
    options:{
      cutout:'68%',
      plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label: (ctx) => ` ${ctx.label}: ${formatCurrency(ctx.raw)}` } } },
      animation:{ animateScale:true, duration:800 }
    }
  });
  if(legendEl){
    const total = values.reduce((a,b)=>a+b,0);
    legendEl.innerHTML = entries.slice(0,6).map(([cat,val],i) => `
      <li><span class="sw" style="background:${colors[i]}"></span>${cat} <span style="color:var(--text-faint)">(${((val/total)*100).toFixed(0)}%)</span><span class="lg-amt">${formatCurrency(val)}</span></li>
    `).join('');
  }
}

function renderTrendChart(){
  const canvas = document.getElementById('trendChart');
  if(!canvas) return;
  const months = [];
  let cursor = dashViewMonth;
  for(let i=5;i>=0;i--) months.push(shiftMonthKey(dashViewMonth, -i));
  const incomeData = months.map(k => (DB.getMonth(CURRENT_USER.id,k)?.income)||0);
  const expenseData = months.map(k => {
    const m = DB.getMonth(CURRENT_USER.id,k);
    return m ? m.expenses.reduce((s,e)=>s+Number(e.amount),0) : 0;
  });

  if(dashTrendChart) dashTrendChart.destroy();
  dashTrendChart = new Chart(canvas, {
    type:'line',
    data:{
      labels: months.map(monthShortLabel),
      datasets:[
        { label:'Income', data:incomeData, borderColor:getCSS('--primary'), backgroundColor:'transparent', tension:.4, pointRadius:3 },
        { label:'Expense', data:expenseData, borderColor:getCSS('--danger'), backgroundColor:'transparent', tension:.4, pointRadius:3 }
      ]
    },
    options:{
      plugins:{ legend:{ position:'bottom', labels:{ boxWidth:10, usePointStyle:true } } },
      scales:{ y:{ ticks:{ callback:(v)=>formatCurrency(v) }, grid:{ color:getCSS('--border-soft') } }, x:{ grid:{ display:false } } },
      animation:{ duration:800 }
    }
  });
}
function getCSS(varName){ return getComputedStyle(document.documentElement).getPropertyValue(varName).trim(); }

function renderRecentTransactions(expenses){
  const el = document.getElementById('recentTxnList');
  if(!el) return;
  const sorted = [...expenses].sort((a,b)=> new Date(b.date)-new Date(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0,6);
  if(sorted.length===0){ el.innerHTML = `<div class="empty-state"><i class="fa-solid fa-receipt"></i><h4>No transactions yet</h4><p>Expenses you add will show up here.</p></div>`; return; }
  el.innerHTML = sorted.map(e => `
    <div class="txn-mini">
      <div class="txn-icon" style="--cat-color:${catColorVar(e.category)}"><i class="fa-solid ${catMeta(e.category).icon}"></i></div>
      <div class="txn-info"><strong>${escapeHtml(e.title)}</strong><span>${e.category} · ${formatDateShort(e.date)}</span></div>
      <div class="txn-amt">-${formatCurrency(e.amount)}</div>
    </div>
  `).join('');
}
function escapeHtml(s){ const d=document.createElement('div'); d.textContent=s; return d.innerHTML; }
