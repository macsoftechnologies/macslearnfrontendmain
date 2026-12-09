import { useEffect, useState } from 'react';
import client from '../../api/client';
import PageLoader from '../../components/ui/PageLoader';
import { Clock, CheckCircle2 } from 'lucide-react';

export default function MyJourney() {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    client
      .get('/students/me/journey')
      .then((res) => {
        const data = res?.data?.data || res?.data || [];
        setEvents(Array.isArray(data) ? data : data.timeline || data.events || []);
      })
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Student Timeline</span>
          <h1 className="page-title">My Journey</h1>
          <p className="page-subtitle">Your academic milestones, enrollments, exams, and activity log.</p>
        </div>
      </div>

      <div className="card" style={{ padding: '1.25rem' }}>
        {events.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
            <Clock size={28} style={{ marginBottom: '0.5rem', opacity: 0.6 }} />
            <p>No journey milestones recorded yet.</p>
          </div>
        ) : (
          <div className="stack" style={{ gap: '0.85rem' }}>
            {events.map((ev, idx) => (
              <div
                key={ev.id || idx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  paddingBottom: '0.75rem',
                  borderBottom: idx < events.length - 1 ? '1px solid var(--border)' : 'none',
                }}
              >
                <CheckCircle2 size={18} style={{ color: 'var(--brand)', marginTop: '2px', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{ev.activityType || ev.actionType || ev.type || 'Activity'}</div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                    {ev.title || ev.itemName || ev.description || '—'}
                  </div>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {ev.createdAt ? new Date(ev.createdAt).toLocaleString() : '—'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
