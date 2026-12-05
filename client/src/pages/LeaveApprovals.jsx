import { useEffect, useState } from 'react';
import { apiFetch } from '../services/api';
import { StatusBadge } from '../components/UiHelpers';

export default function LeaveApprovals() {
  const [holidays, setHolidays] = useState([]);
  const [filter, setFilter] = useState('all');

  async function loadHolidays() {
    const data = await apiFetch(`/holidays?status=${filter}`);
    setHolidays(data.holidays || []);
  }

  useEffect(() => {
    loadHolidays();
  }, [filter]);

  async function handleDecision(id, status) {
    await apiFetch(`/holidays/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadHolidays();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Student Holiday Approvals</h1>
          <p className="text-sm text-stone-500">Review, approve, or reject student mess leave requests.</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-stone-300 text-sm bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
        >
          <option value="all">All Requests</option>
          <option value="pending">Pending Only</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-stone-500 uppercase bg-[#fafaf7] border-b border-stone-200">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Dates</th>
              <th className="px-4 py-3">Days</th>
              <th className="px-4 py-3">Rebate</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {holidays.map((h) => (
              <tr key={h.id} className="hover:bg-[#fafaf7]">
                <td className="px-4 py-3">
                  <p className="font-semibold text-stone-900">{h.student_name}</p>
                  <p className="text-xs text-stone-500">
                    {h.roll_number} • Room {h.room_number || 'N/A'}
                  </p>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {h.start_date} → {h.end_date}
                </td>
                <td className="px-4 py-3">{h.total_days}</td>
                <td className="px-4 py-3 font-semibold text-emerald-700">₹{h.rebate_amount}</td>
                <td className="px-4 py-3 text-stone-600 max-w-xs truncate">{h.reason}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={h.status} />
                </td>
                <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                  {h.status === 'pending' && (
                    <>
                      <button
                        onClick={() => handleDecision(h.id, 'approved')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleDecision(h.id, 'rejected')}
                        className="px-2.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
