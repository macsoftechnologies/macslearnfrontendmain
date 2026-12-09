import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Clock, BarChart2, User, PlayCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import * as coursesApi from '../../api/courses';
import * as contentApi from '../../api/content';
import * as enrollmentsApi from '../../api/enrollments';
import * as studentsApi from '../../api/students';
import { useAuth } from '../../contexts/AuthContext';
import client, { extractErrorMessages, buildStaticUrl } from '../../api/client';
import Button from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import PageLoader from '../../components/ui/PageLoader';
import Modal from '../../components/ui/Modal';

export default function CourseOverview() {
  const { id, programId: pathProgramId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const programId = pathProgramId || searchParams.get('programId');
  
  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isAtaLocked, setIsAtaLocked] = useState(false);
  const [activeSemName, setActiveSemName] = useState('');

  const isAtaStudent = user?.ataStatus === 'ATA';

  useEffect(() => {
    Promise.allSettled([
      coursesApi.getById(id), 
      contentApi.listModules(id).catch(() => ({ data: { data: [] } }))
    ]).then(async ([c, m]) => {
      let fetchedCourse = null;
      if (c.status === 'fulfilled') {
        fetchedCourse = c.value.data?.data || null;
        setCourse(fetchedCourse);
      }
      if (m.status === 'fulfilled') setModules(m.value?.data?.data || []);
      
      const userId = user?.id || user?._id;
      if (userId) {
        studentsApi.getEnrollments(userId).then((eRes) => {
          const enrollmentsList = eRes.data?.data || [];
          const match = enrollmentsList.find(e => (e.courseId?._id || e.courseId?.id || e.courseId) === id);
          if (match) {
            const expired = match.status === 'EXPIRED' || (match.expiresAt && new Date(match.expiresAt) < new Date());
            setIsExpired(expired);
            setIsEnrolled(!expired);
          } else {
            setIsEnrolled(false);
            setIsExpired(false);
          }
          setLoading(false);
        }).catch(() => setLoading(false));

        // ATA Semester Validation Check (use backend my-program-courses as source of truth)
        if (isAtaStudent && programId) {
          try {
            const progCoursesRes = await client.get(`/enrollments/my-program-courses?programId=${programId}`).catch(() => null);
            const progData = progCoursesRes?.data?.data || progCoursesRes?.data || {};
            const progCourses = Array.isArray(progData.allCourses)
              ? progData.allCourses
              : (Array.isArray(progData.courses) ? progData.courses : []);
            const matchedCourse = progCourses.find((pc) => (pc.id || pc._id) === id);
            if (progData.activeSemester?.name || progData.activeSemester?.term) {
              setActiveSemName(progData.activeSemester.name || progData.activeSemester.term);
            }
            if (matchedCourse) {
              setIsAtaLocked(!matchedCourse.isAllowedInActiveSem);
            } else {
              setIsAtaLocked(true);
            }
          } catch (e) {}
        }
      } else {
        setLoading(false);
      }
    });
  }, [id, user, isAtaStudent, programId]);

  const enroll = async () => {
    setEnrolling(true);
    try {
      let enrollRes;
      if (programId) {
        enrollRes = await client.post(`/enrollments/student/programs/${programId}/enroll`, {
          selectedCourseIds: [id]
        });
      } else {
        enrollRes = await enrollmentsApi.studentEnroll(id);
      }
      const payload = enrollRes?.data?.data || enrollRes?.data || {};
      if (payload.requiresCheckout && payload.checkoutUrl) {
        window.location.href = payload.checkoutUrl;
        return;
      }
      toast.success(isExpired ? 'Course re-enrolled successfully!' : 'Enrollment successful!');
      setIsEnrolled(true);
      setIsExpired(false);
      setShowPaymentModal(false);
    } catch (err) {
      extractErrorMessages(err).forEach((m) => toast.error(m));
    } finally {
      setEnrolling(false);
    }
  };

  const displayPrice = (() => {
    let finalAmount = null;
    let currency = 'USD';

    // 1. Check regional price
    if (user?.regionId && Array.isArray(course?.regionalPrices)) {
      const rp = course.regionalPrices.find(
        (rp) => rp.regionId?._id === user.regionId || rp.regionId === user.regionId
      );
      if (rp && rp.price !== undefined && rp.price !== null) {
        finalAmount = rp.price;
        currency = rp.currency || 'USD';
      }
    }

    // 2. Fallback to base price if no regional price is found
    if (finalAmount === null) {
      if (course?.pricing?.isPaid) {
        finalAmount = course.pricing.amount;
        currency = course.pricing.currency || 'USD';
      } else if (course?.price) {
        finalAmount = course.price;
      }
    }

    if (finalAmount === null || finalAmount === 0) return 'Free';
    return `${currency} ${Number(finalAmount).toFixed(2)}`;
  })();

  if (loading) return <PageLoader />;
  if (!course) return <div className="page"><p>Course not found.</p></div>;

  return (
    <div className="page">
      <Link 
        to={programId ? `/student/programs/${programId}` : location.state?.fromProgram ? `/student/programs/${location.state.fromProgram}` : "/student/courses"} 
        className="row text-muted" 
        style={{ marginBottom: 'var(--sp-4)', fontSize: 'var(--fs-xs)', fontWeight: 600 }}
      >
        <ArrowLeft size={14} /> Back to {programId || location.state?.fromProgram ? 'Program' : 'catalog'}
      </Link>

      {isExpired && (
        <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', padding: '16px 20px', borderRadius: '12px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h4 style={{ color: '#991b1b', margin: '0 0 4px 0', fontSize: '16px', fontWeight: 700 }}>Course Access Expired</h4>
            <p style={{ color: '#b91c1c', margin: 0, fontSize: '14px' }}>The access period for this course is completed. You need to buy the course again to re-enroll and regain access.</p>
          </div>
          <Button variant="danger" size="md" onClick={() => setShowPaymentModal(true)} loading={enrolling}>
            Buy Course Again
          </Button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 'var(--sp-8)' }}>
        <div>
          <span className="page-eyebrow">Course</span>
          <h1 className="page-title" style={{ marginBottom: 'var(--sp-3)' }}>{course.title}</h1>
          {course.description ? (
            <div className="text-muted ql-editor" style={{ marginBottom: 'var(--sp-5)', lineHeight: 1.6, padding: 0, wordBreak: 'break-word', overflowWrap: 'break-word', whiteSpace: 'pre-wrap' }} dangerouslySetInnerHTML={{ __html: course.description }} />
          ) : (
            <p className="text-muted" style={{ marginBottom: 'var(--sp-5)', lineHeight: 1.6 }}>No description provided.</p>
          )}

          <div className="row" style={{ gap: 'var(--sp-6)', marginBottom: 'var(--sp-8)', flexWrap: 'wrap' }}>
            <span className="row text-muted" style={{ fontSize: 'var(--fs-sm)' }}><User size={15} /> {course.faculty?.fullName || ' LMS'}</span>
            <span className="row text-muted" style={{ fontSize: 'var(--fs-sm)' }}><Clock size={15} /> {course.durationWeeks ? `${course.durationWeeks} weeks` : 'Self-paced'}</span>
            <span className="row text-muted" style={{ fontSize: 'var(--fs-sm)' }}><BarChart2 size={15} /> {course.level || 'All levels'}</span>
          </div>

          <h2 className="section-title">Syllabus</h2>
          <div className="stack">
            {modules.length === 0 ? (
              <p className="text-muted">Enroll to view the full syllabus.</p>
            ) : (
              modules.map((m, i) => (
                <Card key={m.id || m._id} style={{ padding: 'var(--sp-4)' }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <strong>{i + 1}. {m.title}</strong>
                  </div>
                  {m.description && <p className="text-muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 6 }}>{m.description}</p>}
                </Card>
              ))
            )}
          </div>
        </div>

        <div>
          <Card style={{ padding: 0, overflow: 'hidden', position: 'sticky', top: 90 }}>
            <div style={{ height: 160, position: 'relative', overflow: 'hidden', background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7c3aed' }}>
              {user?.organizationLogo ? (
                <img
                  src={buildStaticUrl(user.organizationLogo)}
                  alt="Logo"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  style={{ maxWidth: '60%', maxHeight: '60%', width: 'auto', height: 'auto', objectFit: 'contain' }}
                />
              ) : (
                <PlayCircle size={40} />
              )}
              {course.thumbnailUrl && (
                <img
                  src={buildStaticUrl(course.thumbnailUrl)}
                  alt={course.title}
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                />
              )}
            </div>
            <div style={{ padding: 'var(--sp-5)' }}>
              <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--fs-2xl)', margin: '0 0 var(--sp-4) 0' }}>
                {displayPrice}
              </p>
              {isEnrolled ? (
                <Button full size="lg" onClick={() => navigate(`/student/my-courses/${id}/learn`)}>Go to Course</Button>
              ) : isAtaStudent && !programId ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <Button full size="lg" variant="primary" onClick={() => navigate('/student/programs')}>
                    Go to My Program
                  </Button>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0, textAlign: 'center', lineHeight: 1.4 }}>
                    🎓 ATA Accredited Track: Subjects must be enrolled term-by-term through your degree program.
                  </p>
                </div>
              ) : isAtaStudent && isAtaLocked ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <Button full size="lg" disabled style={{ opacity: 0.65, cursor: 'not-allowed', background: '#94a3b8', color: '#fff', border: 'none' }}>
                    🔒 Locked — Future Term Subject
                  </Button>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0, textAlign: 'center', lineHeight: 1.4 }}>
                    ATA Restriction: You are currently active in <strong>{activeSemName}</strong>. This subject will unlock when your cohort progresses to this term.
                  </p>
                </div>
              ) : (
                <Button full size="lg" onClick={() => {
                  if (displayPrice !== 'Free') {
                    setShowPaymentModal(true);
                  } else {
                    enroll();
                  }
                }} loading={enrolling}>
                  {isExpired ? 'Buy Course Again' : displayPrice !== 'Free' ? 'Buy now' : 'Enroll Now'}
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Modal open={showPaymentModal} onClose={() => setShowPaymentModal(false)} title="Confirm Purchase">
        <div className="stack">
          <p>You are about to purchase the course <strong>{course.title}</strong>.</p>
          <div style={{ background: 'var(--color-paper-50)', padding: 'var(--sp-4)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '8px' }}>
              <span>Course Price:</span>
              <strong>{displayPrice}</strong>
            </div>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>Total:</span>
              <strong style={{ color: 'var(--color-primary-600)', fontSize: '18px' }}>{displayPrice}</strong>
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', gap: 'var(--sp-3)', marginTop: 'var(--sp-2)' }}>
            <Button variant="outline" onClick={() => setShowPaymentModal(false)}>Close</Button>
            <Button loading={enrolling} onClick={enroll}>Confirm & Buy Now</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
