import React, { useEffect, useState, useMemo } from 'react';
import { 
  FileCheck2, GraduationCap, CheckCircle2, Clock, 
  BookOpen, Award, TrendingUp, AlertCircle, Sparkles, FolderTree,
  FileText, Plus, Download, ExternalLink, UploadCloud
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import * as resultsApi from '../../api/results';
import * as transcriptsApi from '../../api/transcripts';
import * as studentsApi from '../../api/students';
import * as programsApi from '../../api/programs';
import * as dminApi from '../../api/dmin';
import client, { buildStaticUrl } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import DataTable from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import PageLoader from '../../components/ui/PageLoader';
import Tabs from '../../components/ui/Tabs';
import { Card } from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import Input, { Field, Textarea } from '../../components/ui/Input';
import FileUploader from '../../components/ui/FileUploader';

const getGPA = (grade) => {
  const map = {
    'A+': 4.3, 'A': 4.0, 'A-': 3.7,
    'B+': 3.3, 'B': 3.0, 'B-': 2.7,
    'C+': 2.3, 'C': 2.0, 'C-': 1.7,
    'F': 0.0, 'F+': 0.0
  };
  return map[grade] || 0.0;
};

export default function Results() {
  const { user } = useAuth();
  const userId = user?.id || user?.userId || user?._id;

  const [results, setResults] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [videoQuizzes, setVideoQuizzes] = useState([]);
  const [transcripts, setTranscripts] = useState({ grades: [], totalCredits: 0, averageScore: 0 });
  const [enrollments, setEnrollments] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [allProgramsList, setAllProgramsList] = useState([]);
  const [dminSubmissions, setDminSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // D.Min Submission Modal
  const [dminModalOpen, setDminModalOpen] = useState(false);
  const [submittingDmin, setSubmittingDmin] = useState(false);
  const [dminForm, setDminForm] = useState({
    modularTitle: '',
    documentUrl: '',
    documentName: '',
    fileSizeBytes: 0,
  });

  const [currentUserData, setCurrentUserData] = useState(null);

  // Default tab is 'progress' so students immediately see how many are done vs pending!
  const [activeTab, setActiveTab] = useState('progress');

  const fetchDminSubmissions = async () => {
    try {
      const res = await dminApi.list();
      const list = res?.data || res || [];
      setDminSubmissions(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error('Failed to load D.Min submissions', e);
    }
  };

  useEffect(() => {
    if (!userId) return;

    Promise.allSettled([
      resultsApi.myResults(),
      resultsApi.myAttempts(),
      resultsApi.myVideoQuizzes(),
      transcriptsApi.getMyGrades(),
      studentsApi.getEnrollments(userId),
      client.get(`/students/${userId}/programs`),
      programsApi.list({ limit: 100 }),
      dminApi.list().catch(() => ({ data: [] })),
      client.get('/users/me').catch(() => null),
    ]).then(([res1, res2, res3, res4, res5, res6, res7, res8, resMe]) => {
      if (res1.status === 'fulfilled') setResults(res1.value.data?.data || []);
      if (res2.status === 'fulfilled') setAttempts(res2.value.data?.data || []);
      if (res3.status === 'fulfilled') setVideoQuizzes(res3.value.data?.data || []);
      if (res4.status === 'fulfilled') {
        const payload = res4.value?.data?.grades ? res4.value.data : (res4.value?.grades ? res4.value : { grades: [], totalCredits: 0, averageScore: 0 });
        setTranscripts(payload);
      }
      if (res5.status === 'fulfilled') setEnrollments(res5.value.data?.data || []);
      if (res6.status === 'fulfilled') {
        const progs = res6.value.data?.data || res6.value.data;
        setPrograms(Array.isArray(progs) ? progs : []);
      }
      if (res7 && res7.status === 'fulfilled') {
        const allP = res7.value.data?.data || res7.value.data;
        setAllProgramsList(Array.isArray(allP) ? allP : []);
      }
      if (res8 && res8.status === 'fulfilled') {
        const dminList = res8.value?.data || res8.value || [];
        setDminSubmissions(Array.isArray(dminList) ? dminList : []);
      }
      if (resMe && resMe.status === 'fulfilled') {
        const meData = resMe.value?.data?.data || resMe.value?.data;
        setCurrentUserData(meData);
      }
      setLoading(false);
    });
  }, [userId]);

  if (loading) return <PageLoader />;

  // Safely unwrap customProfile
  let rawCp = currentUserData?.customProfile || user?.customProfile;
  while (typeof rawCp === 'string') {
    try { rawCp = JSON.parse(rawCp); } catch (e) { break; }
  }
  const interestedCourseId = rawCp?.interestedCourse;

  // Progress Calculation
  const programEnrollments = enrollments.filter(e => e.programId || e.program);
  const completedEnrollments = enrollments.filter(e => e.status === 'COMPLETED' || (e.progressPercentage ?? 0) >= 100);

  const effectiveProgramId = 
    currentUserData?.programId || 
    user?.programId || 
    enrollments.find(e => e.programId && !e.courseId)?.programId ||
    programs[0]?.program_id ||
    programs[0]?.id ||
    interestedCourseId;

  const matchedProgram = allProgramsList.find(p => 
    (effectiveProgramId && (p.id === effectiveProgramId || p._id === effectiveProgramId)) ||
    (user?.programId && (p.id === user?.programId || p._id === user?.programId)) ||
    (interestedCourseId && (p.id === interestedCourseId || p._id === interestedCourseId)) ||
    (interestedCourseId && p.name?.toLowerCase().trim() === String(interestedCourseId).toLowerCase().trim())
  );

  const primaryProgram = 
    matchedProgram || 
    (programs[0]?.program ? programs[0].program : programs[0]) || 
    (enrollments[0]?.program ? enrollments[0].program : null);

  const isDMin =
    primaryProgram?.programType === 'THESIS_BASED' ||
    currentUserData?.programType === 'THESIS_BASED' ||
    user?.programType === 'THESIS_BASED';
  const totalProgramSubjects =
    (isDMin ? primaryProgram?.requiredModules : null) ||
    primaryProgram?.totalSubjects ||
    (isDMin ? 10 : 30);

  const approvedDMinCount = dminSubmissions.filter(s => s.status === 'APPROVED').length;
  const completedSubjectsCount = isDMin ? approvedDMinCount : completedEnrollments.length;
  const pendingSubjectsCount = Math.max(0, totalProgramSubjects - completedSubjectsCount);
  const progressPercent = totalProgramSubjects > 0 ? Math.min(100, Math.round((completedSubjectsCount / totalProgramSubjects) * 100)) : 0;

  // Grade Totals
  let totalMarks = 0;
  let totalCredits = 0;
  let totalGradePointsWeighted = 0;
  (transcripts?.grades || []).forEach(g => {
    const credits = Number(g.course?.credits || 0);
    totalCredits += credits;
    totalMarks += Number(g.totalScore || 0);
    const pts = getGPA(g.grade);
    totalGradePointsWeighted += pts * (credits || 1);
  });
  const cumulativeGPA = totalCredits > 0 ? (totalGradePointsWeighted / totalCredits).toFixed(1) : '0.0';

  const handleCreateDMinSubmission = async (e) => {
    if (e) e.preventDefault();
    if (!dminForm.modularTitle?.trim()) {
      toast.error('Please enter the modular research paper title');
      return;
    }
    if (!dminForm.documentUrl) {
      toast.error('Please upload your research paper document');
      return;
    }

    setSubmittingDmin(true);
    try {
      await dminApi.create({
        modularTitle: dminForm.modularTitle.trim(),
        documentUrl: dminForm.documentUrl,
        documentName: dminForm.documentName || 'Modular Research Paper',
        fileSizeBytes: dminForm.fileSizeBytes || 0,
        programId: primaryProgram?.id || primaryProgram?._id || user?.programId,
      });
      toast.success('Modular research paper submitted successfully for faculty evaluation!');
      setDminModalOpen(false);
      setDminForm({
        modularTitle: '',
        documentUrl: '',
        documentName: '',
        fileSizeBytes: 0,
      });
      await fetchDminSubmissions();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to submit modular research paper');
    } finally {
      setSubmittingDmin(false);
    }
  };

  // Degrees with research-only focus (D.Min) do not use in-video quizzes or MCQ exams
  const tabsList = isDMin ? [
    { key: 'progress', label: 'Doctoral Progress & Status', icon: GraduationCap },
    { key: 'dmin', label: `Modular Dissertations & Papers (${dminSubmissions.length})`, icon: FileText },
    { key: 'transcripts', label: 'Official Grades & Transcripts', icon: Award },
    { key: 'final', label: 'Evaluation Results', icon: FileCheck2 },
  ] : [
    { key: 'progress', label: 'Degree Progress & Status', icon: GraduationCap },
    { key: 'transcripts', label: 'Official Grades & Transcripts', icon: Award },
    { key: 'final', label: 'Final Exam Results', icon: FileCheck2 },
    { key: 'attempts', label: 'Exam & Quiz Attempts', icon: BookOpen },
    { key: 'video', label: 'In-Video Quizzes', icon: TrendingUp },
  ];

  return (
    <div className="page" style={{ maxWidth: '1200px', margin: '0 auto' }}>
      <div className="page-head" style={{ marginBottom: 'var(--sp-6)' }}>
        <div>
          <span className="page-eyebrow">Academic Performance & Records</span>
          <h1 className="page-title">
            {isDMin ? 'Doctoral Progress & Research Records' : 'My Results & Degree Progress'}
          </h1>
          <p className="page-subtitle">
            {isDMin 
              ? 'Track your 10 modular project dissertations, research methodology evaluations, and accredited doctoral standing.' 
              : 'Track your degree completion, completed vs pending subjects, and comprehensive examination grades.'}
          </p>
        </div>
      </div>

      <div style={{ marginBottom: 'var(--sp-6)' }}>
        <Tabs
          tabs={tabsList}
          active={activeTab}
          onChange={setActiveTab}
        />
      </div>

      {/* TAB 1: DEGREE / DOCTORAL PROGRESS & STATUS */}
      {activeTab === 'progress' && (
        <div className="stack" style={{ gap: 'var(--sp-6)' }}>
          {/* Executive Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <Card style={{ padding: '1.25rem', borderLeft: '4px solid #4f46e5' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Enrolled Degree Program</span>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: '6px 0 2px', color: 'var(--text-primary)' }}>
                {primaryProgram?.name || primaryProgram?.title || (isDMin ? 'Doctor of Ministry' : 'Degree Curriculum')}
              </h3>
              <span style={{ fontSize: '0.8rem', color: '#4f46e5', fontWeight: 600 }}>
                {isDMin ? 'Accredited Doctoral Track' : 'Active Student Status'}
              </span>
            </Card>

            <Card style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                {isDMin ? 'Approved Modular Papers' : 'Completed Subjects'}
              </span>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 900, margin: '4px 0 2px', color: '#059669' }}>
                {completedSubjectsCount} <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-muted)' }}>/ {totalProgramSubjects}</span>
              </h3>
              <span style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 600 }}>Passed & Accredited</span>
            </Card>

            <Card style={{ padding: '1.25rem', borderLeft: '4px solid #f59e0b' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pending / In-Progress</span>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 900, margin: '4px 0 2px', color: '#d97706' }}>
                {pendingSubjectsCount} <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-muted)' }}>Subjects Remaining</span>
              </h3>
              <span style={{ fontSize: '0.8rem', color: '#d97706', fontWeight: 600 }}>
                {isDMin ? 'To Complete Doctorate' : 'To Complete Degree'}
              </span>
            </Card>

            <Card style={{ padding: '1.25rem', borderLeft: '4px solid #8b5cf6' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                {isDMin ? 'Doctoral Standing' : 'Cumulative GPA'}
              </span>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 900, margin: '4px 0 2px', color: '#7c3aed' }}>
                {isDMin ? `${approvedDMinCount} / ${totalProgramSubjects}` : cumulativeGPA} 
                <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {isDMin ? ' Modules' : ' / 4.3'}
                </span>
              </h3>
              <span style={{ fontSize: '0.8rem', color: '#7c3aed', fontWeight: 600 }}>
                {isDMin ? `${dminSubmissions.length} Papers Submitted` : `${totalCredits} Total Credits Earned`}
              </span>
            </Card>
          </div>

          {/* D.Min Modular Callout Banner */}
          {isDMin && (
            <Card style={{ padding: '1.5rem', background: 'linear-gradient(135deg, #fdf8f6 0%, #fffbeb 100%)', border: '1.5px solid #fde68a' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ maxWidth: '750px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <span style={{ padding: '3px 10px', background: '#d97706', color: '#fff', borderRadius: '12px', fontSize: '12px', fontWeight: 800 }}>
                      Doctoral Research Workflow
                    </span>
                    <strong style={{ color: '#92400e', fontSize: '16px' }}>Modular Dissertations & Faculty Evaluations</strong>
                  </div>
                  <p style={{ margin: 0, fontSize: '13px', color: '#78350f', lineHeight: 1.5 }}>
                    For Doctor of Ministry (D.Min), candidates complete <strong>10 modular theory subjects & research dissertations</strong>. 
                    There are no video lectures or multiple-choice quizzes. Simply purchase or enroll in your modular track, complete your research project, and upload your papers directly for faculty committee evaluation.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <Button 
                    variant="primary" 
                    icon={Plus}
                    onClick={() => setDminModalOpen(true)}
                    style={{ background: '#d97706', borderColor: '#d97706', fontWeight: 700 }}
                  >
                    Submit Modular Paper
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => setActiveTab('dmin')}
                    style={{ borderColor: '#d97706', color: '#92400e', fontWeight: 700, background: '#fff' }}
                  >
                    Open Research Desk →
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {/* Progress Bar Header */}
          <Card style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                {isDMin ? 'Doctoral Research & Dissertation Progress' : 'Degree Completion Progress'}
              </span>
              <span style={{ fontWeight: 900, fontSize: '1rem', color: '#4f46e5' }}>{progressPercent}% Complete</span>
            </div>
            <div style={{ width: '100%', height: '10px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
              <div style={{ width: `${progressPercent}%`, height: '100%', background: 'linear-gradient(90deg, #4f46e5, #10b981)', borderRadius: '999px', transition: 'width 0.4s ease' }} />
            </div>
          </Card>

          {/* Subjects Status Table */}
          <Card style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '8px' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                {isDMin ? 'Doctor of Ministry: 10 Modular Seminars & Dissertations' : 'Course & Subject Completion Breakdown'}
              </h3>
              {isDMin && (
                <Button size="sm" icon={Plus} onClick={() => setDminModalOpen(true)}>
                  Submit Paper
                </Button>
              )}
            </div>

            {isDMin ? (
              dminSubmissions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                  <FileText size={40} style={{ margin: '0 auto 12px', color: '#d97706', opacity: 0.8 }} />
                  <h4 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px', color: '#1e293b' }}>
                    No Modular Research Papers Submitted Yet
                  </h4>
                  <p style={{ fontSize: '13px', color: '#64748b', maxWidth: '500px', margin: '0 auto 16px' }}>
                    You are enrolled in the 10-module Doctor of Ministry curriculum. Upload your first modular research paper or dissertation document for faculty evaluation.
                  </p>
                  <Button variant="primary" icon={Plus} onClick={() => setDminModalOpen(true)} style={{ fontWeight: 700 }}>
                    Submit First Modular Paper
                  </Button>
                </div>
              ) : (
                <DataTable
                  columns={[
                    {
                      key: 'modularTitle',
                      header: 'Modular Research Subject / Title',
                      render: (r) => (
                        <div>
                          <strong style={{ fontSize: '14px', color: '#1e293b', display: 'block' }}>
                            {r.modularTitle}
                          </strong>
                          {r.documentUrl && (
                            <a
                              href={buildStaticUrl(r.documentUrl)}
                              target="_blank"
                              rel="noreferrer"
                              style={{ fontSize: '12px', color: '#4f46e5', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '2px', textDecoration: 'underline' }}
                            >
                              <Download size={12} /> {r.documentName || 'Download Dissertation Document'}
                            </a>
                          )}
                        </div>
                      )
                    },
                    {
                      key: 'date',
                      header: 'Submission Date',
                      render: (r) => (
                        <span style={{ fontSize: '13px', color: '#64748b' }}>
                          {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '—'}
                        </span>
                      )
                    },
                    {
                      key: 'status',
                      header: 'Review Status',
                      render: (r) => {
                        if (r.status === 'APPROVED') {
                          return (
                            <span style={{ fontSize: '11px', fontWeight: 800, padding: '3px 8px', borderRadius: '6px', background: '#dcfce7', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <CheckCircle2 size={12} /> APPROVED & ACCREDITED
                            </span>
                          );
                        }
                        if (r.status === 'REVISION_REQUESTED') {
                          return (
                            <span style={{ fontSize: '11px', fontWeight: 800, padding: '3px 8px', borderRadius: '6px', background: '#fee2e2', color: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <AlertCircle size={12} /> REVISION REQUESTED
                            </span>
                          );
                        }
                        return (
                          <span style={{ fontSize: '11px', fontWeight: 800, padding: '3px 8px', borderRadius: '6px', background: '#fef3c7', color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={12} /> PENDING FACULTY REVIEW
                          </span>
                        );
                      }
                    },
                    {
                      key: 'evaluation',
                      header: 'Evaluation Marks',
                      render: (r) => (
                        <div>
                          {r.marksObtained !== null && r.marksObtained !== undefined ? (
                            <span style={{ fontWeight: 800, color: '#059669', fontSize: '14px' }}>
                              {r.marksObtained} <span style={{ fontSize: '11px', color: '#64748b' }}>/ {r.totalMarks || 100}</span>
                              {r.grade && <span style={{ marginLeft: '6px', padding: '2px 6px', background: '#f1f5f9', borderRadius: '4px', fontSize: '11px' }}>{r.grade}</span>}
                            </span>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#94a3b8' }}>Awaiting Review</span>
                          )}
                        </div>
                      )
                    },
                    {
                      key: 'feedback',
                      header: 'Faculty Remarks',
                      render: (r) => (
                        <p style={{ margin: 0, fontSize: '12px', color: '#475569', maxWidth: '300px', whiteSpace: 'normal' }}>
                          {r.facultyFeedback || r.adminFeedback || <span style={{ color: '#94a3b8' }}>—</span>}
                        </p>
                      )
                    }
                  ]}
                  rows={dminSubmissions}
                />
              )
            ) : (
              enrollments.length === 0 ? (
                <EmptyState icon={GraduationCap} title="No enrolled subjects found" description="Enroll in courses to start tracking your progress." />
              ) : (
                <DataTable
                  columns={[
                    {
                      key: 'course',
                      header: 'Course / Subject',
                      render: (r) => (
                        <div>
                          <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '14px' }}>
                            {r.course?.title || r.courseTitle || 'Subject Course'}
                          </span>
                          {r.batch?.name && (
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              Cohort: {r.batch.name}
                            </div>
                          )}
                        </div>
                      ),
                    },
                    {
                      key: 'credits',
                      header: 'Credits',
                      render: (r) => <span style={{ fontWeight: 600 }}>{r.course?.credits || 3} Credits</span>,
                    },
                    {
                      key: 'progress',
                      header: 'Learning Progress',
                      render: (r) => (
                        <div style={{ width: '120px' }}>
                          <div style={{ fontSize: '11px', fontWeight: 700, marginBottom: '3px', color: 'var(--text-secondary)' }}>
                            {r.progressPercentage || (r.status === 'COMPLETED' ? 100 : 0)}%
                          </div>
                          <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                            <div style={{ width: `${r.progressPercentage || (r.status === 'COMPLETED' ? 100 : 0)}%`, height: '100%', background: (r.status === 'COMPLETED' || (r.progressPercentage ?? 0) >= 100) ? '#10b981' : '#4f46e5', borderRadius: '999px' }} />
                          </div>
                        </div>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Completion Status',
                      render: (r) => {
                        const isDone = r.status === 'COMPLETED' || (r.progressPercentage ?? 0) >= 100;
                        return isDone ? (
                          <span style={{ fontSize: '11px', fontWeight: 800, padding: '3px 8px', borderRadius: '6px', background: '#dcfce7', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle2 size={12} /> COMPLETED
                          </span>
                        ) : (
                          <span style={{ fontSize: '11px', fontWeight: 800, padding: '3px 8px', borderRadius: '6px', background: '#fef3c7', color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={12} /> IN PROGRESS
                          </span>
                        );
                      },
                    },
                  ]}
                  rows={enrollments}
                />
              )
            )}
          </Card>
        </div>
      )}

      {/* TAB: MODULAR DISSERTATIONS & RESEARCH PAPERS (D.MIN SPECIFIC) */}
      {activeTab === 'dmin' && (
        <div className="stack" style={{ gap: 'var(--sp-6)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 4px', color: 'var(--text-primary)' }}>
                Doctoral Modular Research & Dissertations
              </h2>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                Submit research papers and project dissertations across your 10 modular requirements for faculty evaluation.
              </p>
            </div>
            <Button variant="primary" icon={Plus} onClick={() => setDminModalOpen(true)} style={{ fontWeight: 700 }}>
              Submit Modular Research Paper
            </Button>
          </div>

          {dminSubmissions.length === 0 ? (
            <Card style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
              <FileText size={48} style={{ margin: '0 auto 16px', color: '#d97706', opacity: 0.7 }} />
              <h3 style={{ fontSize: '18px', fontWeight: 800, margin: '0 0 8px', color: '#1e293b' }}>
                No Modular Papers Submitted Yet
              </h3>
              <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '480px', margin: '0 auto 20px' }}>
                Upload your modular research project or dissertation draft. The doctoral faculty committee will review, grade, and provide detailed academic feedback.
              </p>
              <Button variant="primary" icon={Plus} onClick={() => setDminModalOpen(true)}>
                + Submit Modular Research Paper
              </Button>
            </Card>
          ) : (
            <Card style={{ padding: '1.5rem' }}>
              <DataTable
                columns={[
                  {
                    key: 'modularTitle',
                    header: 'Modular Research Paper',
                    render: (r) => (
                      <div>
                        <strong style={{ fontSize: '14px', color: '#1e293b', display: 'block' }}>
                          {r.modularTitle}
                        </strong>
                        {r.documentUrl && (
                          <a
                            href={buildStaticUrl(r.documentUrl)}
                            target="_blank"
                            rel="noreferrer"
                            style={{ fontSize: '12px', color: '#4f46e5', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '3px', textDecoration: 'underline', fontWeight: 600 }}
                          >
                            <Download size={13} /> {r.documentName || 'Download Dissertation Document'}
                          </a>
                        )}
                      </div>
                    )
                  },
                  {
                    key: 'submittedAt',
                    header: 'Submitted On',
                    render: (r) => (
                      <span style={{ fontSize: '13px', color: '#64748b' }}>
                        {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '—'}
                      </span>
                    )
                  },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (r) => {
                      if (r.status === 'APPROVED') {
                        return (
                          <span style={{ fontSize: '11px', fontWeight: 800, padding: '4px 10px', borderRadius: '6px', background: '#dcfce7', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle2 size={13} /> APPROVED & PASSED
                          </span>
                        );
                      }
                      if (r.status === 'REVISION_REQUESTED') {
                        return (
                          <span style={{ fontSize: '11px', fontWeight: 800, padding: '4px 10px', borderRadius: '6px', background: '#fee2e2', color: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <AlertCircle size={13} /> REVISION REQUESTED
                          </span>
                        );
                      }
                      return (
                        <span style={{ fontSize: '11px', fontWeight: 800, padding: '4px 10px', borderRadius: '6px', background: '#fef3c7', color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={13} /> PENDING EVALUATION
                        </span>
                      );
                    }
                  },
                  {
                    key: 'score',
                    header: 'Marks & Grade',
                    render: (r) => (
                      <div>
                        {r.marksObtained !== null && r.marksObtained !== undefined ? (
                          <div>
                            <strong style={{ fontSize: '15px', color: '#059669' }}>
                              {r.marksObtained}
                            </strong>
                            <span style={{ fontSize: '12px', color: '#64748b' }}> / {r.totalMarks || 100}</span>
                            {r.grade && (
                              <span style={{ marginLeft: '6px', padding: '2px 8px', background: '#e0e7ff', color: '#3730a3', borderRadius: '4px', fontSize: '11px', fontWeight: 800 }}>
                                Grade {r.grade}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#94a3b8' }}>Awaiting Review</span>
                        )}
                      </div>
                    )
                  },
                  {
                    key: 'facultyFeedback',
                    header: 'Faculty Feedback',
                    render: (r) => (
                      <p style={{ margin: 0, fontSize: '12px', color: '#334155', maxWidth: '320px', whiteSpace: 'normal', lineHeight: 1.4 }}>
                        {r.facultyFeedback || r.adminFeedback || <span style={{ color: '#94a3b8' }}>No feedback remarks yet.</span>}
                      </p>
                    )
                  }
                ]}
                rows={dminSubmissions}
              />
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: OFFICIAL GRADES & TRANSCRIPTS */}
      {activeTab === 'transcripts' && (
        (transcripts?.grades || []).length === 0 ? (
          <EmptyState icon={GraduationCap} title="No official grades yet" description="Your grades and credits will appear here once faculty assigns them." />
        ) : (
          <Card style={{ padding: '1.5rem' }}>
            <DataTable
              columns={[
                { 
                  key: 'course', 
                  header: 'Course Name', 
                  render: (r) => <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{r.course?.title || '—'}</span> 
                },
                { 
                  key: 'credits', 
                  header: 'Credits', 
                  render: (r) => <span style={{ fontWeight: 600 }}>{Number(r.course?.credits || 3).toFixed(0)}</span> 
                },
                { 
                  key: 'assessment', 
                  header: 'Continuous Assessment (/65)', 
                  render: (r) => <strong style={{ color: '#4f46e5' }}>{r.assignmentScore ?? '—'}</strong> 
                },
                { 
                  key: 'attendance', 
                  header: 'Live Attendance (/5)', 
                  render: (r) => <strong style={{ color: '#059669' }}>{r.attendanceScore ?? '—'}</strong> 
                },
                { 
                  key: 'finalExam', 
                  header: 'Final Exam (/30)', 
                  render: (r) => <strong style={{ color: '#7c3aed' }}>{r.finalExamScore ?? '—'}</strong> 
                },
                { 
                  key: 'marks', 
                  header: 'Total Score (/100)', 
                  render: (r) => <strong style={{ color: 'var(--text-primary)', fontSize: '14px' }}>{r.totalScore ?? 0}</strong> 
                },
                { 
                  key: 'grade', 
                  header: 'Final Grade', 
                  render: (r) => (
                    <span style={{ fontWeight: 800, padding: '2px 8px', borderRadius: '4px', background: '#f1f5f9', color: '#1e293b' }}>
                      {r.grade || '—'}
                    </span>
                  ) 
                },
                { 
                  key: 'points', 
                  header: 'Grade Points', 
                  render: (r) => <span style={{ fontWeight: 600 }}>{getGPA(r.grade).toFixed(1)}</span> 
                },
              ]}
              rows={transcripts?.grades || []}
              footerRow={{
                course: 'Total / Cumulative GPA',
                credits: totalCredits,
                assessment: '—',
                attendance: '—',
                finalExam: '—',
                marks: totalMarks,
                grade: '',
                points: cumulativeGPA
              }}
            />
          </Card>
        )
      )}

      {/* TAB 3: FINAL RESULTS */}
      {activeTab === 'final' && (
        results.length === 0 ? (
          <EmptyState icon={FileCheck2} title="No final results yet" description="Your published exam results will appear here once available." />
        ) : (
          <DataTable
            columns={[
              { key: 'exam', header: 'Exam Title', render: (r) => <span style={{ fontWeight: 700 }}>{r.exam?.title || r.examId?.title || '—'}</span> },
              { key: 'course', header: 'Course', render: (r) => r.course?.title || r.courseId?.title || '—' },
              { key: 'score', header: 'Score', render: (r) => <strong>{r.marksObtained ?? 0} / {r.totalMarks ?? '—'}</strong> },
              { key: 'status', header: 'Result', render: (r) => <StatusBadge status={r.isPassed ? 'SUCCESS' : 'FAILED'} label={r.isPassed ? 'Passed' : 'Failed'} /> },
              { key: 'takenAt', header: 'Date', render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—') },
            ]}
            rows={results}
          />
        )
      )}

      {/* TAB 4: EXAM & QUIZ ATTEMPTS (NON-DMIN) */}
      {!isDMin && activeTab === 'attempts' && (
        attempts.length === 0 ? (
          <EmptyState icon={FileCheck2} title="No exam attempts yet" description="Your attempt history will appear here." />
        ) : (
          <DataTable
            columns={[
              { key: 'exam', header: 'Exam', render: (r) => <span style={{ fontWeight: 700 }}>{r.examId?.title || '—'}</span> },
              { key: 'course', header: 'Course', render: (r) => r.examId?.courseId?.title || '—' },
              { key: 'attempt', header: 'Attempt #', render: (r) => r.attemptNumber },
              { key: 'score', header: 'Score', render: (r) => r.status === 'AWAITING_GRADING' ? <span className="muted">Pending marking</span> : <strong>{r.marksObtained ?? 0} / {r.totalMarks ?? '—'}</strong> },
              { key: 'status', header: 'Status', render: (r) => {
                if (r.status === 'AWAITING_GRADING') {
                  return <StatusBadge status="WARNING" label="Awaiting marking" />;
                }
                let displayStatus = r.status;
                if (r.status === 'SUBMITTED' && r.answers) {
                  try {
                    const ans = typeof r.answers === 'string' ? JSON.parse(r.answers) : r.answers;
                    const needsGrading = ans.some(a => a.isGraded === false);
                    if (needsGrading) {
                      return <StatusBadge status="WARNING" label="Awaiting marking" />;
                    } else {
                      displayStatus = 'EVALUATED';
                    }
                  } catch(e) {}
                }
                return <StatusBadge status={displayStatus} />;
              } },
              { key: 'date', header: 'Date', render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—') },
              { key: 'actions', header: '', render: (r) => (
                <Link to={`/student/my-courses/${r.examId?.courseId}/exams/${r.examId?._id || r.examId?.id}/attempts/${r._id || r.id}/review`} className="btn btn-outline" style={{ padding: '4px 8px', fontSize: '12px' }}>
                  Review
                </Link>
              ) }
            ]}
            rows={attempts}
          />
        )
      )}

      {/* TAB 5: IN-VIDEO QUIZZES (NON-DMIN) */}
      {!isDMin && activeTab === 'video' && (
        videoQuizzes.length === 0 ? (
          <EmptyState icon={FileCheck2} title="No video quizzes answered" description="Your interactive video quiz scores will appear here." />
        ) : (
          <DataTable
            columns={[
              { key: 'course', header: 'Course', render: (r) => r.lessonId?.courseId?.title || '—' },
              { key: 'lesson', header: 'Lesson', render: (r) => r.lessonId?.title || '—' },
              { key: 'question', header: 'Question', render: (r) => r.quizId?.questionText || '—' },
              { key: 'score', header: 'Score', render: (r) => <strong>{r.marks ?? 0} / {r.quizId?.maxMarks ?? '—'}</strong> },
              { key: 'status', header: 'Status', render: (r) => (
                <StatusBadge 
                  status={r.isGraded ? (r.isCorrect ? 'SUCCESS' : 'FAILED') : 'PENDING'} 
                  label={r.isGraded ? (r.isCorrect ? 'Correct' : 'Incorrect') : 'Pending Review'} 
                />
              ) },
              { key: 'date', header: 'Date', render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—') },
            ]}
            rows={videoQuizzes}
          />
        )
      )}

      {/* MODAL: SUBMIT MODULAR RESEARCH PAPER */}
      <Modal
        open={dminModalOpen}
        onClose={() => setDminModalOpen(false)}
        title="Submit Modular Research Paper"
        subtitle="Upload your modular project dissertation or research paper for doctoral faculty committee evaluation."
        width={560}
      >
        <form onSubmit={handleCreateDMinSubmission} className="stack" style={{ gap: '1.25rem' }}>
          <Field label="Modular Subject / Dissertation Title" required>
            <Input
              value={dminForm.modularTitle}
              onChange={(e) => setDminForm(f => ({ ...f, modularTitle: e.target.value }))}
              placeholder="e.g. Module 1: Contemporary Pastoral Leadership & Biblical Ministry"
              required
            />
          </Field>

          <Field label="Upload Dissertation Document (PDF, DOC, DOCX)" required>
            <FileUploader
              accept={{
                'application/pdf': ['.pdf'],
                'application/msword': ['.doc'],
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
              }}
              folder="dmin"
              onUploaded={(url, file) => {
                setDminForm(f => ({
                  ...f,
                  documentUrl: url,
                  documentName: file?.name || 'Modular Research Paper',
                  fileSizeBytes: file?.size || 0,
                }));
              }}
            />
            {dminForm.documentUrl && (
              <div style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', background: '#dcfce7', borderRadius: '6px', color: '#15803d', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={16} /> Attached: <strong>{dminForm.documentName}</strong>
              </div>
            )}
          </Field>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '0.5rem' }}>
            <Button variant="outline" type="button" onClick={() => setDminModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={submittingDmin} style={{ fontWeight: 700 }}>
              Submit for Faculty Evaluation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
