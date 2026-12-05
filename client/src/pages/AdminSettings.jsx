import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { apiFetch } from '../services/api';

export default function AdminSettings() {
  const [settings, setSettings] = useState({
    mess_name: 'Sunrise Hostel Mess',
    cutoff_hours: '12',
    min_rebate_days: '2',
    auto_approve_holidays: 'false',
  });
  const [plans, setPlans] = useState([]);
  const [students, setStudents] = useState([]);
  const [msg, setMsg] = useState('');

  async function loadData() {
    const [sRes, pRes, stRes] = await Promise.all([
      apiFetch('/admin/settings'),
      apiFetch('/plans'),
      apiFetch('/admin/students'),
    ]);
    if (sRes.settings) setSettings(sRes.settings);
    setPlans(pRes.plans || []);
    setStudents(stRes.students || []);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSaveSettings(e) {
    e.preventDefault();
    setMsg('');
    await apiFetch('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    setMsg('Mess rules & settings saved!');
  }

  async function handleToggleStudent(id) {
    await apiFetch(`/admin/students/${id}/toggle`, { method: 'PATCH' });
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Mess Rules, Meal Plans &amp; Students</h1>
        <p className="text-sm text-stone-500">Configure holiday cutoff rules, rebate thresholds, and student accounts.</p>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Settings Form */}
        <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-stone-900">Holiday &amp; Rebate Rules</h2>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
            >
              <Save className="w-3.5 h-3.5" />
              Save Rules
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Mess Name</label>
            <input
              type="text"
              value={settings.mess_name || ''}
              onChange={(e) => setSettings({ ...settings, mess_name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Notice Cutoff (Hours)</label>
              <input
                type="number"
                value={settings.cutoff_hours || '12'}
                onChange={(e) => setSettings({ ...settings, cutoff_hours: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Min Days for Rebate</label>
              <input
                type="number"
                value={settings.min_rebate_days || '2'}
                onChange={(e) => setSettings({ ...settings, min_rebate_days: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Holiday Approval Mode</label>
            <select
              value={settings.auto_approve_holidays || 'false'}
              onChange={(e) => setSettings({ ...settings, auto_approve_holidays: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
            >
              <option value="false">Manual Review by Mess Manager</option>
              <option value="true">Auto-Approve All Valid Requests</option>
            </select>
          </div>
        </form>

        {/* Meal Plans */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <h2 className="font-bold text-stone-900 mb-4">Active Meal Plans</h2>
          <div className="space-y-3">
            {plans.map((p) => (
              <div key={p.id} className="p-3.5 rounded-xl bg-[#fafaf7] border border-stone-200 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-stone-900 text-sm">{p.name}</p>
                  <p className="text-xs text-stone-500">{p.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-stone-900 text-sm">₹{p.monthly_base_fee}/mo</p>
                  <p className="text-xs text-emerald-700">₹{p.daily_rebate_rate}/day rebate</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Student Directory */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm overflow-x-auto">
        <h2 className="font-bold text-stone-900 mb-4">Registered Students ({students.length})</h2>
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-stone-500 uppercase bg-[#fafaf7] border-b border-stone-200">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Roll No</th>
              <th className="px-4 py-3">Room</th>
              <th className="px-4 py-3">Meal Plan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {students.map((s) => (
              <tr key={s.id} className="hover:bg-[#fafaf7]">
                <td className="px-4 py-3">
                  <p className="font-semibold text-stone-900">{s.name}</p>
                  <p className="text-xs text-stone-500">{s.email}</p>
                </td>
                <td className="px-4 py-3">{s.roll_number}</td>
                <td className="px-4 py-3">{s.room_number || '—'}</td>
                <td className="px-4 py-3">{s.plan_name || 'None'}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      s.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {s.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => handleToggleStudent(s.id)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-700"
                  >
                    {s.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
