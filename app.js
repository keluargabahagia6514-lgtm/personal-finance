// ===== Storage Helper =====
const Store = {
  get(key, def = []) {
    try { return JSON.parse(localStorage.getItem(key)) || def; }
    catch { return def; }
  },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
};

// ===== State =====
let transactions = Store.get('pf_transactions');
let savingsGoals = Store.get('pf_savings');
let categoryChart, monthlyChart, incomeVsExpenseChart;

// ===== Format Currency =====
function fmt(n) {
  return 'Rp ' + Number(n).toLocaleString('id-ID');
}

function fmtShort(n) {
  if (n >= 1e9) return 'Rp ' + (n / 1e9).toFixed(1) + 'M';
  if (n >= 1e6) return 'Rp ' + (n / 1e6).toFixed(1) + 'jt';
  if (n >= 1e3) return 'Rp ' + (n / 1e3).toFixed(0) + 'rb';
  return 'Rp ' + n;
}

// ===== Category Emojis =====
const catEmoji = {
  makanan: '🍔', transportasi: '🚗', belanja: '🛒', tagihan: '📄',
  hiburan: '🎮', kesehatan: '🏥', pendidikan: '📚', lainnya: '📦',
  gaji: '💼', freelance: '💻', investasi: '📈', bonus: '🎁', lainnya_masuk: '📦'
};
const catLabel = {
  makanan: 'Makanan', transportasi: 'Transportasi', belanja: 'Belanja', tagihan: 'Tagihan',
  hiburan: 'Hiburan', kesehatan: 'Kesehatan', pendidikan: 'Pendidikan', lainnya: 'Lainnya',
  gaji: 'Gaji', freelance: 'Freelance', investasi: 'Investasi', bonus: 'Bonus', lainnya_masuk: 'Lainnya'
};

// ===== Navigation =====
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const page = link.dataset.page;
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    link.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + page).classList.add('active');
    if (page === 'dashboard') refreshDashboard();
    if (page === 'savings') refreshSavings();
  });
});

// ===== Date Helper =====
function today() { return new Date().toISOString().split('T')[0]; }
function getMonthKey(dateStr) { return dateStr.substring(0, 7); }
function getMonthLabel(key) {
  const [y, m] = key.split('-');
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  return months[parseInt(m) - 1] + ' ' + y;
}

// ===== Set default date =====
document.getElementById('txDate').value = today();

// ===== Type change -> update categories =====
const txType = document.getElementById('txType');
const txCategory = document.getElementById('txCategory');

txType.addEventListener('change', () => {
  if (txType.value === 'income') {
    txCategory.value = 'gaji';
  } else {
    txCategory.value = 'makanan';
  }
});

// ===== Transaction Form =====
const txForm = document.getElementById('transactionForm');
txForm.addEventListener('submit', e => {
  e.preventDefault();
  const editId = document.getElementById('editId').value;
  const tx = {
    id: editId || Date.now().toString(),
    type: txType.value,
    amount: parseInt(document.getElementById('txAmount').value),
    date: document.getElementById('txDate').value,
    category: txCategory.value,
    note: document.getElementById('txNote').value || catLabel[txCategory.value]
  };

  if (editId) {
    const idx = transactions.findIndex(t => t.id === editId);
    if (idx !== -1) transactions[idx] = tx;
  } else {
    transactions.push(tx);
  }

  Store.set('pf_transactions', transactions);
  txForm.reset();
  document.getElementById('editId').value = '';
  document.getElementById('txDate').value = today();
  document.getElementById('formTitle').textContent = '➕ Tambah Transaksi';
  document.getElementById('submitBtn').textContent = '💾 Simpan';
  document.getElementById('cancelEditBtn').style.display = 'none';
  refreshTransactions();
  refreshDashboard();
});

document.getElementById('cancelEditBtn').addEventListener('click', () => {
  txForm.reset();
  document.getElementById('editId').value = '';
  document.getElementById('txDate').value = today();
  document.getElementById('formTitle').textContent = '➕ Tambah Transaksi';
  document.getElementById('submitBtn').textContent = '💾 Simpan';
  document.getElementById('cancelEditBtn').style.display = 'none';
});

// ===== Edit Transaction =====
function editTx(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;
  txType.value = tx.type;
  document.getElementById('txAmount').value = tx.amount;
  document.getElementById('txDate').value = tx.date;
  txCategory.value = tx.category;
  document.getElementById('txNote').value = tx.note;
  document.getElementById('editId').value = tx.id;
  document.getElementById('formTitle').textContent = '✏️ Edit Transaksi';
  document.getElementById('submitBtn').textContent = '💾 Update';
  document.getElementById('cancelEditBtn').style.display = 'inline-block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== Delete Transaction =====
function deleteTx(id) {
  if (!confirm('Hapus transaksi ini?')) return;
  transactions = transactions.filter(t => t.id !== id);
  Store.set('pf_transactions', transactions);
  refreshTransactions();
  refreshDashboard();
}

// ===== Filter & Render Transactions =====
function refreshTransactions() {
  const filterType = document.getElementById('filterType').value;
  const filterMonth = document.getElementById('filterMonth').value;
  const search = document.getElementById('searchTx').value.toLowerCase();

  let filtered = [...transactions];
  if (filterType !== 'all') filtered = filtered.filter(t => t.type === filterType);
  if (filterMonth !== 'all') filtered = filtered.filter(t => getMonthKey(t.date) === filterMonth);
  if (search) filtered = filtered.filter(t => t.note.toLowerCase().includes(search));

  filtered.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const tbody = document.getElementById('transactionBody');
  const empty = document.getElementById('emptyTx');

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtered.map(tx => `
    <tr>
      <td>${tx.date}</td>
      <td><span class="type-badge type-${tx.type}">${tx.type === 'income' ? '📈 Masuk' : '📉 Keluar'}</span></td>
      <td>${catEmoji[tx.category] || ''} ${catLabel[tx.category] || tx.category}</td>
      <td>${tx.note}</td>
      <td class="amount-${tx.type}">${tx.type === 'income' ? '+' : '-'}${fmt(tx.amount)}</td>
      <td class="actions-cell">
        <button class="btn-small btn-edit" onclick="editTx('${tx.id}')">✏️</button>
        <button class="btn-small btn-delete" onclick="deleteTx('${tx.id}')">🗑️</button>
      </td>
    </tr>
  `).join('');

  // Update month filter options
  const months = [...new Set(transactions.map(t => getMonthKey(t.date)))].sort().reverse();
  const monthSelect = document.getElementById('filterMonth');
  const currentVal = monthSelect.value;
  monthSelect.innerHTML = '<option value="all">Semua Bulan</option>' +
    months.map(m => `<option value="${m}" ${m === currentVal ? 'selected' : ''}>${getMonthLabel(m)}</option>`).join('');
}

document.getElementById('filterType').addEventListener('change', refreshTransactions);
document.getElementById('filterMonth').addEventListener('change', refreshTransactions);
document.getElementById('searchTx').addEventListener('input', refreshTransactions);

// ===== Dashboard =====
function refreshDashboard() {
  const now = new Date();
  const thisMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');

  const thisMonthTx = transactions.filter(t => getMonthKey(t.date) === thisMonth);
  const income = thisMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = thisMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const allIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const allExpense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savingsTotal = savingsGoals.reduce((s, g) => s + g.current, 0);

  document.getElementById('totalIncome').textContent = fmt(income);
  document.getElementById('totalExpense').textContent = fmt(expense);
  document.getElementById('totalBalance').textContent = fmt(allIncome - allExpense);
  document.getElementById('totalSavingsTarget').textContent = fmt(savingsTotal);

  renderCategoryChart(thisMonthTx);
  renderMonthlyChart();
  renderIncomeVsExpenseChart();
}

function renderCategoryChart(txs) {
  const expenses = txs.filter(t => t.type === 'expense');
  const cats = {};
  expenses.forEach(t => {
    cats[t.category] = (cats[t.category] || 0) + t.amount;
  });

  const labels = Object.keys(cats).map(c => (catEmoji[c] || '') + ' ' + (catLabel[c] || c));
  const data = Object.values(cats);
  const colors = ['#ef4444','#f97316','#eab308','#22c55e','#3b82f6','#8b5cf6','#ec4899','#6b7280'];

  if (categoryChart) categoryChart.destroy();
  const ctx = document.getElementById('categoryChart').getContext('2d');
  categoryChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors.slice(0, data.length), borderWidth: 0 }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom', labels: { color: '#9ca3af', padding: 12, font: { size: 12 } } }
      }
    }
  });
}

function renderMonthlyChart() {
  const months = [...new Set(transactions.map(t => getMonthKey(t.date)))].sort().slice(-6);
  const expensesByMonth = months.map(m =>
    transactions.filter(t => t.type === 'expense' && getMonthKey(t.date) === m).reduce((s, t) => s + t.amount, 0)
  );

  if (monthlyChart) monthlyChart.destroy();
  const ctx = document.getElementById('monthlyChart').getContext('2d');
  monthlyChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: months.map(getMonthLabel),
      datasets: [{
        label: 'Pengeluaran',
        data: expensesByMonth,
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239,68,68,0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: '#ef4444'
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: '#9ca3af' } } },
      scales: {
        y: { ticks: { color: '#9ca3af', callback: v => fmtShort(v) }, grid: { color: '#2a2d3a' } },
        x: { ticks: { color: '#9ca3af' }, grid: { display: false } }
      }
    }
  });
}

function renderIncomeVsExpenseChart() {
  const months = [...new Set(transactions.map(t => getMonthKey(t.date)))].sort().slice(-6);
  const incomeData = months.map(m =>
    transactions.filter(t => t.type === 'income' && getMonthKey(t.date) === m).reduce((s, t) => s + t.amount, 0)
  );
  const expenseData = months.map(m =>
    transactions.filter(t => t.type === 'expense' && getMonthKey(t.date) === m).reduce((s, t) => s + t.amount, 0)
  );

  if (incomeVsExpenseChart) incomeVsExpenseChart.destroy();
  const ctx = document.getElementById('incomeVsExpenseChart').getContext('2d');
  incomeVsExpenseChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months.map(getMonthLabel),
      datasets: [
        {
          label: 'Pemasukan',
          data: incomeData,
          backgroundColor: 'rgba(34,197,94,0.7)',
          borderRadius: 6
        },
        {
          label: 'Pengeluaran',
          data: expenseData,
          backgroundColor: 'rgba(239,68,68,0.7)',
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: '#9ca3af' } } },
      scales: {
        y: { ticks: { color: '#9ca3af', callback: v => fmtShort(v) }, grid: { color: '#2a2d3a' } },
        x: { ticks: { color: '#9ca3af' }, grid: { display: false } }
      }
    }
  });
}

// ===== Savings =====
const savingsForm = document.getElementById('savingsForm');
savingsForm.addEventListener('submit', e => {
  e.preventDefault();
  const editId = document.getElementById('editSavingsId').value;
  const goal = {
    id: editId || Date.now().toString(),
    name: document.getElementById('svName').value,
    target: parseInt(document.getElementById('svTarget').value),
    current: parseInt(document.getElementById('svCurrent').value) || 0,
    deadline: document.getElementById('svDeadline').value,
    emoji: document.getElementById('svEmoji').value || '🎯'
  };

  if (editId) {
    const idx = savingsGoals.findIndex(g => g.id === editId);
    if (idx !== -1) savingsGoals[idx] = goal;
  } else {
    savingsGoals.push(goal);
  }

  Store.set('pf_savings', savingsGoals);
  savingsForm.reset();
  document.getElementById('svEmoji').value = '🎯';
  document.getElementById('editSavingsId').value = '';
  document.getElementById('savingsFormTitle').textContent = '➕ Tambah Target';
  document.getElementById('savingsSubmitBtn').textContent = '💾 Simpan';
  document.getElementById('cancelSavingsEditBtn').style.display = 'none';
  refreshSavings();
});

document.getElementById('cancelSavingsEditBtn').addEventListener('click', () => {
  savingsForm.reset();
  document.getElementById('svEmoji').value = '🎯';
  document.getElementById('editSavingsId').value = '';
  document.getElementById('savingsFormTitle').textContent = '➕ Tambah Target';
  document.getElementById('savingsSubmitBtn').textContent = '💾 Simpan';
  document.getElementById('cancelSavingsEditBtn').style.display = 'none';
});

function refreshSavings() {
  const grid = document.getElementById('savingsGrid');
  const empty = document.getElementById('emptySavings');

  if (savingsGoals.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  grid.innerHTML = savingsGoals.map(g => {
    const pct = Math.min(100, Math.round((g.current / g.target) * 100));
    const deadlineText = g.deadline ? `📅 Deadline: ${g.deadline}` : '';
    return `
      <div class="savings-card">
        <div class="savings-header">
          <span class="savings-title">${g.name}</span>
          <span class="savings-emoji">${g.emoji}</span>
        </div>
        <div class="savings-amounts">
          <span class="savings-current">${fmt(g.current)}</span>
          <span class="savings-target">/ ${fmt(g.target)}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width: ${pct}%"></div>
        </div>
        <div class="savings-percentage">${pct}% tercapai</div>
        <div class="savings-deadline">${deadlineText}</div>
        <div class="savings-actions">
          <button class="btn-small btn-add" onclick="openAddSavings('${g.id}')">💰 Tambah</button>
          <button class="btn-small btn-edit" onclick="editSavings('${g.id}')">✏️ Edit</button>
          <button class="btn-small btn-delete" onclick="deleteSavings('${g.id}')">🗑️ Hapus</button>
        </div>
      </div>
    `;
  }).join('');
}

let currentSavingsId = null;
function openAddSavings(id) {
  currentSavingsId = id;
  const g = savingsGoals.find(s => s.id === id);
  document.getElementById('modalSavingsName').textContent = g.emoji + ' ' + g.name;
  document.getElementById('addSavingsAmount').value = '';
  document.getElementById('addToSavingsModal').classList.add('active');
}

document.getElementById('confirmAddSavings').addEventListener('click', () => {
  const amount = parseInt(document.getElementById('addSavingsAmount').value);
  if (!amount || amount <= 0) return;
  const g = savingsGoals.find(s => s.id === currentSavingsId);
  if (g) {
    g.current += amount;
    Store.set('pf_savings', savingsGoals);
    refreshSavings();
    refreshDashboard();
  }
  document.getElementById('addToSavingsModal').classList.remove('active');
});

document.getElementById('cancelAddSavings').addEventListener('click', () => {
  document.getElementById('addToSavingsModal').classList.remove('active');
});

function editSavings(id) {
  const g = savingsGoals.find(s => s.id === id);
  if (!g) return;
  document.getElementById('svName').value = g.name;
  document.getElementById('svTarget').value = g.target;
  document.getElementById('svCurrent').value = g.current;
  document.getElementById('svDeadline').value = g.deadline;
  document.getElementById('svEmoji').value = g.emoji;
  document.getElementById('editSavingsId').value = g.id;
  document.getElementById('savingsFormTitle').textContent = '✏️ Edit Target';
  document.getElementById('savingsSubmitBtn').textContent = '💾 Update';
  document.getElementById('cancelSavingsEditBtn').style.display = 'inline-block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function deleteSavings(id) {
  if (!confirm('Hapus target tabungan ini?')) return;
  savingsGoals = savingsGoals.filter(g => g.id !== id);
  Store.set('pf_savings', savingsGoals);
  refreshSavings();
  refreshDashboard();
}

// ===== AI Advice (Local Analysis) =====
document.getElementById('generateAdviceBtn').addEventListener('click', generateAdvice);

function generateAdvice() {
  const container = document.getElementById('adviceContainer');
  const now = new Date();
  const thisMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  const lastMonth = now.getMonth() === 0
    ? (now.getFullYear() - 1) + '-12'
    : now.getFullYear() + '-' + String(now.getMonth()).padStart(2, '0');

  const thisMonthTx = transactions.filter(t => getMonthKey(t.date) === thisMonth);
  const lastMonthTx = transactions.filter(t => getMonthKey(t.date) === lastMonth);

  const thisIncome = thisMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const thisExpense = thisMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const lastIncome = lastMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const lastExpense = lastMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  // Category breakdown
  const catTotals = {};
  thisMonthTx.filter(t => t.type === 'expense').forEach(t => {
    catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
  });

  const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  const totalCatExpense = Object.values(catTotals).reduce((s, v) => s + v, 0);

  // Spending trend
  const allMonths = [...new Set(transactions.map(t => getMonthKey(t.date)))].sort().slice(-6);
  const monthlyExpenses = allMonths.map(m =>
    transactions.filter(t => t.type === 'expense' && getMonthKey(t.date) === m).reduce((s, t) => s + t.amount, 0)
  );

  let html = '';

  // 1. Overview
  if (transactions.length === 0) {
    html = `<div class="advice-card"><h3>📭 Data Kosong</h3><p>Belum ada transaksi untuk dianalisis. Mulai catat pemasukan dan pengeluaran Anda untuk mendapatkan saran penghematan yang personal.</p></div>`;
    container.innerHTML = html;
    return;
  }

  // 1. Ringkasan
  const savingRate = thisIncome > 0 ? ((thisIncome - thisExpense) / thisIncome * 100).toFixed(1) : 0;
  const savingClass = savingRate >= 20 ? 'advice-positive' : savingRate >= 10 ? 'advice-highlight' : 'advice-warning';
  const savingEmoji = savingRate >= 20 ? '🎉' : savingRate >= 10 ? '👍' : '⚠️';

  html += `<div class="advice-section"><h2>📊 Ringkasan Bulan Ini</h2>`;
  html += `<div class="advice-card ${savingClass}">
    <h3>${savingEmoji} Tingkat Tabungan: ${savingRate}%</h3>
    <p>Pemasukan: <strong>${fmt(thisIncome)}</strong> | Pengeluaran: <strong>${fmt(thisExpense)}</strong><br>
    Sisa: <strong>${fmt(thisIncome - thisExpense)}</strong></p>
    ${savingRate >= 20 ? '<p>🌟 Luar biasa! Anda berhasil menabung lebih dari 20% pemasukan. Pertahankan!</p>' :
      savingRate >= 10 ? '<p>👍 Cukup baik, tapi coba tingkatkan ke 20% untuk keuangan yang lebih sehat.</p>' :
      '<p>⚠️ Tingkat tabungan Anda rendah. Coba kurangi pengeluaran non-esensial.</p>'}
  </div></div>`;

  // 2. Kategori terbesar
  html += `<div class="advice-section"><h2>🏷️ Analisis Pengeluaran per Kategori</h2>`;
  if (sortedCats.length > 0) {
    sortedCats.forEach(([cat, amount]) => {
      const pct = ((amount / totalCatExpense) * 100).toFixed(1);
      const emoji = catEmoji[cat] || '📦';
      const label = catLabel[cat] || cat;
      const isHigh = pct > 30;
      const cardClass = isHigh ? 'advice-warning' : '';

      let advice = '';
      if (cat === 'makanan' && pct > 25) {
        advice = '💡 Tip: Coba masak di rumah lebih sering. Meal prep bisa hemat 30-50% biaya makan!';
      } else if (cat === 'hiburan' && pct > 15) {
        advice = '💡 Tip: Cari hiburan gratis seperti olahraga outdoor, baca buku di perpustakaan, atau nonton film di rumah.';
      } else if (cat === 'belanja' && pct > 20) {
        advice = '💡 Tip: Terapkan aturan 24 jam — tunggu sehari sebelum beli barang non-esensial. Banyak keinginan yang hilang setelah ditunggu!';
      } else if (cat === 'transportasi' && pct > 20) {
        advice = '💡 Tip: Pertimbangkan transportasi umum, carpooling, atau bersepeda untuk perjalanan pendek.';
      } else if (cat === 'tagihan' && pct > 30) {
        advice = '💡 Tip: Review langganan Anda. Batalkan yang jarang dipakai dan cari paket yang lebih murah.';
      }

      html += `<div class="advice-card ${cardClass}">
        <h3>${emoji} ${label} — ${pct}% (${fmt(amount)})</h3>
        ${advice ? '<p>' + advice + '</p>' : '<p>Pengeluaran dalam batas wajar.</p>'}
      </div>`;
    });
  }
  html += '</div>';

  // 3. Trend
  if (monthlyExpenses.length >= 2) {
    const lastExp = monthlyExpenses[monthlyExpenses.length - 2];
    const currExp = monthlyExpenses[monthlyExpenses.length - 1];
    const trendPct = lastExp > 0 ? ((currExp - lastExp) / lastExp * 100).toFixed(1) : 0;
    const trendUp = currExp > lastExp;

    html += `<div class="advice-section"><h2>📈 Trend Pengeluaran</h2>`;
    html += `<div class="advice-card ${trendUp ? 'advice-warning' : 'advice-positive'}">
      <h3>${trendUp ? '📈' : '📉'} ${trendUp ? 'Naik' : 'Turun'} ${Math.abs(trendPct)}% dari bulan lalu</h3>
      <p>Bulan lalu: ${fmt(lastExp)} → Bulan ini: ${fmt(currExp)}</p>
      ${trendUp ?
        '<p>⚠️ Pengeluaran naik. Cek kategori mana yang meningkat dan cari yang bisa dipangkas.</p>' :
        '<p>🎉 Bagus! Pengeluaran Anda turun. Pertahankan kebiasaan baik ini!</p>'}
    </div></div>`;
  }

  // 4. Target tabungan
  if (savingsGoals.length > 0) {
    html += `<div class="advice-section"><h2>🎯 Progress Target Tabungan</h2>`;
    savingsGoals.forEach(g => {
      const pct = Math.round((g.current / g.target) * 100);
      const remaining = g.target - g.current;
      let advice = '';

      if (g.deadline) {
        const daysLeft = Math.ceil((new Date(g.deadline) - now) / (1000 * 60 * 60 * 24));
        if (daysLeft > 0 && remaining > 0) {
          const dailyNeeded = Math.ceil(remaining / daysLeft);
          const monthlyNeeded = Math.ceil(remaining / Math.max(1, Math.floor(daysLeft / 30)));
          advice = `📅 Sisa ${daysLeft} hari. Perlu tabung ~${fmt(monthlyNeeded)}/bulan atau ~${fmt(dailyNeeded)}/hari.`;
        } else if (remaining <= 0) {
          advice = '🎉 Target tercapai! Selamat!';
        }
      }

      html += `<div class="advice-card ${pct >= 80 ? 'advice-positive' : pct >= 40 ? '' : 'advice-highlight'}">
        <h3>${g.emoji} ${g.name} — ${pct}%</h3>
        <p>Terkumpul ${fmt(g.current)} dari ${fmt(g.target)} (sisa ${fmt(remaining)})</p>
        ${advice ? '<p>' + advice + '</p>' : ''}
      </div>`;
    });
    html += '</div>';
  }

  // 5. Saran umum
  html += `<div class="advice-section"><h2>💡 Tips Umum Penghematan</h2>`;
  const tips = [
    '🏦 Terapkan aturan 50/30/20: 50% kebutuhan, 30% keinginan, 20% tabungan.',
    '📱 Review langganan bulanan — batalkan yang tidak terpakai.',
    '🛒 Buat daftar belanja sebelum ke toko dan patuhi daftar tersebut.',
    '☕ Kurangi jajan kecil harian — kopi Rp25rb/hari = Rp750rb/bulan!',
    '📊 Review pengeluaran setiap minggu, jangan tunggu akhir bulan.',
    '🎯 Punya target tabungan spesifik membuat menabung lebih termotivasi.',
    '💳 Hindari cicilan barang konsumsi — beli saat sudah punya uangnya.',
    '🍱 Bawa bekal dari rumah minimal 3x seminggu untuk hemat makan.'
  ];
  // Pick 3 random tips
  const shuffled = tips.sort(() => Math.random() - 0.5).slice(0, 3);
  shuffled.forEach(tip => {
    html += `<div class="advice-card"><p>${tip}</p></div>`;
  });
  html += '</div>';

  container.innerHTML = html;
}

// ===== Export CSV =====
document.getElementById('exportBtn').addEventListener('click', () => {
  if (transactions.length === 0) { alert('Tidak ada data untuk di-export.'); return; }
  const header = 'Tanggal,Tipe,Kategori,Keterangan,Jumlah\n';
  const rows = transactions.map(t =>
    `${t.date},${t.type},${t.category},"${t.note}",${t.amount}`
  ).join('\n');
  const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `keuanganku_${today()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

// ===== Import CSV =====
document.getElementById('importBtn').addEventListener('click', () => {
  document.getElementById('importFile').click();
});

document.getElementById('importFile').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const lines = ev.target.result.split('\n').filter(l => l.trim());
    // Skip header
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].match(/(".*?"|[^,]+)/g);
      if (!parts || parts.length < 5) continue;
      transactions.push({
        id: Date.now().toString() + i,
        date: parts[0].trim(),
        type: parts[1].trim(),
        category: parts[2].trim(),
        note: parts[3].replace(/^"|"$/g, '').trim(),
        amount: parseInt(parts[4].trim()) || 0
      });
    }
    Store.set('pf_transactions', transactions);
    refreshTransactions();
    refreshDashboard();
    alert('Import berhasil! ' + (lines.length - 1) + ' transaksi ditambahkan.');
  };
  reader.readAsText(file);
  e.target.value = '';
});

// ===== Initial Render =====
refreshTransactions();
refreshSavings();
refreshDashboard();
