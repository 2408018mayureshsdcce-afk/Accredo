import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Database,
  Search,
  Filter,
  Eye,
  FileText,
  FileSpreadsheet,
  Layers,
  Calendar,
  Building2,
  HardDrive,
  CheckCircle2,
  Download
} from 'lucide-react';
import { iqacDataService } from '../../services/iqacDataService';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/iqac/Pagination';

const CentralRepository = () => {
  const [entries, setEntries] = useState([]);
  const [hierarchy, setHierarchy] = useState([]);
  const [selectedCriterion, setSelectedCriterion] = useState('');
  const [selectedKi, setSelectedKi] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [search, setSearch] = useState('');
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const { user } = useAuth();
  const isCoordinator = user?.role?.name === 'IQAC Coordinator';
  const sourceLink = (entry) =>
    entry.entryType === 'Activity Report'
      ? `${isCoordinator ? '/iqac' : '/subincharge'}/activities/${entry.sourceId}`
      : isCoordinator
        ? `/iqac/metrics?reportId=${entry.sourceId}`
        : '/subincharge/my-reports';

  const fetchHierarchy = async () => {
    try {
      const res = await iqacDataService.getNaacHierarchy();
      if (res.success) {
        setHierarchy(res.hierarchy || []);
      }
    } catch (err) {
      console.error('Failed to load hierarchy:', err);
    }
  };

  const fetchEntries = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: 10,
        criterionId: selectedCriterion,
        keyIndicatorId: selectedKi,
        entryType: selectedType,
        search
      };
      const res = await iqacDataService.getRepositoryEntries(params);
      if (res.success) {
        setEntries(res.entries || []);
        setTotalCount(res.total || 0);
        setTotalPages(res.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to load repository entries:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHierarchy();
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [currentPage, selectedCriterion, selectedKi, selectedType]);

  const handleSearch = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchEntries();
  };

  const currentCriterionKIs = React.useMemo(() => {
    if (!selectedCriterion) return [];
    const crit = hierarchy.find(c => String(c.id) === String(selectedCriterion));
    return crit ? crit.keyIndicators : [];
  }, [selectedCriterion, hierarchy]);

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="bg-white p-5 rounded-xl border border-brand-border shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-brand-border gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
              <Database className="w-4 h-4 text-brand-cyan" />
              <span>Central NAAC Evidence Repository</span>
            </h2>
            <p className="text-xs text-brand-muted">
              Institutional digital quality archive structured across NAAC Criteria 1–10
            </p>
          </div>
          <span className="text-xs font-bold text-brand-cyan bg-cyan-50 px-2.5 py-1 rounded-lg border border-cyan-100 self-start sm:self-center">
            {totalCount} Total Archived Entries
          </span>
        </div>

        {/* Criterion Selector Pills (1–10) */}
        <div>
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
            Filter by Criterion (1–10):
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => {
                setSelectedCriterion('');
                setSelectedKi('');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                selectedCriterion === ''
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Criteria
            </button>
            {hierarchy.map((crit) => (
              <button
                key={crit.id}
                onClick={() => {
                  setSelectedCriterion(crit.id);
                  setSelectedKi('');
                  setCurrentPage(1);
                }}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  String(selectedCriterion) === String(crit.id)
                    ? 'bg-brand-cyan text-white shadow-sm font-bold'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title={crit.title}
              >
                Crit {crit.criterionNumber}
              </button>
            ))}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <form onSubmit={handleSearch} className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Search className="w-3.5 h-3.5" />
            </div>
            <input
              type="text"
              placeholder="Search title, metadata, tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </form>

          {/* Key Indicator Filter */}
          <div>
            <select
              value={selectedKi}
              onChange={(e) => {
                setSelectedKi(e.target.value);
                setCurrentPage(1);
              }}
              disabled={!selectedCriterion}
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan disabled:opacity-50"
            >
              <option value="">
                {selectedCriterion ? 'All Key Indicators in Criterion' : 'Select Criterion First'}
              </option>
              {currentCriterionKIs.map((ki) => (
                <option key={ki.id} value={ki.id}>
                  {ki.indicatorNumber}: {ki.title}
                </option>
              ))}
            </select>
          </div>

          {/* Entry Type Filter */}
          <div>
            <select
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            >
              <option value="">All Dossier Types</option>
              <option value="Activity Report">Forwarded Activity Reports</option>
              <option value="Metric Report">Compiled Metric Reports</option>
            </select>
          </div>
        </div>
      </div>

      {/* Entries List / Table */}
      <div className="bg-white rounded-xl border border-brand-border shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-brand-muted">Browsing central repository...</div>
        ) : entries.length === 0 ? (
          <EmptyState
            icon={Database}
            title="No archived repository entries match the current filter"
            description="Approved activities and finalized metric reports are automatically stored here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-brand-border text-left text-xs">
              <thead className="bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3">Archived Entry</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">NAAC Mapping</th>
                  <th className="px-4 py-3">Department / Scope</th>
                  <th className="px-4 py-3">Archived Date & Officer</th>
                  <th className="px-5 py-3 text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => {
                  const isActivity = entry.entryType === 'Activity Report';

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-3.5 max-w-sm">
                        <span className="font-bold text-slate-800 block truncate" title={entry.title}>
                          {entry.title}
                        </span>
                        <span className="text-[10px] text-brand-muted block mt-0.5">
                          Academic Cycle: {entry.academicYear}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isActivity
                            ? 'bg-cyan-50 text-brand-cyan border-cyan-200'
                            : 'bg-purple-50 text-purple-700 border-purple-200'
                        }`}>
                          {isActivity ? <FileText className="w-3 h-3" /> : <FileSpreadsheet className="w-3 h-3" />}
                          <span>{entry.entryType}</span>
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-bold text-slate-700 block">
                          Crit {entry.criterion?.criterionNumber} • Metric {entry.metric?.metricNumber}
                        </span>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[140px]">
                          {entry.criterion?.title}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-semibold text-slate-700 block">
                          {entry.department ? `${entry.department.code} - ${entry.department.name}` : 'Institutional Wide'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-slate-700 block font-mono text-[11px]">
                          {new Date(entry.storedAt).toLocaleDateString()}
                        </span>
                        <span className="text-[10px] text-brand-muted block">
                          By {entry.storedByUser?.fullName || 'IQAC Officer'}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <Link
                          to={sourceLink(entry)}
                          className="px-2.5 py-1 text-xs font-semibold text-brand-cyan bg-cyan-50 border border-cyan-200 rounded-lg hover:bg-cyan-100 inline-flex items-center space-x-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Open source</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </div>

    </div>
  );
};

export default CentralRepository;
