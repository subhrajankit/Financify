import { useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import ChartWrapper from '../components/ChartWrapper';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function Dashboard() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [active, setActive] = useState('overview');
  const [budgets, setBudgets] = useState([]);
  const [goals, setGoals] = useState([]);
  const [wallet, setWallet] = useState([]);
  const [subs, setSubs] = useState([]);

  const [budgetForm, setBudgetForm] = useState({ month: '', income: '', expenses: '' });
  const [goalForm, setGoalForm] = useState({ title: '', targetAmount: '', savedAmount: '' });
  const [txForm, setTxForm] = useState({ name: '', amount: '', category: '', mode: 'cash', date: '' });
  const [subForm, setSubForm] = useState({ name: '', amount: '', repeat: 'Monthly', date: '' });

  async function loadAll() {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const [bRes, gRes] = await Promise.all([
        api.get('/budgets', { headers: { Authorization: `Bearer ${token}` } }),
        api.get('/goals', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      setBudgets(bRes.data || []);
      setGoals(gRes.data || []);
    } catch (err) {
      console.error('loadAll failed', err);
      setBudgets([]);
      setGoals([]);
    }
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  async function reloadWallet() {
    const token = localStorage.getItem('token');
    if (!token) { setWallet([]); return; }
    try {
      const res = await api.get('/transactions', { headers: { Authorization: `Bearer ${token}` } });
      const items = res.data || [];
      console.log('Loaded transactions from backend:', items.length, 'transactions');
      // Ensure amounts are numbers
      const processedItems = items.map(item => ({
        ...item,
        amount: typeof item.amount === 'string' ? Number(item.amount) : (item.amount || 0)
      }));
      // ensure newest first (backend also returns ordered list, but sort again client-side)
      processedItems.sort((a,b)=> (b.id || 0) - (a.id || 0));
      const totalAmount = processedItems.reduce((sum, t) => sum + (t.amount || 0), 0);
      console.log('Total transactions:', processedItems.length, 'Total amount:', totalAmount);
      setWallet(processedItems);
    } catch (err) {
      console.error('reloadWallet failed', err);
      setWallet([]);
    }
  }
  async function reloadSubs() {
    const token = localStorage.getItem('token');
    if (!token) { setSubs([]); return; }
    try {
      const res = await api.get('/subscriptions', { headers: { Authorization: `Bearer ${token}` } });
      const items = res.data || [];
      // Ensure amounts are numbers
      const processedItems = items.map(item => ({
        ...item,
        amount: typeof item.amount === 'string' ? Number(item.amount) : (item.amount || 0)
      }));
      setSubs(processedItems);
    } catch (err) {
      console.error('reloadSubs failed', err);
      setSubs([]);
    }
  }
  useEffect(() => { if (localStorage.getItem('token')) { reloadWallet().catch(()=>{}); reloadSubs().catch(()=>{}); } }, []);

  async function submitBudget(e) {
    e.preventDefault();
    await api.post('/budgets', {
      month: budgetForm.month,
      income: Number(budgetForm.income || 0),
      expenses: Number(budgetForm.expenses || 0),
    });
    setBudgetForm({ month: '', income: '', expenses: '' });
    await loadAll();
  }

  async function submitGoal(e) {
    e.preventDefault();
    await api.post('/goals', {
      title: goalForm.title,
      targetAmount: Number(goalForm.targetAmount || 0),
      savedAmount: Number(goalForm.savedAmount || 0),
    });
    setGoalForm({ title: '', targetAmount: '', savedAmount: '' });
    await loadAll();
  }

  async function addTransaction(e) {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      // Normalize category: trim whitespace
      const normalizedCategory = txForm.category?.trim() || '';
      // Create payload without ID to ensure new transaction is created
      const payload = {
        name: txForm.name,
        amount: Number(txForm.amount || 0),
        category: normalizedCategory,
        mode: txForm.mode || 'cash',
      };
      // Only include date if it's provided
      if (txForm.date) {
        payload.date = txForm.date;
      }
      console.log('Adding transaction:', payload);
      const response = await api.post('/transactions', payload, { headers: { Authorization: `Bearer ${token}` } });
      console.log('Transaction added successfully:', response.data);
      // Reload wallet from backend to ensure all transactions are shown and pie chart updates
      await reloadWallet();
      // Reset form
      setTxForm({ name: '', amount: '', category: '', mode: 'cash', date: '' });
    } catch (err) {
      console.error('addTransaction failed', err);
      alert(err?.response?.data || err?.message || 'Failed to add transaction');
    }
  }

  async function deleteTransaction(id) { await api.delete(`/transactions/${id}`); await reloadWallet(); }

  async function addSub(e) {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const payload = { ...subForm, amount: Number(subForm.amount || 0) };
      if (!payload.date) delete payload.date;
      const subRes = await api.post('/subscriptions', payload, { headers: { Authorization: `Bearer ${token}` } });
      // also add a transaction so subscription shows in expenses
      try {
        const txPayload = { name: `Sub: ${payload.name}`, amount: Number(payload.amount || 0), category: 'Subscription', mode: 'recurring' };
        if (payload.date) txPayload.date = payload.date;
        await api.post('/transactions', txPayload, { headers: { Authorization: `Bearer ${token}` } });
      } catch (txErr) {
        console.error('failed to add subscription transaction', txErr);
      }
      setSubForm({ name: '', amount: '', repeat: 'Monthly', date: '' });
      await reloadSubs();
      await reloadWallet();
    } catch (err) {
      console.error('Add subscription failed', err);
      // give user feedback
      alert(err?.response?.data || err?.message || 'Failed to add subscription');
    }
  }

  async function deleteSub(id) {
    try {
      const token = localStorage.getItem('token');
      await api.delete(`/subscriptions/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      await reloadSubs();
    } catch (err) {
      console.error('Delete subscription failed', err);
      alert(err?.response?.data || err?.message || 'Failed to delete subscription');
    }
  }

  const chartData = useMemo(() => {
    if (goals.length === 0) return null;
    const labels = goals.map((g) => g.title);
    const saved = goals.map((g) => g.savedAmount);
    const remaining = goals.map((g) => Math.max(0, (g.targetAmount || 0) - (g.savedAmount || 0)));
    return {
      labels,
      datasets: [
        { label: 'Saved', data: saved, backgroundColor: '#22c55e' },
        { label: 'Remaining', data: remaining, backgroundColor: '#ef4444' },
      ],
    };
  }, [goals]);

  const pieData = useMemo(() => {
    if (wallet.length === 0) return null;
    // Normalize categories: trim whitespace and handle empty categories
    const byCat = wallet.reduce((acc, t) => {
      const category = (t.category || 'Others').trim() || 'Others';
      acc[category] = (acc[category] || 0) + (t.amount || 0);
      return acc;
    }, {});
    const labels = Object.keys(byCat);
    const values = Object.values(byCat);
    
    // Generate colors dynamically for multiple categories
    const colorPalette = [
      '#22c55e', // green
      '#06b6d4', // cyan
      '#f59e0b', // amber
      '#ef4444', // red
      '#a78bfa', // purple
      '#ec4899', // pink
      '#14b8a6', // teal
      '#f97316', // orange
      '#8b5cf6', // violet
      '#84cc16', // lime
      '#eab308', // yellow
      '#3b82f6', // blue
      '#10b981', // emerald
      '#f43f5e', // rose
    ];
    const backgroundColor = labels.map((_, index) => colorPalette[index % colorPalette.length]);
    
    return { labels, datasets: [{ data: values, backgroundColor }] };
  }, [wallet]);

  

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/';
  }

  // allow user to set monthly income from profile
  async function setMonthlyIncome(e) {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const form = e.currentTarget;
    const income = Number(form.elements.income?.value || 0);
    if (income <= 0) return alert('Enter a valid income');
    try {
      // set month to current yyyy-mm
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
      await api.post('/budgets', { month, income, expenses: 0 }, { headers: { Authorization: `Bearer ${token}` } });
      await loadAll();
      alert('Monthly income saved');
      form.reset();
    } catch (err) {
      console.error('setMonthlyIncome failed', err);
      alert(err?.response?.data || err?.message || 'Failed to save income');
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="flex gap-4">
        {/* Sidebar */}
        <aside className="w-60 shrink-0 rounded-xl bg-slate-900/60 border border-slate-800 p-3 h-fit">
          <div className="px-2 py-2 text-sm text-slate-400">Account</div>
          <div className="px-2 pb-2 text-white font-bold">{user.name}</div>
          {[
            ['overview','Overview'],
            ['wallet','Manage Wallet'],
            ['subs','Manage Subs'],
            ['goals','Goals'],
            ['profile','User Profile'],
          ].map(([key,label]) => (
            <button key={key} onClick={() => setActive(key)} className={`w-full text-left px-3 py-2 rounded-md mt-1 ${active===key? 'bg-emerald-500 text-black font-semibold':'hover:bg-slate-800 text-slate-200'}`}>{label}</button>
          ))}
          <button onClick={logout} className="w-full text-left px-3 py-2 rounded-md mt-3 border border-slate-800">Logout</button>
        </aside>

        {/* Content */}
        <section className="flex-1 grid gap-4">
          {active === 'overview' && (
            <div className="grid gap-4">
              <div className="grid md:grid-cols-4 gap-3">
                <Card title="Total Spent" value={`₹ ${wallet.reduce((s,t)=>s+(t.amount||0),0)}`} />
                <Card title="Monthly Income" value={`₹ ${budgets.slice(-1)[0]?.income||0}`} />
                <Card title="# Transactions" value={`${wallet.length}`} />
                <Card title="Recurring Subs" value={`${subs.length}`} />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                  <h3 className="text-lg font-semibold">Expense Categories</h3>
                  <div className="mt-3">
                    {pieData ? <ChartWrapper type="pie" data={pieData} options={{ responsive: true, plugins: { legend: { labels: { color: '#cbd5e1' } } } }} key={JSON.stringify(pieData)} /> : <p className="text-slate-500">Add transactions to see distribution.</p>}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                  <h3 className="text-lg font-semibold">Savings Progress</h3>
                  <div className="mt-3">
                      {chartData ? (
                      <ChartWrapper type="bar" data={chartData} options={{ responsive: true, plugins: { legend: { position: 'top', labels: { color: '#cbd5e1' } } }, scales: { x: { ticks: { color: '#94a3b8' } }, y: { ticks: { color: '#94a3b8' } } } }} key={JSON.stringify(chartData)} />
                    ) : (
                      <p className="text-slate-500">No goals yet. Create one to see progress.</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                <h3 className="text-lg font-semibold">Recent Transactions</h3>
                <ul className="mt-3 grid gap-3 text-sm">
                  {wallet.slice(0,6).map((t)=> (
                    <li key={t.id} className="flex flex-col rounded-md border border-slate-800 px-3 py-3">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="font-semibold text-base mb-1">{t.name}</div>
                          <div className="text-slate-300 text-sm mb-1">₹{t.amount}</div>
                        </div>
                        <button onClick={()=>deleteTransaction(t.id)} className="text-slate-400 hover:text-red-400 ml-4 shrink-0">Delete</button>
                      </div>
                      <div className="flex flex-col gap-1 text-slate-400 text-xs">
                        <div>Category: <span className="text-slate-300">{t.category || 'Others'}</span></div>
                        <div>Mode: <span className="text-slate-300">{t.mode}</span></div>
                        <div>Date: <span className="text-slate-300">{t.date || '—'}</span></div>
                      </div>
                    </li>
                  ))}
                  {wallet.length===0 && <li className="text-slate-500">No transactions yet.</li>}
                </ul>
              </div>
            </div>
          )}

          {active === 'wallet' && (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                <h3 className="text-lg font-semibold">Manage Wallet</h3>
                <form onSubmit={addTransaction} className="mt-3 grid gap-3">
                  <label className="text-sm">Name<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" value={txForm.name} onChange={(e)=>setTxForm(f=>({...f,name:e.target.value}))} required /></label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-sm">Amount<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" type="number" value={txForm.amount} onChange={(e)=>setTxForm(f=>({...f,amount:e.target.value}))} required /></label>
                    <label className="text-sm">Category<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" value={txForm.category} onChange={(e)=>setTxForm(f=>({...f,category:e.target.value}))} placeholder="Household" /></label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-sm">Mode<select className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" value={txForm.mode} onChange={(e)=>setTxForm(f=>({...f,mode:e.target.value}))}><option>cash</option><option>debit card</option><option>credit card</option><option>upi</option><option>bitcoin</option></select></label>
                    <label className="text-sm">Date<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" type="date" value={txForm.date} onChange={(e)=>setTxForm(f=>({...f,date:e.target.value}))} /></label>
                  </div>
                  <button className="px-4 py-2 rounded-md bg-emerald-500 text-black font-bold">Add</button>
                </form>
              </div>
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                <h3 className="text-lg font-semibold">All Transactions</h3>
                <ul className="mt-3 grid gap-3 text-sm">
                  {wallet.map((t, index)=> (
                    <li key={t.id || `tx-${index}`} className="flex flex-col rounded-md border border-slate-800 px-3 py-3">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="font-semibold text-base mb-1">{t.name}</div>
                          <div className="text-slate-300 text-sm mb-1">₹{t.amount}</div>
                        </div>
                        <button onClick={()=>deleteTransaction(t.id)} className="text-slate-400 hover:text-red-400 ml-4 shrink-0">Delete</button>
                      </div>
                      <div className="flex flex-col gap-1 text-slate-400 text-xs">
                        <div>Category: <span className="text-slate-300">{t.category || 'Others'}</span></div>
                        <div>Mode: <span className="text-slate-300">{t.mode}</span></div>
                        <div>Date: <span className="text-slate-300">{t.date || '—'}</span></div>
                      </div>
                    </li>
                  ))}
                  {wallet.length===0 && <li className="text-slate-500">No transactions yet.</li>}
                </ul>
              </div>
            </div>
          )}

          {active === 'subs' && (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                <h3 className="text-lg font-semibold">Add Subscription</h3>
                <form onSubmit={addSub} className="mt-3 grid gap-3">
                  <label className="text-sm">Name<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" value={subForm.name} onChange={(e)=>setSubForm(f=>({...f,name:e.target.value}))} required /></label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-sm">Amount<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" type="number" value={subForm.amount} onChange={(e)=>setSubForm(f=>({...f,amount:e.target.value}))} required /></label>
                    <label className="text-sm">Repeat<select className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" value={subForm.repeat} onChange={(e)=>setSubForm(f=>({...f,repeat:e.target.value}))}><option>Monthly</option><option>Yearly</option></select></label>
                  </div>
                  <label className="text-sm">Date<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" type="date" value={subForm.date} onChange={(e)=>setSubForm(f=>({...f,date:e.target.value}))} /></label>
                  <button className="px-4 py-2 rounded-md bg-emerald-500 text-black font-bold">Add</button>
                </form>
              </div>
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                <h3 className="text-lg font-semibold">Your Subscriptions</h3>
                <ul className="mt-3 grid gap-2 text-sm">
                  {subs.map((s)=> (
                    <li key={s.id} className="flex items-center justify-between rounded-md border border-slate-800 px-3 py-2">
                      <div>
                        <div className="font-semibold">{s.name} · ₹{s.amount}</div>
                        <div className="text-slate-400">{s.repeat} · {s.date || '—'}</div>
                      </div>
                      <button onClick={()=>deleteSub(s.id)} className="text-slate-400 hover:text-red-400">Delete</button>
                    </li>
                  ))}
                  {subs.length===0 && <li className="text-slate-500">No subscriptions yet.</li>}
                </ul>
              </div>
            </div>
          )}

          {active === 'goals' && (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                <h3 className="text-lg font-semibold">Create Saving Goal</h3>
                <form onSubmit={submitGoal} className="mt-3 grid gap-3">
                  <label className="text-sm">Title<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" value={goalForm.title} onChange={(e) => setGoalForm((f) => ({ ...f, title: e.target.value }))} placeholder="Car" required /></label>
                  <label className="text-sm">Target Amount<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" type="number" value={goalForm.targetAmount} onChange={(e) => setGoalForm((f) => ({ ...f, targetAmount: e.target.value }))} min="0" step="0.01" required /></label>
                  <label className="text-sm">Saved Amount<input className="mt-1 w-full rounded-md bg-slate-950 border border-slate-800 px-3 py-2" type="number" value={goalForm.savedAmount} onChange={(e) => setGoalForm((f) => ({ ...f, savedAmount: e.target.value }))} min="0" step="0.01" required /></label>
                  <button className="px-4 py-2 rounded-md bg-emerald-500 text-black font-bold">Save Goal</button>
                </form>
              </div>
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
                <h3 className="text-lg font-semibold">Goals</h3>
                <ul className="mt-3 grid gap-2 text-sm">
                  {goals.map((g) => (
                    <li key={g.id} className="rounded-md border border-slate-800 px-3 py-2">
                      <div className="font-semibold">{g.title}</div>
                      <div className="text-slate-400">Saved ₹{g.savedAmount} / ₹{g.targetAmount}</div>
                      <form className="mt-2 flex items-center gap-2" onSubmit={async (e)=>{ e.preventDefault(); const amount = Number(e.currentTarget.elements.amount.value||0); if (amount>0){ await api.patch(`/goals/${g.id}/add`, null, { params: { amount } }); await loadAll(); e.currentTarget.reset(); } }}>
                        <input name="amount" type="number" min="0" step="0.01" placeholder="Add amount" className="w-40 rounded-md bg-slate-950 border border-slate-800 px-2 py-1" />
                        <button className="px-3 py-1 rounded-md bg-emerald-500 text-black text-sm">Add Money</button>
                      </form>
                    </li>
                  ))}
                  {goals.length === 0 && <li className="text-slate-500">No goals yet.</li>}
                </ul>
              </div>
            </div>
          )}

          {active === 'profile' && (
            <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
              <h3 className="text-lg font-semibold">User Profile</h3>
              <div className="mt-3 grid md:grid-cols-2 gap-4">
                <div className="grid gap-2 text-sm">
                  <div className="rounded-md border border-slate-800 px-3 py-2">
                    <div className="text-slate-400">Name</div>
                    <div className="font-semibold">{user.name}</div>
                  </div>
                  <div className="rounded-md border border-slate-800 px-3 py-2">
                    <div className="text-slate-400">Email</div>
                    <div className="font-semibold">{user.email}</div>
                  </div>
                  <div className="rounded-md border border-slate-800 px-3 py-2">
                    <div className="text-slate-400">Set Monthly Income</div>
                    <form onSubmit={setMonthlyIncome} className="mt-2 flex items-center gap-2">
                      <input name="income" type="number" min="0" step="0.01" placeholder="Monthly income" className="w-40 rounded-md bg-slate-950 border border-slate-800 px-2 py-1" />
                      <button className="px-3 py-1 rounded-md bg-emerald-500 text-black text-sm">Save</button>
                    </form>
                  </div>
                </div>
                <div className="text-sm text-slate-400">
                  For profile edits, we can enable updates later. Currently your account is secured with JWT authentication.
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Card({ title, value }) {
  return (
    <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4">
      <div className="text-slate-400 text-sm">{title}</div>
      <div className="text-xl font-bold mt-1">{value}</div>
    </div>
  );
}


