import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  FileSpreadsheet,
  Filter,
  CheckCircle2,
  AlertCircle,
  Layers,
  Award
} from 'lucide-react';
import { iqacDataService } from '../../services/iqacDataService';
import Badge from '../../components/common/Badge';

const ReportsExport = () => {
  const [reportData, setReportData] = useState([]);
  const [hierarchy, setHierarchy] = useState([]);
  const [selectedCriterion, setSelectedCriterion] = useState('');
  const [academicYear, setAcademicYear] = useState(''); // '' = the active academic year
  const [years, setYears] = useState([]);
  const [shownYear, setShownYear] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const [repRes, hierRes] = await Promise.all([
        iqacDataService.getReportsOverview({ criterionId: selectedCriterion || undefined, academicYear: academicYear || undefined }),
        iqacDataService.getNaacHierarchy()
      ]);

      if (repRes.success) {
        setReportData(repRes.data || []);
        setYears(repRes.academicYears || []);
        setShownYear(repRes.academicYear || '');
      }
      if (hierRes.success) {
        setHierarchy(hierRes.hierarchy || []);
      }
    } catch (err) {
      console.error('Failed to load reports overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [selectedCriterion, academicYear]);

  // Export CSV
  const handleExportCSV = () => {
    if (reportData.length === 0) return;

    const headers = [
      'Criterion Number',
      'Criterion Title',
      'Key Indicator',
      'Metric Number',
      'Metric Name',
      'Metric Type',
      'Weightage',
      'Stored Activities',
      'Stored Metric Reports',
      'Total Evidence Count',
      'Compliance Status'
    ];

    const rows = reportData.map(r => [
      r.criterionNumber,
      `"${String(r.criterionTitle).replace(/"/g, '""')}"`,
      r.keyIndicatorNumber,
      r.metricNumber,
      `"${r.metricName.replace(/"/g, '""')}"`,
      r.metricType,
      r.weightage || '',
      r.storedActivities,
      r.storedMetricReports,
      r.totalEvidenceCount,
      r.complianceStatus
    ]);

    // Blob download (a data: URI would break on '#'); BOM so Excel reads UTF-8 correctly.
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `NAAC_Accreditation_Report_${(shownYear || 'current').replace(/–/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Export / Print PDF
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-brand-border gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
              <BarChart3 className="w-4 h-4 text-brand-cyan" />
              <span>Criterion-wise & Metric-wise Accreditation Reports</span>
            </h2>
            <p className="text-xs text-brand-muted">
              Consolidated NAAC compliance audit across Criteria 1–10 with Excel and PDF export
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleExportCSV}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm transition-all flex items-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel / CSV</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold shadow-sm transition-all flex items-center space-x-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Select NAAC Criterion (1–10)
            </label>
            <select
              value={selectedCriterion}
              onChange={(e) => setSelectedCriterion(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            >
              <option value="">All 10 Criteria (Full Institutional Dossier)</option>
              {hierarchy.map((crit) => (
                <option key={crit.id} value={crit.id}>
                  Criterion {crit.criterionNumber}: {crit.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Academic Assessment Year
            </label>
            <select
              value={academicYear || shownYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            >
              {years.length === 0 && <option value={shownYear}>{shownYear || 'Loading…'}</option>}
              {years.map((y) => (
                <option key={y.yearName} value={y.yearName}>{y.yearName}{y.isActive ? ' (Active Cycle)' : ''}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Printable Report Header (Visible only on print) */}
      <div className="hidden print:block text-center pb-4 border-b border-slate-300">
        <h1 className="text-xl font-bold text-slate-900">ACCREDO Institutional Quality & Evidence System</h1>
        <p className="text-xs text-slate-600">NAAC Accreditation Assessment Report • Academic Year {shownYear}</p>
        <p className="text-[10px] text-slate-400 mt-1">Generated by Internal Quality Assurance Cell (IQAC) on {new Date().toLocaleDateString()}</p>
      </div>

      {/* Reports Table */}
      <div className="bg-white rounded-xl border border-brand-border shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-brand-muted">Aggregating accreditation data across criteria...</div>
        ) : reportData.length === 0 ? (
          <div className="py-12 text-center text-xs text-brand-muted">No criteria report data found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-brand-border text-left text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Criterion</th>
                  <th className="px-3 py-3">Metric No.</th>
                  <th className="px-4 py-3">Metric Description</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3 text-center">Weight</th>
                  <th className="px-3 py-3 text-center">Activities</th>
                  <th className="px-3 py-3 text-center">KMI Reports</th>
                  <th className="px-3 py-3 text-center">Total Evidence</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                      Crit {row.criterionNumber}
                    </td>
                    <td className="px-3 py-3 font-mono font-bold text-brand-cyan whitespace-nowrap">
                      {row.metricNumber}
                    </td>
                    <td className="px-4 py-3 max-w-md">
                      <span className="font-medium text-slate-800 block truncate" title={row.metricName}>
                        {row.metricName}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        KI {row.keyIndicatorNumber}: {row.keyIndicatorTitle}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <Badge variant={row.metricType}>{row.metricType.includes('Qual') ? 'QlM' : 'QnM'}</Badge>
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-slate-700">
                      {row.weightage ?? '—'}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-brand-cyan">
                      {row.storedActivities}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-purple-600">
                      {row.storedMetricReports}
                    </td>
                    <td className="px-3 py-3 text-center font-extrabold text-slate-800">
                      {row.totalEvidenceCount}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Badge variant={row.complianceStatus}>{row.complianceStatus}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportsExport;
