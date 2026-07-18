/* ============================================================
   report.js
   ============================================================ */

let repViewMonth = currentMonthKey();

function initReportPage(){
  populateRepMonthSelect();
  renderReport();
  document.getElementById('printReportBtn')?.addEventListener('click', () => window.print());
  document.getElementById('exportCsvBtn')?.addEventListener('click', exportReportCsv);
}

function populateRepMonthSelect(){
  const sel = document.getElementById('repMonthSelect');
  if(!sel) return;
  const keys = new Set(DB.getAllMonthKeys(CURRENT_USER.id));
  keys.add(currentMonthKey());
  const sorted = [...keys].sort().reverse();
  sel.innerHTML = sorted.map(k => `<option value="${k}">${monthLabel(k)}</option>`).join('');
  sel.value = repViewMonth;
  sel.addEventListener('change', () => { repViewMonth = sel.value; renderReport(); });
}

function renderReport(){
  const month = DB.getMonth(CURRENT_USER.id, repViewMonth) || { income:0, budget:0, expenses:[] };
  const expenses = month.expenses || [];
  const empty = expenses.length === 0;
  document.getElementById('repEmptyState').style.display = empty ? 'block' : 'none';
  document.getElementById('repContent').style.display = empty ? 'none' : 'block';
  document.getElementById('repMonthTitle').textContent = monthLabel(repViewMonth);
  if(empty) return;

  const totalExpense = expenses.reduce((s,e)=>s+Number(e.amount),0);
  const savings = month.income - totalExpense;
  const remainingBudget = month.budget - totalExpense;
  const day = currentDayInMonth(repViewMonth);
  const avgDaily = totalExpense/day;
  const pctOfIncome = month.income ? (totalExpense/month.income)*100 : 0;

  const byCat = {};
  expenses.forEach(e => byCat[e.category] = (byCat[e.category]||0)+Number(e.amount));
  const topCat = Object.entries(byCat).sort((a,b)=>b[1]-a[1])[0];
  const sortedByAmt = [...expenses].sort((a,b)=>Number(b.amount)-Number(a.amount));
  const highest = sortedByAmt[0];
  const lowest = sortedByAmt[sortedByAmt.length-1];

  const rows = [
    ['Monthly income', formatCurrency(month.income)],
    ['Total expenses', formatCurrency(totalExpense)],
    ['Savings', formatCurrency(savings)],
    ['Remaining budget', formatCurrency(remainingBudget)],
    ['Most expensive category', topCat ? `${topCat[0]} (${formatCurrency(topCat[1])})` : '—'],
    ['Highest expense', highest ? `${highest.title} (${formatCurrency(highest.amount)})` : '—'],
    ['Lowest expense', lowest ? `${lowest.title} (${formatCurrency(lowest.amount)})` : '—'],
    ['Number of transactions', expenses.length],
    ['Daily average spending', formatCurrency(avgDaily)],
    ['Percentage of income spent', pctOfIncome.toFixed(1) + '%'],
  ];

  document.getElementById('repGrid').innerHTML = rows.map(([label,val]) => `
    <div class="card">
      <div class="label" style="color:var(--text-muted);font-size:.78rem;margin-bottom:6px">${label}</div>
      <div class="value num" style="font-size:1.3rem;font-weight:700">${val}</div>
    </div>
  `).join('');

  document.getElementById('repCatBreakdown').innerHTML = Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([cat,val]) => `
    <div class="txn-mini">
      <div class="txn-icon" style="--cat-color:${catColorVar(cat)}"><i class="fa-solid ${catMeta(cat).icon}"></i></div>
      <div class="txn-info"><strong>${cat}</strong><span>${((val/totalExpense)*100).toFixed(1)}% of total spending</span></div>
      <div class="txn-amt" style="color:var(--text)">${formatCurrency(val)}</div>
    </div>
  `).join('');
}

function exportReportCsv(){
  const month = DB.getMonth(CURRENT_USER.id, repViewMonth);
  if(!month || month.expenses.length===0){ showToast('Nothing to export', 'Add some expenses first.', 'warning'); return; }
  const rows = [['Date','Title','Category','Payment Method','Amount','Notes']];
  month.expenses.forEach(e => rows.push([e.date, e.title, e.category, e.paymentMethod, e.amount, e.notes||'']));
  downloadCSV(`expense-report-${repViewMonth}.csv`, rows);
  showToast('CSV exported', `${month.expenses.length} transactions exported.`);
}
