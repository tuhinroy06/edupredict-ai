import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  AlertTriangle, Download, RefreshCw, Users, TrendingUp,
  ShieldCheck, Award, Filter, ArrowUpDown, FileSpreadsheet,
  CheckCircle2, Sparkles
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip,
  ResponsiveContainer, CartesianGrid, Legend, PieChart, Pie, Cell,
  AreaChart, Area
} from 'recharts';

const RISK_COLORS = {
  'LOW RISK': '#10B981',
  'MEDIUM RISK': '#F59E0B',
  'HIGH RISK': '#E11D48'
};

const shortDeptLabel = (name = '') =>
  name
    .replace(' & Engineering', '')
    .replace('Artificial Intelligence & ML', 'AI & ML');

const InstitutionDashboard = ({
  user,
  apiUrl,
  Sidebar,
  SettingsModal,
  NotificationDrawer
}) => {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  // Interactive governance filters & sorting
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [sortBy, setSortBy] = useState('avg_cgpa');
  const [sortDir, setSortDir] = useState('desc');

  // UI drawers
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [notifications, setNotifications] = useState([
    {
      title: '100% Early-Warning Coverage',
      message: 'All flagged High-Risk students have documented faculty mentoring sessions.',
      type: 'info'
    }
  ]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    fetchInstitutionOverview(false);
  }, []);

  const fetchInstitutionOverview = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const ovRes = await axios.get(`${apiUrl}/institution/overview`);
      setOverview(ovRes.data);
      setError(null);
      if (isManualRefresh) showToast('University governance telemetry refreshed.');
    } catch (err) {
      console.error(err);
      setError('Unable to load Institutional Governance telemetry. Verify Admin privileges and backend server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleExportReport = async () => {
    try {
      const res = await axios.get(`${apiUrl}/institution/export-report`);
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `EduPredict_NAAC_Institutional_Audit_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Institutional NAAC / NBA Audit Report downloaded.');
    } catch (err) {
      alert('Failed to export audit report.');
    }
  };

  const handleExportCSV = () => {
    if (!overview?.departments?.length) return;
    const headers = ['Department', 'Enrolled', 'Mean CGPA', 'Mean Attendance (%)', 'Placement Ready (%)', 'Low Risk', 'Medium Risk', 'High Risk'];
    const rows = overview.departments.map(d => [
      `"${d.department}"`,
      d.students,
      d.avg_cgpa,
      d.avg_attendance,
      d.placement_ready_pct,
      d.low_risk,
      d.medium_risk,
      d.high_risk
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `University_Department_Scorecard_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Department Scorecard CSV exported.');
  };

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortDir(prev => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const sortedDepartments = useMemo(() => {
    const list = [...(overview?.departments || [])];
    list.sort((a, b) => {
      const av = a[sortBy] ?? 0;
      const bv = b[sortBy] ?? 0;
      return sortDir === 'desc' ? bv - av : av - bv;
    });
    return list;
  }, [overview, sortBy, sortDir]);

  if (error) {
    return (
      <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-3xl shadow-sm text-center max-w-md">
          <AlertTriangle className="mx-auto text-red-500 mb-4" size={44} />
          <h2 className="text-lg font-bold text-gray-900 mb-2">Governance Portal Error</h2>
          <p className="text-xs text-gray-500 mb-5">{error}</p>
          <button onClick={() => fetchInstitutionOverview(false)} className="bg-purple-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold">
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (loading || !overview) {
    return (
      <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const {
    kpis,
    departments = [],
    semester_distribution = [],
    placement_funnel = [],
    risk_distribution = {},
    intervention_status_counts = {}
  } = overview;

  const activeDeptObj = selectedDept === 'ALL' ? null : departments.find(d => d.department === selectedDept);

  const displayedTotal = activeDeptObj ? activeDeptObj.students : kpis.total_students;
  const displayedMeanCgpa = activeDeptObj ? activeDeptObj.avg_cgpa : kpis.mean_cgpa;
  const displayedMeanAtt = activeDeptObj ? activeDeptObj.avg_attendance : kpis.mean_attendance;
  const displayedRetention = activeDeptObj
    ? Math.round(((activeDeptObj.students - activeDeptObj.high_risk) / Math.max(activeDeptObj.students, 1)) * 1000) / 10
    : kpis.projected_retention_rate;
  const displayedPlacementPct = activeDeptObj
    ? activeDeptObj.placement_ready_pct
    : (kpis.placement_eligible_pct ?? 0);

  const riskPieData = activeDeptObj
    ? [
        { name: 'Low Risk', key: 'LOW RISK', value: activeDeptObj.low_risk },
        { name: 'Medium Risk', key: 'MEDIUM RISK', value: activeDeptObj.medium_risk },
        { name: 'High Risk', key: 'HIGH RISK', value: activeDeptObj.high_risk }
      ]
    : [
        { name: 'Low Risk', key: 'LOW RISK', value: risk_distribution['LOW RISK'] || 0 },
        { name: 'Medium Risk', key: 'MEDIUM RISK', value: risk_distribution['MEDIUM RISK'] || 0 },
        { name: 'High Risk', key: 'HIGH RISK', value: risk_distribution['HIGH RISK'] || 0 }
      ];

  const cgpaForecastDelta = kpis.avg_predicted_cgpa != null
    ? Math.round((kpis.avg_predicted_cgpa - kpis.mean_cgpa) * 100) / 100
    : null;

  const facultyRatio = kpis.total_faculty ? (kpis.total_students / kpis.total_faculty).toFixed(1) : '—';
  const totalIntStatus = Object.values(intervention_status_counts).reduce((acc, v) => acc + v, 0) || kpis.total_interventions || 0;
  const resolvedCount = intervention_status_counts['Resolved'] || 0;
  const activeFollowUpCount = (intervention_status_counts['Open'] || 0) + (intervention_status_counts['In Progress'] || 0) + (intervention_status_counts['Follow-Up Required'] || 0);

  return (
    <div className="h-screen bg-[#F5F6FA] p-4 font-sans flex relative">
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} user={user} />
      <NotificationDrawer isOpen={isBellOpen} onClose={() => setIsBellOpen(false)} notifications={notifications} onClear={() => setNotifications([])} />

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-semibold animate-in fade-in duration-200">
          <CheckCircle2 size={16} className="text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="bg-white rounded-[32px] w-full h-full flex overflow-hidden shadow-sm">
        <Sidebar onOpenSettings={() => setIsSettingsOpen(true)} />

        <div className="flex-1 min-w-0 overflow-y-auto p-6 lg:p-8">
          {/* Executive Header */}
          <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6 pb-5 border-b border-gray-100">
            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Institution Executive Portal
                </span>
                <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles size={11} /> Live Academic Telemetry
                </span>
                {selectedDept !== 'ALL' && (
                  <button
                    onClick={() => setSelectedDept('ALL')}
                    className="bg-purple-100 hover:bg-purple-200 text-purple-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full transition-colors"
                  >
                    Filtered: {shortDeptLabel(selectedDept)} ✕
                  </button>
                )}
              </div>
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 tracking-tight">University Governance & Analytics</h1>
              <p className="text-gray-500 text-xs mt-0.5">
                {user?.full_name || user?.username} • Cross-Department Retention, Academic Standing & Placement Readiness Overview
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-[#F9F9FA] border border-gray-200 rounded-xl px-2.5 py-1.5">
                <Filter size={13} className="text-indigo-600 shrink-0" />
                <select
                  aria-label="Filter by Department"
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="bg-transparent text-xs font-bold text-gray-700 outline-none cursor-pointer pr-1"
                >
                  <option value="ALL">All Departments ({departments.length})</option>
                  {departments.map(d => (
                    <option key={d.department} value={d.department}>{d.department}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => fetchInstitutionOverview(true)}
                disabled={refreshing}
                title="Refresh Governance Data"
                className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
              >
                <RefreshCw size={14} className={refreshing ? 'animate-spin text-indigo-600' : ''} /> Refresh
              </button>

              <button
                onClick={handleExportCSV}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <FileSpreadsheet size={14} /> Export CSV
              </button>

              <button
                onClick={handleExportReport}
                className="bg-gray-900 hover:bg-gray-800 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <Download size={14} /> Export NAAC Audit JSON
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {/* Row 1: 4 Executive KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-[#EEF2FF] to-white rounded-[28px] p-5 border border-indigo-100 shadow-sm relative overflow-hidden">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-indigo-700 font-bold text-[11px] uppercase tracking-wide">
                    {selectedDept === 'ALL' ? 'Institutional Cohort' : 'Department Cohort'}
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                    <Users size={16} />
                  </div>
                </div>
                <div className="text-3xl font-black text-gray-900">{displayedTotal}</div>
                <div className="text-[11px] text-gray-600 mt-1.5 font-medium">
                  {departments.length} Depts • {kpis.total_faculty} Advisors • {facultyRatio}:1 Ratio
                </div>
              </div>

              <div className="bg-gradient-to-br from-[#E6F7F4] to-white rounded-[28px] p-5 border border-emerald-100 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-emerald-800 font-bold text-[11px] uppercase tracking-wide">Mean Academic Standing</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <TrendingUp size={16} />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-gray-900">{displayedMeanCgpa}</span>
                  {selectedDept === 'ALL' && cgpaForecastDelta !== null && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      cgpaForecastDelta >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {cgpaForecastDelta >= 0 ? `+${cgpaForecastDelta}` : cgpaForecastDelta} Next Sem
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-gray-600 mt-1.5">
                  Mean Attendance: <b>{displayedMeanAtt}%</b>
                </div>
              </div>

              <div className="bg-gradient-to-br from-[#F3E8FF] to-white rounded-[28px] p-5 border border-purple-100 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-purple-800 font-bold text-[11px] uppercase tracking-wide">Projected Retention</span>
                  <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                    <ShieldCheck size={16} />
                  </div>
                </div>
                <div className="text-3xl font-black text-gray-900">{displayedRetention}%</div>
                <div className="text-[11px] text-gray-600 mt-1.5">
                  University Dropout Risk Index: <b>{kpis.avg_dropout_probability}%</b>
                </div>
              </div>

              <div className="bg-gradient-to-br from-[#FEF3C7] to-white rounded-[28px] p-5 border border-amber-100 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-amber-800 font-bold text-[11px] uppercase tracking-wide">Placement & Counseling SLA</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <Award size={16} />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-gray-900">{displayedPlacementPct}%</span>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    {kpis.high_risk_intervention_coverage}% SLA
                  </span>
                </div>
                <div className="text-[11px] text-gray-600 mt-1.5">
                  Eligible (&ge;7.5 CGPA) • {kpis.total_interventions} Sessions Logged
                </div>
              </div>
            </div>

            {/* Row 2: Department Stacked Bar + Risk Composition Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100">
                <div className="flex justify-between items-start gap-2 mb-4 flex-wrap">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">Department-Wise Risk & Academic Standing</h3>
                    <p className="text-xs text-gray-500">Cross-branch comparison of Low, Medium, and High-Risk headcount (click a department pill to filter)</p>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    <button
                      onClick={() => setSelectedDept('ALL')}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors ${
                        selectedDept === 'ALL' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      All
                    </button>
                    {departments.map(d => (
                      <button
                        key={d.department}
                        onClick={() => setSelectedDept(prev => (prev === d.department ? 'ALL' : d.department))}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors ${
                          selectedDept === d.department ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        {shortDeptLabel(d.department)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={departments} margin={{ bottom: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="department" interval={0} tick={{ fontSize: 10, fill: '#4B5563' }} tickFormatter={shortDeptLabel} />
                      <YAxis tick={{ fontSize: 10, fill: '#4B5563' }} />
                      <RechartsTooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="low_risk" name="Low Risk" stackId="a" fill="#10B981" />
                      <Bar dataKey="medium_risk" name="Medium Risk" stackId="a" fill="#F59E0B" />
                      <Bar dataKey="high_risk" name="High Risk" stackId="a" fill="#E11D48" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Risk Composition Donut */}
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold text-gray-900">Campus Risk Composition</h3>
                  <p className="text-xs text-gray-500 mb-2">
                    {selectedDept === 'ALL' ? 'University-wide risk tier share' : `${shortDeptLabel(selectedDept)} risk breakdown`}
                  </p>
                </div>
                <div className="h-48 w-full relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={riskPieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {riskPieData.map((entry) => (
                          <Cell key={entry.key} fill={RISK_COLORS[entry.key]} />
                        ))}
                      </Pie>
                      <RechartsTooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-xl font-black text-gray-900">{displayedTotal}</span>
                    <span className="text-[10px] font-bold text-gray-400 uppercase">Students</span>
                  </div>
                </div>
                <div className="space-y-1.5 mt-2">
                  {riskPieData.map(item => {
                    const share = displayedTotal ? Math.round((item.value / displayedTotal) * 100) : 0;
                    return (
                      <div key={item.key} className="flex items-center justify-between text-xs bg-white px-3 py-1.5 rounded-xl border border-gray-100">
                        <div className="flex items-center gap-2 font-semibold text-gray-700">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: RISK_COLORS[item.key] }}></span>
                          <span>{item.name}</span>
                        </div>
                        <span className="font-bold text-gray-900">{item.value} ({share}%)</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Row 3: Semester-Wise Academic Progression + Placement Readiness Funnel */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">Semester-Wise Cohort Progression</h3>
                    <p className="text-xs text-gray-500">University mean CGPA & attendance profile across active semesters</p>
                  </div>
                  <span className="bg-indigo-50 text-indigo-700 text-[10px] font-bold px-2.5 py-1 rounded-full">
                    {semester_distribution.length} Active Semesters
                  </span>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={semester_distribution}>
                      <defs>
                        <linearGradient id="cgpaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366F1" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="semester" tick={{ fontSize: 11, fill: '#4B5563' }} />
                      <YAxis yAxisId="left" domain={[0, 10]} tick={{ fontSize: 10, fill: '#4B5563' }} />
                      <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 10, fill: '#10B981' }} />
                      <RechartsTooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Area yAxisId="left" type="monotone" dataKey="avg_cgpa" name="Mean CGPA" stroke="#6366F1" strokeWidth={2.5} fill="url(#cgpaGrad)" />
                      <Area yAxisId="right" type="monotone" dataKey="avg_attendance" name="Mean Attendance %" stroke="#10B981" strokeWidth={2} fillOpacity={0} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                  {semester_distribution.map(s => (
                    <div key={s.semester} className="bg-white rounded-xl px-3 py-2 border border-gray-100 text-center">
                      <div className="text-[10px] font-bold text-gray-400 uppercase">{s.semester}</div>
                      <div className="text-xs font-extrabold text-gray-900">{s.avg_cgpa} CGPA</div>
                      <div className="text-[10px] text-gray-500">{s.students} students</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Placement Readiness Funnel */}
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold text-gray-900 mb-1">Placement Readiness Funnel</h3>
                  <p className="text-xs text-gray-500 mb-4">Institutional tier eligibility distribution across the cohort</p>
                  <div className="space-y-3">
                    {placement_funnel.map((item, idx) => {
                      const pct = kpis.total_students ? Math.round((item.count / kpis.total_students) * 100) : 0;
                      const barColor = idx === 0 ? 'bg-emerald-500' : idx === 1 ? 'bg-indigo-500' : idx === 2 ? 'bg-amber-500' : 'bg-red-500';
                      const badgeBg = idx === 0 ? 'bg-emerald-50 text-emerald-700' : idx === 1 ? 'bg-indigo-50 text-indigo-700' : idx === 2 ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700';
                      return (
                        <div key={idx} className="bg-white p-3.5 rounded-2xl border border-gray-100">
                          <div className="flex justify-between items-center text-xs mb-2 gap-2">
                            <span className="font-bold text-gray-800">{item.tier}</span>
                            <span className={`font-bold px-2 py-0.5 rounded-full text-[11px] shrink-0 ${badgeBg}`}>
                              {item.count} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                            <div className={`${barColor} h-full rounded-full transition-all duration-500`} style={{ width: `${pct}%` }}></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Row 4: Governance SLA & Intervention Resolution Summary */}
            <div className="bg-gradient-to-r from-[#EEF2FF] via-[#F9F9FA] to-[#F3E8FF] rounded-[32px] p-6 border border-indigo-100 grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
              <div>
                <div className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider mb-1">Governance & Counseling SLA</div>
                <h3 className="text-base font-bold text-gray-900">Early-Warning Case Resolution</h3>
                <p className="text-xs text-gray-600 mt-1">
                  {kpis.high_risk_intervention_coverage}% of flagged High-Risk students have active or resolved faculty counseling plans.
                </p>
              </div>
              <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl p-3.5 border border-gray-100 text-center">
                  <div className="text-[10px] font-bold text-gray-400 uppercase">Total Cases</div>
                  <div className="text-xl font-black text-gray-900 mt-0.5">{totalIntStatus}</div>
                </div>
                <div className="bg-white rounded-2xl p-3.5 border border-purple-100 text-center">
                  <div className="text-[10px] font-bold text-purple-600 uppercase">Active / Open</div>
                  <div className="text-xl font-black text-purple-900 mt-0.5">{activeFollowUpCount}</div>
                </div>
                <div className="bg-white rounded-2xl p-3.5 border border-emerald-100 text-center">
                  <div className="text-[10px] font-bold text-emerald-700 uppercase">Resolved</div>
                  <div className="text-xl font-black text-emerald-800 mt-0.5">{resolvedCount}</div>
                </div>
                <div className="bg-white rounded-2xl p-3.5 border border-indigo-100 text-center">
                  <div className="text-[10px] font-bold text-indigo-700 uppercase">Curricular Courses</div>
                  <div className="text-xl font-black text-indigo-900 mt-0.5">{kpis.total_courses}</div>
                </div>
              </div>
            </div>

            {/* Row 5: School & Department Performance Matrix Table */}
            <div className="bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-gray-900">School & Department Performance Matrix</h3>
                  <p className="text-xs text-gray-500">Click column headers to sort metrics or click a department row to filter analytics</p>
                </div>
                <span className="text-[11px] font-semibold text-gray-500">
                  Sorted by: <b className="text-gray-800">{sortBy.replace('_', ' ')}</b> ({sortDir})
                </span>
              </div>
              <div className="overflow-x-auto bg-white rounded-2xl border border-gray-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-4 cursor-pointer hover:text-indigo-700" onClick={() => handleSort('students')}>
                        <span className="inline-flex items-center gap-1">Enrolled <ArrowUpDown size={11} /></span>
                      </th>
                      <th className="py-3 px-4 cursor-pointer hover:text-indigo-700" onClick={() => handleSort('avg_cgpa')}>
                        <span className="inline-flex items-center gap-1">Mean CGPA <ArrowUpDown size={11} /></span>
                      </th>
                      <th className="py-3 px-4 cursor-pointer hover:text-indigo-700" onClick={() => handleSort('avg_attendance')}>
                        <span className="inline-flex items-center gap-1">Mean Attendance <ArrowUpDown size={11} /></span>
                      </th>
                      <th className="py-3 px-4 cursor-pointer hover:text-indigo-700" onClick={() => handleSort('placement_ready_pct')}>
                        <span className="inline-flex items-center gap-1">Placement Eligible % <ArrowUpDown size={11} /></span>
                      </th>
                      <th className="py-3 px-4 cursor-pointer hover:text-indigo-700" onClick={() => handleSort('high_risk')}>
                        <span className="inline-flex items-center gap-1">High Risk Alerts <ArrowUpDown size={11} /></span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sortedDepartments.map(d => {
                      const isRowSelected = selectedDept === d.department;
                      return (
                        <tr
                          key={d.department}
                          onClick={() => setSelectedDept(prev => (prev === d.department ? 'ALL' : d.department))}
                          className={`cursor-pointer transition-colors ${isRowSelected ? 'bg-indigo-50/70' : 'hover:bg-gray-50'}`}
                        >
                          <td className="py-3 px-4 font-bold text-gray-900">{d.department}</td>
                          <td className="py-3 px-4 font-semibold text-gray-700">{d.students}</td>
                          <td className="py-3 px-4 font-bold text-indigo-700">{d.avg_cgpa}</td>
                          <td className="py-3 px-4 font-semibold text-gray-700">{d.avg_attendance}%</td>
                          <td className="py-3 px-4">
                            <span className="bg-emerald-50 text-emerald-700 font-bold px-2.5 py-0.5 rounded-full text-[11px]">
                              {d.placement_ready_pct}% Eligible
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              d.high_risk > 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                            }`}>
                              {d.high_risk} Students
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InstitutionDashboard;
