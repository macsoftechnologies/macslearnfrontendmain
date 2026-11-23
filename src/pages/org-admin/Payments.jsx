import { useState, useEffect } from 'react';
import { FileDown } from 'lucide-react';
import toast from 'react-hot-toast';
import usePagination from '../../hooks/usePagination';
import * as paymentsApi from '../../api/payments';
import * as regionsApi from '../../api/regions';
import { buildStaticUrl, extractErrorMessages } from '../../api/client';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import StatusBadge from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import SearchBar from '../../components/ui/SearchBar';
import { Select } from '../../components/ui/Input';

export default function Payments() {
  const [regions, setRegions] = useState([]);
  const [regionId, setRegionId] = useState('');
  const [search, setSearch] = useState('');

  const { items, page, setPage, meta, loading } = usePagination(paymentsApi.list, { search, regionId });

  useEffect(() => {
    regionsApi.list().then((res) => setRegions(res?.data?.data || res?.data || res || [])).catch(() => {});
  }, []);

  const downloadInvoice = async (id) => {
    try {
      const res = await paymentsApi.generateInvoice(id);
      const invoicePath = res.data?.data?.invoicePath || res.data?.invoicePath;
      if (invoicePath) {
        window.open(buildStaticUrl(invoicePath), '_blank');
        toast.success('Invoice generated');
      } else {
        toast.error('Failed to generate invoice');
      }
    } catch (err) {
      extractErrorMessages(err).forEach((m) => toast.error(m));
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Finance</span>
          <h1 className="page-title">Payments</h1>
          <p className="page-subtitle">All transactions across your organization.</p>
        </div>
      </div>

      <div className="row" style={{ justifyContent: 'flex-end', alignItems: 'center', gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 170 }}>
          <Select value={regionId} onChange={(e) => setRegionId(e.target.value)}>
            <option value="">All Regions</option>
            {regions.map((r) => (
              <option key={r.id || r._id} value={r.id || r._id}>
                {r.name}
              </option>
            ))}
          </Select>
        </div>
        <div style={{ minWidth: 240 }}>
          <SearchBar value={search} onChange={setSearch} placeholder="Search by student, invoice…" />
        </div>
      </div>

      <DataTable
        loading={loading}
        emptyLabel="No payments recorded yet."
        columns={[
          { key: 'student', header: 'Student', render: (r) => r.studentId?.fullName || r.student?.fullName || r.payerName || '—' },
          { 
            key: 'region', 
            header: 'Region', 
            render: (r) => {
              const regName = r.regionName || r.studentId?.regionName;
              return regName ? (
                <span style={{ padding: '3px 8px', borderRadius: '4px', background: '#f1f5f9', color: '#334155', fontWeight: 600, fontSize: '11px' }}>
                  {regName}
                </span>
              ) : '—';
            }
          },
          { key: 'course', header: 'Course', render: (r) => r.courseId?.title || r.course?.title || r.programId?.name || r.program?.name || '—' },
          { key: 'amount', header: 'Amount', render: (r) => `${r.currency || 'USD'} ${r.amount}` },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'paymentType', header: 'Type', render: (r) => r.paymentType || '—' },
          { key: 'createdAt', header: 'Date', render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—') },
          {
            key: 'actions', header: 'Invoice', render: (r) => (
              <Button size="sm" variant="ghost" icon={FileDown} onClick={() => downloadInvoice(r._id || r.id)}>Invoice</Button>
            ),
          },
        ]}
        rows={items}
      />

      <Pagination currentPage={page} totalPages={meta.totalPages} totalItems={meta.totalItems} onChange={setPage} />
    </div>
  );
}
