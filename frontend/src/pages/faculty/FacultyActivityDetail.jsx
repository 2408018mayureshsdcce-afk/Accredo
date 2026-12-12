import React, { useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { Pencil, Printer, ArrowLeft, Trash2, Undo2 } from 'lucide-react';
import api from '../../services/api';
import { apiError } from '../../services/activityApi';
import { useActivity, ActivityDetails, DocumentList, ReviewTimeline, SectionCard, CompletenessChecklist } from '../../components/activity/ActivityView';
import ApprovalPipeline from '../../components/activity/ApprovalPipeline';
import StatusBadge from '../../components/activity/StatusBadge';
import { openPrintableReport } from '../../components/activity/printReport';
import { Alert, Spinner, SecondaryButton, PrimaryButton } from '../../components/activity/formFields';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const FacultyActivityDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { loading, error, data } = useActivity(id);
  const [msg, setMsg] = useState(location.state?.flash || '');
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner />;
  if (error) return <Alert>{error}</Alert>;
  const { activity: a, permissions, completeness } = data;

  const del = async () => {
    setBusy(true);
    try { await api.delete(`/activities/${a.id}`); navigate('/faculty/activities', { replace: true }); }
    catch (e) { setMsg(apiError(e)); setConfirmDel(false); setBusy(false); }
  };

  return (
    <div className="space-y-5">
      {msg && <Alert tone="success" onClose={() => setMsg('')}>{msg}</Alert>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to="/faculty/activities" className="text-xs text-brand-muted hover:text-brand-cyan inline-flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> My Activities</Link>
          <h2 className="mt-1 text-lg font-semibold text-slate-700">{a.title}</h2>
          <div className="mt-1 flex items-center gap-2"><StatusBadge status={a.status} /><span className="text-xs text-brand-muted">{a.activityCode}</span></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <SecondaryButton onClick={() => openPrintableReport(a, completeness) || setMsg('Please allow pop-ups to open the report.')}><Printer className="w-4 h-4" /> Report / PDF</SecondaryButton>
          {permissions.canDelete && <SecondaryButton onClick={() => setConfirmDel(true)} className="!text-rose-600"><Trash2 className="w-4 h-4" /> Delete</SecondaryButton>}
          {permissions.canEdit && <Link to={`/faculty/activities/${a.id}/edit`}><PrimaryButton><Pencil className="w-4 h-4" /> {a.status === 'Returned' ? 'Fix & resubmit' : 'Continue editing'}</PrimaryButton></Link>}
        </div>
      </div>

      {a.status === 'Returned' && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-5 py-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 uppercase tracking-wide"><Undo2 className="w-3.5 h-3.5" /> Returned by {a.returnedFromStage === 'hod' ? 'your HOD' : 'a reviewer'}</p>
          <p className="mt-1 text-sm text-rose-900">{a.returnRemarks}</p>
        </div>
      )}
      {a.stage === 'published' && <Alert tone="success">This activity is approved and published. It is now locked.</Alert>}

      <SectionCard title="Approval Progress"><ApprovalPipeline stage={a.stage} status={a.status} returnedFromStage={a.returnedFromStage} /></SectionCard>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          <ActivityDetails a={a} />
          <SectionCard title="Supporting Documents"><DocumentList activityId={a.id} documents={a.documents} onError={setMsg} /></SectionCard>
        </div>
        <div className="space-y-5">
          {permissions.canEdit && <SectionCard title="Submission Checklist"><CompletenessChecklist completeness={completeness} /></SectionCard>}
          <SectionCard title="Approval History"><ReviewTimeline reviews={a.reviews} /></SectionCard>
        </div>
      </div>
      <ConfirmDialog isOpen={confirmDel} onClose={() => setConfirmDel(false)} onConfirm={del} isLoading={busy} isDanger title="Delete draft?" message="This draft and its files will be permanently removed." confirmText="Delete draft" />
    </div>
  );
};

export default FacultyActivityDetail;
