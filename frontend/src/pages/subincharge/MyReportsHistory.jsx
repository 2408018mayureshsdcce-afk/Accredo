import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSpreadsheet,
  Clock,
  Search,
  Filter,
  Eye,
  Edit3,
  CheckCircle2,
  AlertCircle,
  FileText,
  RotateCcw,
  ArrowRight,
  History,
  Layers
} from 'lucide-react';
import { subInchargeDataService } from '../../services/subInchargeDataService';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import StatusTimeline from '../../components/iqac/StatusTimeline';

const MyReportsHistory = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // Selected report for timeline modal
  const [timelineReport, setTimelineReport] = useState(null);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await subInchargeDataService.getMetricReports({
        status: statusFilter,
        search
      });
      if (res.success) {
        setReports(res.reports || []);
      }
    } catch (err) {
      console.error('Failed to fetch metric reports history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchReports();
  };

  const statusTabs = [
    { label: 'All Reports', value: '' },
    { label: 'Compiled Drafts', value: 'Compiled' },
    { label: 'Submitted to Coordinator', value: 'Submitted to Coordinator' },
    { label: 'Under Evaluation', value: 'Under Evaluation' },
    { label: 'Returned', value: 'Returned' },
    { label: 'Finalized Dossiers', value: 'Finalized' }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-brand-border gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-muted">
              <span>Workflow Step 8–9 & 13</span>
              <span>&bull;</span>
              <span>Metric Dossier Archive</span>
            </div>
            <h1 className="text-xl font-bold text-brand-dark flex items-center gap-2 mt-1">
              <FileSpreadsheet className="w-5 h-5 text-brand-cyan" />
              <span>Metric Reports & Submissions Archive</span>
            </h1>
            <p className="text-xs text-brand-muted mt-0.5">
              Comprehensive audit trail of all compiled metric reports, submission statuses, version histories, and Coordinator decisions.
            </p>
          </div>
          <Link
            to="/subincharge/report-builder"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-cyan hover:bg-cyan-600 text-white text-xs font-bold shadow-sm self-start sm:self-auto"
          >
            <span>+ Build New Report</span>
          </Link>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-2 pt-4 overflow-x-auto">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                statusFilter === tab.value
                  ? 'bg-brand-cyan text-white shadow-xs'
                  : 'bg-gray-100 hover:bg-gray-200 text-brand-muted'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-brand-border shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-brand-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by metric code or report title..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-brand-border bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan text-brand-dark"
          />
        </form>

        <span className="text-xs text-brand-muted font-medium self-end md:self-auto">
          Showing <strong>{reports.length}</strong> reports
        </span>
      </div>

      {/* Reports Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-xl border border-brand-border">
          <div className="w-10 h-10 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-brand-muted mt-3">Loading metric reports archive...</p>
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No Metric Reports Found"
          description="No compiled metric reports match your selected criteria. Verify sub-metrics and compile them into reports to start tracking here."
          action={
            <Link
              to="/subincharge/verify-compile"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-cyan hover:bg-cyan-600 text-white text-xs font-semibold shadow-sm"
            >
              <span>Go to Verify & Compile</span>
            </Link>
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-brand-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-brand-border bg-gray-50 text-[11px] font-semibold text-brand-muted uppercase">
                  <th className="py-3 px-4">Metric</th>
                  <th className="py-3 px-4">Report Title & Observations</th>
                  <th className="py-3 px-4 text-center">Version</th>
                  <th className="py-3 px-4 text-center">Academic Year</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Audit Trail</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border text-xs">
                {reports.map((report) => (
                  <tr key={report.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-bold text-brand-dark block">
                        Metric {report.metric?.metricNumber || 'N/A'}
                      </span>
                      <span className="text-[10px] text-brand-muted">
                        Criterion {report.metric?.keyIndicator?.criterionId || report.criterionId || '-'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 max-w-md">
                      <h4 className="font-bold text-brand-dark line-clamp-1">{report.title}</h4>
                      <p className="text-brand-muted text-[11px] line-clamp-1 mt-0.5">
                        {report.observations || 'No observations recorded.'}
                      </p>
                      {report.coordinatorSuggestions && report.status === 'Returned' && (
                        <span className="inline-block mt-1 text-[10px] font-medium text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                          Feedback: {report.coordinatorSuggestions.substring(0, 45)}...
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700">
                        v{report.version || 1}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center font-medium text-brand-dark">
                      {report.academicYear}
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge status={report.status} />
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => setTimelineReport(report)}
                        className="inline-flex items-center gap-1 text-[11px] text-brand-cyan hover:underline font-semibold"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>{(report.history || report.reviewHistory)?.length || 1} Events</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        {report.status === 'Returned' ? (
                          <Link
                            to="/subincharge/returned-reports"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Revise</span>
                          </Link>
                        ) : report.status === 'Compiled' ? (
                          <Link
                            to={`/subincharge/report-builder?reportId=${report.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-brand-cyan border border-cyan-200 text-xs font-semibold"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Continue</span>
                          </Link>
                        ) : (
                          <Link
                            to={`/subincharge/report-builder?reportId=${report.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-brand-border hover:bg-gray-50 text-xs font-medium text-brand-dark"
                          >
                            <Eye className="w-3.5 h-3.5 text-brand-muted" />
                            <span>View</span>
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Timeline Modal */}
      {timelineReport && (
        <Modal
          isOpen={Boolean(timelineReport)}
          onClose={() => setTimelineReport(null)}
          title={`Review Audit Trail: Metric ${timelineReport.metric?.metricNumber}`}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg text-xs space-y-1">
              <span className="font-bold text-brand-dark block">{timelineReport.title}</span>
              <span className="text-brand-muted">Version v{timelineReport.version || 1} &bull; Academic Year: {timelineReport.academicYear}</span>
            </div>

            <StatusTimeline history={timelineReport.history || timelineReport.reviewHistory || []} />

            <div className="pt-3 border-t border-brand-border text-right">
              <button
                type="button"
                onClick={() => setTimelineReport(null)}
                className="px-4 py-2 text-xs font-medium text-brand-dark hover:bg-gray-100 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default MyReportsHistory;
