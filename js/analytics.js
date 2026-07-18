/* ============================================================
   analytics.js
   ============================================================ */

let anaViewMonth = currentMonthKey();
let charts = {};

function initAnalyticsPage(){
  populateAnaMonthSelect();
  renderAllAnalytics();
}

function populateAnaMonthSelect(){
  const sel = document.getElementById('anaMonthSelect');
  if(!sel) return;
  const keys = new Set(DB.getAllMonthKeys(CURRENT_USER.id));
  keys.add(currentMonthKey());
  const sorted = [...keys].sort().reverse();
  sel.innerHTML = sorted.map(k => `<option value="${k}">${monthLabel(k)}</option>`).join('');
  sel.value = anaViewMonth;
  sel.addEventListener('change', () => { anaViewMonth = sel.value; renderAllAnalytics(); });
}

function destroyChart(key){ if(charts[key]){ charts[key].destroy(); delete charts[key]; } }
function cssv(name){ return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

function renderAllAnalytics(){
  const month = DB.getMonth(CURRENT_USER.id, anaViewMonth) || { income:0, budget:0, expenses:[] };
  const expenses = month.expenses || [];
  const empty = expenses.length === 0;
  document.getElementById('anaEmptyState').style.display = empty ? 'block' : 'none';
  document.getElementById('anaChartsGrid').style.display = empty ? 'none' : 'grid';
  if(empty) return;

  renderCategoryPie(expenses);
  renderWeeklyBar(expenses, anaViewMonth);
  renderMonthlyTrendLine();
  renderIncomeVsExpense();
  renderBudgetUsageGauge(month);
  renderTopCategoriesBar(expenses);
}

function renderCategoryPie(expenses){
  const byCat = {};
  expenses.forEach(e => byCat[e.category] = (byCat[e.category]||0)+Number(e.amount));
  const entries = Object.entries(byCat).sort((a,b)=>b[1]-a[1]);
  destroyChart('pie');
  charts.pie = new Chart(document.getElementById('anaPieChart'), {
    type:'pie',
    data:{ labels:entries.map(e=>e[0]), datasets:[{ data:entries.map(e=>e[1]), backgroundColor:entries.map(e=>cssv(catMeta(e[0]).color)), borderWidth:2, borderColor:cssv('--surface') }] },
    options:{ plugins:{ legend:{ position:'bottom', labels:{ boxWidth:10, usePointStyle:true, font:{size:11} } } }, animation:{ duration:900 } }
  });
}

function renderWeeklyBar(expenses, monthKey){
  const totalDays = daysInMonth(monthKey);
  const weekBuckets = [0,0,0,0,0];
  expenses.forEach(e => {
    const day = new Date(e.date).getDate();
    const w = Math.min(4, Math.floor((day-1)/7));
    weekBuckets[w] += Number(e.amount);
  });
  const weeksUsed = Math.ceil(totalDays/7);
  destroyChart('bar');
  charts.bar = new Chart(document.getElementById('anaBarChart'), {
    type:'bar',
    data:{ labels: weekBuckets.slice(0,weeksUsed).map((_,i)=>`Week ${i+1}`), datasets:[{ label:'Spending', data: weekBuckets.slice(0,weeksUsed), backgroundColor: cssv('--accent'), borderRadius:8, maxBarThickness:46 }] },
    options:{ plugins:{ legend:{ display:false } }, scales:{ y:{ ticks:{ callback:v=>formatCurrency(v) }, grid:{ color:cssv('--border-soft') } }, x:{ grid:{ display:false } } }, animation:{ duration:800 } }
  });
}

function renderMonthlyTrendLine(){
  const months = [];
  for(let i=5;i>=0;i--) months.push(shiftMonthKey(anaViewMonth, -i));
  const data = months.map(k => { const m = DB.getMonth(CURRENT_USER.id,k); return m ? m.expenses.reduce((s,e)=>s+Number(e.amount),0) : 0; });
  destroyChart('trend');
  charts.trend = new Chart(document.getElementById('anaTrendChart'), {
    type:'line',
    data:{ labels: months.map(monthShortLabel), datasets:[{ label:'Expenses', data, borderColor:cssv('--primary'), backgroundColor:'rgba(23,166,115,.12)', fill:true, tension:.4, pointRadius:3 }] },
    options:{ plugins:{ legend:{ display:false } }, scales:{ y:{ ticks:{ callback:v=>formatCurrency(v) }, grid:{ color:cssv('--border-soft') } }, x:{ grid:{ display:false } } }, animation:{ duration:800 } }
  });
}

function renderIncomeVsExpense(){
  const months = [];
  for(let i=5;i>=0;i--) months.push(shiftMonthKey(anaViewMonth, -i));
  const income = months.map(k => (DB.getMonth(CURRENT_USER.id,k)?.income)||0);
  const expense = months.map(k => { const m = DB.getMonth(CURRENT_USER.id,k); return m ? m.expenses.reduce((s,e)=>s+Number(e.amount),0) : 0; });
  destroyChart('ie');
  charts.ie = new Chart(document.getElementById('anaIncomeExpenseChart'), {
    type:'bar',
    data:{ labels: months.map(monthShortLabel), datasets:[
      { label:'Income', data:income, backgroundColor: cssv('--primary'), borderRadius:6, maxBarThickness:20 },
      { label:'Expense', data:expense, backgroundColor: cssv('--danger'), borderRadius:6, maxBarThickness:20 }
    ]},
    options:{ plugins:{ legend:{ position:'bottom', labels:{boxWidth:10, usePointStyle:true, font:{size:11}} } }, scales:{ y:{ ticks:{ callback:v=>formatCurrency(v) }, grid:{ color:cssv('--border-soft') } }, x:{ grid:{ display:false } } }, animation:{ duration:800 } }
  });
}

function renderBudgetUsageGauge(month){
  const spent = month.expenses.reduce((s,e)=>s+Number(e.amount),0);
  const remaining = Math.max(0, month.budget - spent);
  const over = Math.max(0, spent - month.budget);
  destroyChart('gauge');
  const data = over > 0 ? [month.budget, over] : [spent, remaining];
  const labels = over > 0 ? ['Budget used','Over budget'] : ['Spent','Remaining'];
  const colors = over > 0 ? [cssv('--warning'), cssv('--danger')] : [cssv('--primary'), cssv('--border')];
  charts.gauge = new Chart(document.getElementById('anaGaugeChart'), {
    type:'doughnut',
    data:{ labels, datasets:[{ data, backgroundColor:colors, borderWidth:0 }] },
    options:{ cutout:'72%', circumference:180, rotation:270, plugins:{ legend:{ position:'bottom', labels:{boxWidth:10, usePointStyle:true, font:{size:11}} } }, animation:{ duration:800 } }
  });
  const pct = month.budget ? Math.min(999,((spent/month.budget)*100)) : 0;
  document.getElementById('gaugeCenterLabel').textContent = pct.toFixed(0) + '%';
}

function renderTopCategoriesBar(expenses){
  const byCat = {};
  expenses.forEach(e => byCat[e.category] = (byCat[e.category]||0)+Number(e.amount));
  const entries = Object.entries(byCat).sort((a,b)=>b[1]-a[1]).slice(0,6);
  destroyChart('topcat');
  charts.topcat = new Chart(document.getElementById('anaTopCatChart'), {
    type:'bar',
    data:{ labels: entries.map(e=>e[0]), datasets:[{ data: entries.map(e=>e[1]), backgroundColor: entries.map(e=>cssv(catMeta(e[0]).color)), borderRadius:8, maxBarThickness:26 }] },
    options:{ indexAxis:'y', plugins:{ legend:{ display:false } }, scales:{ x:{ ticks:{ callback:v=>formatCurrency(v) }, grid:{ color:cssv('--border-soft') } }, y:{ grid:{ display:false } } }, animation:{ duration:800 } }
  });
}
