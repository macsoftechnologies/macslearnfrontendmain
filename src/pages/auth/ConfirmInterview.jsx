import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import client from '../../api/client';
import { Card } from '../../components/ui/Card';
import PageLoader from '../../components/ui/PageLoader';

export default function ConfirmInterview() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [details, setDetails] = useState(null);

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing confirmation token.');
      return;
    }
    client
      .post('/students/public/confirm-interview', { token })
      .then((res) => {
        const d = res.data?.data || res.data || {};
        setStatus('success');
        setMessage(d.message || 'Your interview schedule has been confirmed!');
        setDetails(d);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err?.response?.data?.message || 'Invalid or expired confirmation link.');
      });
  }, [token]);

  if (status === 'loading') return <PageLoader />;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'var(--bg-body, #f8fafc)' }}>
      <Card style={{ maxWidth: 460, width: '100%', padding: '2rem', textAlign: 'center' }}>
        {status === 'success' ? (
          <>
            <CheckCircle2 size={48} style={{ color: '#059669', margin: '0 auto 1rem' }} />
            <h2 style={{ marginBottom: '0.5rem' }}>Interview Confirmed</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>{message}</p>
            {details?.scheduledDate && (
              <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                Scheduled: {details.scheduledDate} {details.scheduledTime || ''}
              </p>
            )}
          </>
        ) : (
          <>
            <AlertCircle size={48} style={{ color: '#dc2626', margin: '0 auto 1rem' }} />
            <h2 style={{ marginBottom: '0.5rem' }}>Confirmation Failed</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>{message}</p>
          </>
        )}
        <Link to="/login" className="btn btn-outline" style={{ marginTop: '0.75rem', display: 'inline-block' }}>
          Go to Login
        </Link>
      </Card>
    </div>
  );
}
