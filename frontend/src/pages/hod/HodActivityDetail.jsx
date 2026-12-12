import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, ClipboardCheck } from 'lucide-react';
import { useActivity, ActivityDetails, DocumentList, ReviewTimeline, SectionCard } from '../../components/activity/ActivityView';
import ApprovalPipeline from '../../components/activity/ApprovalPipeline';
import StatusBadge from '../../components/activity/StatusBadge';
import { openPrintableReport } from '../../components/activity/printReport';
import { Alert, Spinner, SecondaryButton, PrimaryButton } from '../../components/activity/formFields';

const HodActivityDetail = () => {
  const { id } = useParams();
  const { loading, error, data } = useActivity(id);
  const [msg, setMsg] = useState('');
  if (loading) return <Spinner />;
  if (error) return <Alert>{error}</Alert>;
  const { activity: a, permissions, completeness } = data;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to="/hod/activities" className="text-xs text-brand-muted hover:text-brand-cyan inline-flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> Department Activities</Link>
          <h2 className="mt-1 text-lg font-semibold text-slate-700">{a.title}</h2>
          <p className="mt-1 text-xs text-brand-muted flex items-center gap-2 flex-wrap"><StatusBadge status={a.status} /> {a.activityCode} · {a.faculty?.fullName}</p>
        </div>
        <div className="flex gap-2">
          <SecondaryButton onClick={() => openPrintableReport(a, completeness) || setMsg('Please allow pop-ups to open the report.')}><Printer className="w-4 h-4" /> Report / PDF</SecondaryButton>
          {permissions.canReview && <Link to={`/hod/reviews/${a.id}`}><PrimaryButton><ClipboardCheck className="w-4 h-4" /> Review now</PrimaryButton></Link>}
        </div>
      </div>
      {msg && <Alert onClose={() => setMsg('')}>{msg}</Alert>}
      {a.status === 'Returned' && <Alert tone="warn"><b>Returned to faculty:</b> {a.returnRemarks}</Alert>}
      <SectionCard title="Approval Progress"><ApprovalPipeline stage={a.stage} status={a.status} returnedFromStage={a.returnedFromStage} /></SectionCard>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 space-y-5">
          <ActivityDetails a={a} />
          <SectionCard title="Supporting Documents"><DocumentList activityId={a.id} documents={a.documents} onError={setMsg} /></SectionCard>
        </div>
        <SectionCard title="Approval History"><ReviewTimeline reviews={a.reviews} /></SectionCard>
      </div>
    </div>
  );
};

export default HodActivityDetail;
