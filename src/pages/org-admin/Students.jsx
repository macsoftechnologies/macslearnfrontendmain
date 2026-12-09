import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Eye, Ban, Check, X, Video, Calendar, Clock, Award, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import usePagination from '../../hooks/usePagination';
import * as studentsApi from '../../api/students';
import * as regionsApi from '../../api/regions';
import * as programsApi from '../../api/programs';
import * as batchesApi from '../../api/academicBatches';
import * as semestersApi from '../../api/semesters';
import client from '../../api/client';
import DataTable from '../../components/ui/DataTable';
import Button from '../../components/ui/Button';
import SearchBar from '../../components/ui/SearchBar';
import StatusBadge from '../../components/ui/StatusBadge';
import Pagination from '../../components/ui/Pagination';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Input, { Field, Select, Textarea } from '../../components/ui/Input';
import StudentDrawer from './StudentDrawer';

export default function Students() {
  const [tab, setTab] = useState('active'); // 'active' | 'pending'
  const [modalOpen, setModalOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [deactivateTarget, setDeactivateTarget] = useState(null);

  // Two-Stage Interview State
  const [interviewModalTarget, setInterviewModalTarget] = useState(null);
  const [interviewForm, setInterviewForm] = useState({
    zoomMeetingUrl: '',
    scheduledDate: '',
    scheduledTime: '',
    interviewerNotes: '',
  });

  // Final Approval State
  const [approveModalTarget, setApproveModalTarget] = useState(null);
  const [approvalForm, setApprovalForm] = useState({
    programId: '',
    batchId: '',
    semesterId: '',
    admissionNotes: '',
  });

  const [programs, setPrograms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [regions, setRegions] = useState([]);
  const [regionId, setRegionId] = useState('');
  const [track, setTrack] = useState('');
  const [programId, setProgramId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [search, setSearch] = useState('');

  const activeList = usePagination(studentsApi.list, { search, regionId, track, programId, batchId }, 10);
  const pendingList = usePagination(studentsApi.listPending, { search, regionId }, 10);
  const list = tab === 'active' ? activeList : pendingList;
  const filteredBatches = approvalForm.programId
    ? batches.filter(b => b.programId === approvalForm.programId)
    : batches;

  useEffect(() => {
    // Load regions, programs, batches, semesters for admission assignment
    regionsApi.list().then(res => setRegions(res?.data?.data || res?.data || res || [])).catch(() => {});
    programsApi.list().then(res => setPrograms(res?.data || res || [])).catch(() => {});
    batchesApi.list().then(res => setBatches(res?.data?.data || res?.data || res || [])).catch(() => {});
    semestersApi.list().then(res => setSemesters(res?.data || res || [])).catch(() => {});
    
    // Check default org zoom link
    client.get('/organizations/me').then(res => {
      const defaultUrl = res.data?.data?.zoomConfig?.defaultMeetingUrl || '';
      if (defaultUrl) {
        setInterviewForm(f => ({ ...f, zoomMeetingUrl: defaultUrl }));
      }
    }).catch(() => {});
  }, []);

  const openInterviewModal = (student) => {
    const details = student.interviewDetails || {};
    setInterviewForm({
      zoomMeetingUrl: details.zoomMeetingUrl || '',
      scheduledDate: details.scheduledDate || new Date().toISOString().split('T')[0],
      scheduledTime: details.scheduledTime || '10:00 AM',
      interviewerNotes: details.interviewerNotes || '',
    });
    setInterviewModalTarget(student);
  };

  const [scheduledConfirmInfo, setScheduledConfirmInfo] = useState(null);

  const doScheduleInterview = async () => {
    try {
      const res = await studentsApi.scheduleInterview(interviewModalTarget._id || interviewModalTarget.id, interviewForm);
      const payload = res?.data?.data || res?.data || {};
      toast.success('Interview scheduled successfully!');
      if (payload.confirmLink) {
        setScheduledConfirmInfo({
          studentName: interviewModalTarget?.fullName,
          confirmLink: payload.confirmLink,
          zoomMeetingUrl: payload.zoomMeetingUrl || interviewForm.zoomMeetingUrl || '',
        });
      }
      setInterviewModalTarget(null);
      pendingList.refresh();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to schedule interview');
    }
  };

  
  const computeBatchOptionsForProgram = (prog, student = null) => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const year = now.getFullYear();

    const getProgShortcut = (name, title) => {
      const str = `${title || ''} ${name || ''}`.trim();
      if (/doctor\s*of\s*ministry|d\.?min/i.test(str)) return 'D.Min';
      if (/b\.?th\s*upgrader/i.test(str)) return 'M.Div (Upgrader)';
      if (/master\s*of\s*divinity|m\.?div/i.test(str)) return 'M.Div';
      if (/master\s*of\s*arts|ma-bs|biblical\s*studies/i.test(str)) return 'MA-BS';
      const acronym = (name || '').replace(/[^A-Za-z]/g, ' ').split(/\s+/).filter(Boolean).map(w => w[0]?.toUpperCase()).join('');
      return acronym.length >= 2 ? acronym : (name || 'PROG').slice(0, 6).toUpperCase();
    };

    const getCountryCode = (countryStr) => {
      if (!countryStr || typeof countryStr !== 'string') return 'IND';
      const c = countryStr.trim().toLowerCase();
      if (c.includes('india') || c === 'in' || c === 'ind') return 'IND';
      if (c.includes('united states') || c.includes('usa') || c === 'us' || c.includes('america')) return 'USA';
      if (c.includes('united kingdom') || c.includes('uk') || c === 'gbr' || c.includes('britain') || c.includes('england')) return 'GBR';
      if (c.includes('kenya') || c === 'ken') return 'KEN';
      if (c.includes('nigeria') || c === 'nga') return 'NGA';
      if (c.includes('philippines') || c === 'phl') return 'PHL';
      if (c.includes('canada') || c === 'can') return 'CAN';
      if (c.includes('australia') || c === 'aus') return 'AUS';
      if (c.includes('singapore') || c === 'sgp') return 'SGP';
      if (c.includes('south africa') || c === 'zaf') return 'ZAF';
      if (c.includes('ghana') || c === 'gha') return 'GHA';
      if (c.includes('malaysia') || c === 'mys') return 'MYS';
      if (c.includes('germany') || c === 'deu') return 'DEU';
      if (c.includes('korea') || c === 'kor') return 'KOR';
      if (c.includes('nepal') || c === 'npl') return 'NPL';
      if (c.includes('sri lanka') || c === 'lka') return 'LKA';
      if (c.includes('myanmar') || c === 'mmr') return 'MMR';
      if (c.includes('uae') || c.includes('emirates') || c === 'are') return 'ARE';
      const clean = countryStr.replace(/[^A-Za-z]/g, '').toUpperCase();
      return clean.length === 3 ? clean : (clean.length > 3 ? clean.slice(0, 3) : 'GLB');
    };

    let cp = student?.customProfile;
    while (typeof cp === 'string') {
      try { cp = JSON.parse(cp); } catch (e) { break; }
    }
    const country = cp?.countryLivingIn || cp?.countryOfCitizenship || student?.region?.name || 'India';
    const countryCode = getCountryCode(country);
    const track = (student?.ataStatus === 'ATA' || cp?.ataStatus === 'ATA') ? 'ATA' : 'NON-ATA';
    const progShortcut = getProgShortcut(prog?.name, prog?.degreeTitle);
    const season = (currentMonth >= 3 && currentMonth <= 7) ? 'Apr - Aug' : 'Sep - Mar';

    const primaryAutoBatch = `${progShortcut} - ${countryCode} - ${track} - ${season} ${year} Batch (Auto)`;
    const configuredOptions = [primaryAutoBatch.replace(' (Auto)', '')];

    return { primaryAutoBatch, configuredOptions };
  };

  const openApproveModal = (student) => {
    let cp = student.customProfile;
    while (typeof cp === 'string') {
      try { cp = JSON.parse(cp); } catch (e) { break; }
    }
    const rawProgVal = cp?.interestedCourse || student.programId || '';
    const prog = programs.find(p => 
      (p.id || p._id) === cp?.interestedCourse ||
      (p.id || p._id) === rawProgVal || 
      p.name?.toLowerCase().trim() === String(cp?.interestedCourse || '').toLowerCase().trim() ||
      p.name?.toLowerCase().trim() === String(rawProgVal).toLowerCase().trim()
    ) || programs[0] || null;

    const selectedProgId = prog ? (prog.id || prog._id) : '';
    const { primaryAutoBatch } = computeBatchOptionsForProgram(prog, student);
    const defaultAta = student.ataStatus || (student.regionId?.isAta ? 'ATA' : 'NON_ATA');

    setApprovalForm({
      registrationId: student.registrationId || cp?.registrationId || '',
      programId: selectedProgId,
      ataStatus: defaultAta,
      enrollmentTiming: 'PURCHASE', // 'PURCHASE' | 'IMMEDIATE'
      batchId: student.batchId || '',
      semesterId: student.semesterId || '',
      admissionNotes: 'Interview cleared. Application approved.',
      autoBatchName: primaryAutoBatch,
    });
    setApproveModalTarget(student);
  };

  const doFinalApprove = async () => {
    try {
      const payload = {
        ...approvalForm,
        deferEnrollmentUntilPurchase: approvalForm.enrollmentTiming === 'PURCHASE',
      };
      await studentsApi.approve(approveModalTarget._id || approveModalTarget.id, payload);
      toast.success('Student approved and enrolled successfully!');
      setApproveModalTarget(null);
      pendingList.refresh();
      activeList.refresh();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to approve student');
    }
  };

  const doReject = async () => {
    if (!rejectTarget) return;
    try {
      await studentsApi.reject(rejectTarget._id || rejectTarget.id, rejectReason);
      toast.success('Student application rejected');
      setRejectTarget(null);
      setRejectReason('');
      pendingList.refresh();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to reject student');
    }
  };

  const doDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      const nextStatus = deactivateTarget.status === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
      await studentsApi.update(deactivateTarget._id || deactivateTarget.id, { status: nextStatus });
      toast.success(`Student ${nextStatus === 'ACTIVE' ? 'activated' : 'deactivated'}`);
      setDeactivateTarget(null);
      activeList.refresh();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to update student');
    }
  };

  return (
    <div className="page stack" style={{ gap: 'var(--sp-6)' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Students & Admissions</h1>
          <p className="page-subtitle">Manage enrolled students, curriculum tracks, and 2-stage admission interviews.</p>
        </div>
        {tab === 'active' && (
          <Button icon={Plus} onClick={() => setModalOpen(true)}>Add Student</Button>
        )}
      </div>

      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--sp-3)' }}>
        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          <Button variant={tab === 'active' ? 'primary' : 'ghost'} onClick={() => { setTab('active'); }}>
            Active Enrolled ({activeList.meta.totalItems})
          </Button>
          <Button variant={tab === 'pending' ? 'primary' : 'ghost'} onClick={() => { setTab('pending'); }}>
            Pending Admissions ({pendingList.meta.totalItems})
          </Button>
        </div>
        <div style={{ display: 'flex', gap: 'var(--sp-3)', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 150 }}>
            <Select value={regionId} onChange={(e) => setRegionId(e.target.value)}>
              <option value="">All Regions</option>
              {regions.map((r) => (
                <option key={r.id || r._id} value={r.id || r._id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </div>
          <div style={{ minWidth: 140 }}>
            <Select value={track} onChange={(e) => setTrack(e.target.value)}>
              <option value="">All Tracks</option>
              <option value="ATA">ATA</option>
              <option value="NON_ATA">NON-ATA</option>
            </Select>
          </div>
          <div style={{ minWidth: 170 }}>
            <Select value={programId} onChange={(e) => setProgramId(e.target.value)}>
              <option value="">All Programs</option>
              {programs.map((p) => (
                <option key={p.id || p._id} value={p.id || p._id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <div style={{ minWidth: 180 }}>
            <Select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">All Batches</option>
              {batches.map((b) => (
                <option key={b.id || b._id} value={b.id || b._id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
          <div style={{ minWidth: 240 }}>
            <SearchBar value={search} onChange={setSearch} placeholder="Search by name, email…" />
          </div>
        </div>
      </div>

      {tab === 'active' ? (
        <DataTable
          loading={activeList.loading}
          emptyLabel="No active students found."
          columns={[
            { key: 'fullName', header: 'Full Name' },
            { 
              key: 'registrationId', 
              header: 'ATA Reg. No.', 
              render: (r) => r.registrationId ? (
                <span style={{ fontWeight: 700, color: '#4338ca', fontSize: '12px' }}>{r.registrationId}</span>
              ) : (
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontStyle: 'italic' }}>Not Set</span>
              )
            },
            { key: 'email', header: 'Email' },
            { 
              key: 'region', 
              header: 'Region', 
              render: (r) => {
                const regName = r.regionId?.name || r.region?.name;
                return regName ? (
                  <span style={{ padding: '3px 8px', borderRadius: '4px', background: '#f1f5f9', color: '#334155', fontWeight: 600, fontSize: '11px' }}>
                    {regName}
                  </span>
                ) : '—';
              }
            },
            { 
              key: 'ataStatus', 
              header: 'Track', 
              render: (r) => (
                <span style={{ padding: '3px 8px', borderRadius: '4px', background: r.ataStatus === 'ATA' ? '#e0e7ff' : '#f1f5f9', color: r.ataStatus === 'ATA' ? '#4338ca' : '#475569', fontWeight: 700, fontSize: '11px' }}>
                  {r.ataStatus === 'ATA' ? 'ATA' : 'NON-ATA'}
                </span>
              )
            },
            { key: 'mobile', header: 'Mobile', render: (r) => r.mobile || '—' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status || 'ACTIVE'} /> },
            { key: 'progress', header: 'Progress', render: (r) => r.programProgress ?? r.enrolledCoursesCount ?? r.enrolledCourses ?? 0 },
            { key: 'createdAt', header: 'Joined', render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—') },
            {
              key: 'actions', header: 'Actions', render: (r) => (
                <div className="row" style={{ gap: 6 }}>
                  <Link to={`/admin/students/${r._id || r.id}`}><Button size="sm" variant="ghost" icon={Eye}>View</Button></Link>
                  <Button size="sm" variant="outline" icon={Ban} onClick={() => setDeactivateTarget(r)}>
                    {r.status === 'INACTIVE' ? 'Activate' : 'Deactivate'}
                  </Button>
                </div>
              ),
            },
          ]}
          rows={activeList.items}
        />
      ) : (
        <DataTable
          loading={pendingList.loading}
          emptyLabel="No pending applications. You're all caught up."
          columns={[
            { key: 'fullName', header: 'Full Name' },
            { 
              key: 'registrationId', 
              header: 'ATA Reg. No.', 
              render: (r) => r.registrationId ? (
                <span style={{ fontWeight: 700, color: '#4338ca', fontSize: '12px' }}>{r.registrationId}</span>
              ) : (
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontStyle: 'italic' }}>Not Set</span>
              )
            },
            { key: 'email', header: 'Email' },
            { 
              key: 'region', 
              header: 'Region', 
              render: (r) => {
                const regName = r.regionId?.name || r.region?.name;
                return regName ? (
                  <span style={{ padding: '3px 8px', borderRadius: '4px', background: '#f1f5f9', color: '#334155', fontWeight: 600, fontSize: '11px' }}>
                    {regName}
                  </span>
                ) : '—';
              }
            },
            { 
              key: 'ataStatus', 
              header: 'Track', 
              render: (r) => (
                <span style={{ padding: '3px 8px', borderRadius: '4px', background: r.ataStatus === 'ATA' ? '#e0e7ff' : '#f1f5f9', color: r.ataStatus === 'ATA' ? '#4338ca' : '#475569', fontWeight: 700, fontSize: '11px' }}>
                  {r.ataStatus === 'ATA' ? 'ATA' : 'NON-ATA'}
                </span>
              )
            },
            { 
              key: 'interviewStatus', 
              header: 'Interview Stage', 
              render: (r) => {
                const s = r.interviewStatus || 'PENDING';
                let color = '#d97706';
                let bg = '#fef3c7';
                let text = 'Interview: Pending';
                if (s === 'SCHEDULED') {
                  color = '#2563eb';
                  bg = '#dbeafe';
                  text = 'Interview: Scheduled';
                } else if (s === 'COMPLETED') {
                  color = '#16a34a';
                  bg = '#dcfce7';
                  text = 'Interview: Done';
                }
                return (
                  <span style={{ padding: '3px 8px', borderRadius: '4px', background: bg, color: color, fontWeight: 700, fontSize: '11px' }}>
                    {text}
                  </span>
                );
              }
            },
            { key: 'createdAt', header: 'Registered On', render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—') },
            {
              key: 'actions', header: 'Actions', render: (r) => {
                const isScheduled = r.interviewStatus === 'SCHEDULED' || r.interviewStatus === 'COMPLETED';
                return (
                  <div className="row" style={{ gap: 6 }}>
                    <Link to={`/admin/students/${r._id || r.id}`}><Button size="sm" variant="ghost" icon={Eye}>View</Button></Link>
                    
                    {/* Stage 1: Schedule Interview */}
                    <Button 
                      size="sm" 
                      variant={isScheduled ? 'outline' : 'primary'} 
                      icon={Video} 
                      onClick={() => openInterviewModal(r)}
                    >
                      {isScheduled ? 'Edit Interview' : 'Schedule Interview'}
                    </Button>

                    {/* Stage 2: Final Approve */}
                    <Button 
                      size="sm" 
                      variant="secondary" 
                      icon={Check} 
                      onClick={() => openApproveModal(r)}
                    >
                      Approve & Enroll
                    </Button>

                    <Button size="sm" variant="danger" icon={X} onClick={() => setRejectTarget(r)}>Reject</Button>
                  </div>
                );
              },
            },
          ]}
          rows={pendingList.items}
        />
      )}

      <Pagination currentPage={list.page} totalPages={list.meta.totalPages} totalItems={list.meta.totalItems} onChange={list.setPage} />

      {/* MODAL 1: STAGE 1 - SCHEDULE ZOOM INTERVIEW */}
      <Modal 
        open={!!interviewModalTarget} 
        onClose={() => setInterviewModalTarget(null)} 
        title="Schedule Admission Interview" 
        subtitle={`Candidate: ${interviewModalTarget?.fullName} (${interviewModalTarget?.email})`} 
        width={560}
      >
        <div className="stack" style={{ gap: '1.25rem' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: 0 }}>
            Enter the Zoom meeting link and schedule time. Both candidate and administration can use this link for the admission interview.
          </p>

          <Field label="Zoom Meeting URL (optional — auto-created if left blank)">
            <Input 
              value={interviewForm.zoomMeetingUrl} 
              onChange={(e) => setInterviewForm(f => ({ ...f, zoomMeetingUrl: e.target.value }))} 
              placeholder="Leave blank to auto-create Zoom meeting, or paste https://zoom.us/j/..." 
            />
          </Field>

          <div className="form-grid">
            <Field label="Scheduled Date" required>
              <Input 
                type="date" 
                value={interviewForm.scheduledDate} 
                onChange={(e) => setInterviewForm(f => ({ ...f, scheduledDate: e.target.value }))} 
              />
            </Field>
            <Field label="Scheduled Time" required>
              <Input 
                type="text" 
                value={interviewForm.scheduledTime} 
                onChange={(e) => setInterviewForm(f => ({ ...f, scheduledTime: e.target.value }))} 
                placeholder="10:30 AM IST" 
              />
            </Field>
          </div>

          <Field label="Interviewer Notes / Panel">
            <Textarea 
              rows={2} 
              value={interviewForm.interviewerNotes} 
              onChange={(e) => setInterviewForm(f => ({ ...f, interviewerNotes: e.target.value }))} 
              placeholder="e.g. Panel: Academic Dean & Faculty" 
            />
          </Field>

          <div className="row" style={{ justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
            <Button variant="outline" onClick={() => setInterviewModalTarget(null)}>Cancel</Button>
            <Button variant="primary" icon={Calendar} onClick={doScheduleInterview}>Save & Schedule</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!scheduledConfirmInfo}
        onClose={() => setScheduledConfirmInfo(null)}
        title="Interview Scheduled — Student Confirmation Link"
        subtitle={scheduledConfirmInfo ? `Share this one-time confirmation link with ${scheduledConfirmInfo.studentName}` : ''}
      >
        {scheduledConfirmInfo && (
          <div className="stack" style={{ gap: '0.85rem' }}>
            <Field label="One-Time Confirmation Link">
              <div className="row" style={{ gap: '8px' }}>
                <Input value={scheduledConfirmInfo.confirmLink} readOnly />
                <Button
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(scheduledConfirmInfo.confirmLink);
                    toast.success('Confirmation link copied!');
                  }}
                >
                  Copy
                </Button>
              </div>
            </Field>
            {scheduledConfirmInfo.zoomMeetingUrl && (
              <Field label="Zoom Meeting URL">
                <Input value={scheduledConfirmInfo.zoomMeetingUrl} readOnly />
              </Field>
            )}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button variant="primary" onClick={() => setScheduledConfirmInfo(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 2: STAGE 2 - FINAL APPROVAL & ADMISSION */}
      <Modal 
        open={!!approveModalTarget} 
        onClose={() => setApproveModalTarget(null)} 
        title="Final Admission Approval" 
        subtitle={`Approve admission for: ${approveModalTarget?.fullName}`} 
        width={500}
      >
        <div className="stack" style={{ gap: '1.25rem' }}>
          <div style={{ padding: '0.75rem 1rem', background: 'var(--bg-surface-muted, #f8fafc)', border: '1px solid var(--border-subtle, #e2e8f0)', borderRadius: '8px', fontSize: '0.88rem' }}>
            <strong>Track:</strong> {approveModalTarget?.ataStatus === 'ATA' ? 'ATA (Asia Theological Association)' : 'NON-ATA'} | <strong>Interview Status:</strong> {approveModalTarget?.interviewStatus || 'PENDING'}
          </div>

          <Field label="Admitted Program" required>
            <Select 
              value={approvalForm.programId} 
              onChange={(e) => setApprovalForm(f => ({ ...f, programId: e.target.value }))}
              required
            >
              <option value="">-- Select Program --</option>
              {programs.map(p => <option key={p.id || p._id} value={p.id || p._id}>{p.name}</option>)}
            </Select>
          </Field>

          <Field label="Track (ATA / NON-ATA)" required>
            <Select
              value={approvalForm.ataStatus || 'NON_ATA'}
              onChange={(e) => setApprovalForm(f => ({ ...f, ataStatus: e.target.value }))}
            >
              <option value="ATA">ATA (Asia Theological Association)</option>
              <option value="NON_ATA">NON-ATA</option>
            </Select>
          </Field>

          <Field label="ATA Reg. No. (Optional)">
            <Input 
              value={approvalForm.registrationId} 
              onChange={(e) => setApprovalForm(f => ({ ...f, registrationId: e.target.value }))}
              placeholder="e.g. 2026/ATA/0042"
            />
          </Field>

          <Field label="Admission / Interview Remarks">
            <Textarea 
              rows={3} 
              value={approvalForm.admissionNotes} 
              onChange={(e) => setApprovalForm(f => ({ ...f, admissionNotes: e.target.value }))} 
              placeholder="e.g. Interview cleared. Application approved." 
            />
          </Field>

          <div className="row" style={{ justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
            <Button variant="outline" onClick={() => setApproveModalTarget(null)}>Cancel</Button>
            <Button variant="secondary" icon={Check} onClick={doFinalApprove}>Confirm & Activate Student</Button>
          </div>
        </div>
      </Modal>

      {/* REJECT MODAL */}
      <Modal open={!!rejectTarget} onClose={() => setRejectTarget(null)} title="Reject Student" subtitle={rejectTarget?.fullName} width={420}>
        <div className="stack">
          <Field label="Reason for rejection" required>
            <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} placeholder="Explain why this application is being rejected…" />
          </Field>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={doReject} disabled={!rejectReason.trim()}>Confirm Reject</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deactivateTarget}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={doDeactivate}
        title={deactivateTarget?.status === 'INACTIVE' ? 'Activate this student?' : 'Deactivate this student?'}
        description={`${deactivateTarget?.fullName} will ${deactivateTarget?.status === 'INACTIVE' ? 'regain' : 'lose'} access to their account.`}
        confirmLabel={deactivateTarget?.status === 'INACTIVE' ? 'Activate' : 'Deactivate'}
        danger={deactivateTarget?.status !== 'INACTIVE'}
      />

      <StudentDrawer
        open={!!modalOpen}
        onClose={() => setModalOpen(false)}
        student={typeof modalOpen === 'object' ? modalOpen : null}
        onCreated={() => {
          setModalOpen(false);
          list.refresh();
        }}
      />
    </div>
  );
}
