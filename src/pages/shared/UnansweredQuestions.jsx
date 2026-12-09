import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as discussionApi from '../../api/discussion';
import PageLoader from '../../components/ui/PageLoader';
import Button from '../../components/ui/Button';
import toast from 'react-hot-toast';
import { MessageSquare, CheckCircle2 } from 'lucide-react';

export default function UnansweredQuestions() {
  const [loading, setLoading] = useState(true);
  const [threads, setThreads] = useState([]);

  const load = () => {
    setLoading(true);
    discussionApi
      .getUnansweredQuestions()
      .then((res) => {
        const data = res?.data?.data || res?.data || [];
        setThreads(Array.isArray(data) ? data : []);
      })
      .catch(() => setThreads([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleResolve = async (threadId) => {
    try {
      await discussionApi.resolveThread(threadId);
      toast.success('Marked as resolved');
      setThreads((prev) => prev.filter((t) => (t.id || t._id) !== threadId));
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to mark resolved');
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Course Discussions</span>
          <h1 className="page-title">Unanswered Questions</h1>
          <p className="page-subtitle">Open student questions across your courses awaiting resolution.</p>
        </div>
      </div>

      <div className="card" style={{ padding: '1.25rem' }}>
        {threads.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
            <MessageSquare size={28} style={{ marginBottom: '0.5rem', opacity: 0.6 }} />
            <p>No unanswered questions right now.</p>
          </div>
        ) : (
          <div className="stack" style={{ gap: '0.85rem' }}>
            {threads.map((t) => {
              const tId = t.id || t._id;
              return (
                <div
                  key={tId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    padding: '0.75rem',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {t.title}
                      {t.isPrivate && (
                        <span style={{ marginLeft: '8px', fontSize: '0.75rem', color: '#b45309' }}>
                          (Private)
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{t.content}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {t.createdAt ? new Date(t.createdAt).toLocaleString() : ''}
                      {t.videoTimeSeconds != null ? ` • Video @ ${t.videoTimeSeconds}s` : ''}
                    </div>
                  </div>
                  <div className="row" style={{ gap: '0.5rem', flexShrink: 0 }}>
                    {t.courseId && (
                      <Link to={`/admin/courses/${t.courseId}`}>
                        <Button size="sm" variant="outline">Open Course</Button>
                      </Link>
                    )}
                    <Button size="sm" icon={CheckCircle2} onClick={() => handleResolve(tId)}>
                      Resolve
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
