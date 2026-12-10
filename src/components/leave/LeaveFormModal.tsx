'use client';

import { useState, useMemo } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { th } from 'date-fns/locale';
import CloseIcon from '@mui/icons-material/Close';
import type { LeaveRequest, Personnel } from '@/types';
import SearchablePersonnelSelect, { isCustomName } from '@/components/common/SearchablePersonnelSelect';

interface LeaveFormModalProps {
  personnel: Personnel[];
  initialData?: LeaveRequest | null;
  onClose: () => void;
  onSubmit: (data: { id?: string; personnelId?: string; startDate: string; days: number; reason: string }) => Promise<void>;
}

export default function LeaveFormModal({ personnel, initialData, onClose, onSubmit }: LeaveFormModalProps) {
  const isEdit = Boolean(initialData);
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [personnelId, setPersonnelId] = useState(initialData?.personnelId || '');
  const [startDate, setStartDate] = useState(initialData?.startDate || todayStr);
  const [days, setDays] = useState<string>(String(initialData?.days || 1));
  const [reason, setReason] = useState(initialData?.reason || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const endDateStr = useMemo(() => {
    const numDays = parseInt(days, 10);
    if (!startDate || !numDays || numDays < 1) return '';
    try {
      const end = addDays(parseISO(startDate), numDays - 1);
      return format(end, 'yyyy-MM-dd');
    } catch {
      return '';
    }
  }, [startDate, days]);

  const endDateDisplay = useMemo(() => {
    if (!endDateStr) return '-';
    try {
      return format(parseISO(endDateStr), 'd MMM yyyy', { locale: th });
    } catch {
      return endDateStr;
    }
  }, [endDateStr]);

  const editingPersonnelName = useMemo(() => {
    if (!initialData) return '';
    const p = initialData.personnel || personnel.find(x => x.id === initialData.personnelId);
    return p ? `${p.rank}${p.firstName} ${p.lastName}` : `ID: ${initialData.personnelId}`;
  }, [initialData, personnel]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEdit && (!personnelId || isCustomName(personnelId))) {
      setError('กรุณาเลือกกำลังพลจากรายชื่อ');
      return;
    }
    if (!startDate) {
      setError('กรุณาเลือกวันที่เริ่มลา');
      return;
    }
    const numDays = days.trim() === '' ? 0 : parseInt(days, 10);
    if (days.trim() !== '' && (isNaN(numDays) || numDays < 1)) {
      setError('จำนวนวันลาต้องมากกว่าหรือเท่ากับ 1 วัน');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await onSubmit({
        ...(isEdit ? { id: initialData!.id } : { personnelId }),
        startDate,
        days: numDays,
        reason,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-handle" />

        <div className="flex-between mb-4">
          <h2 style={{ fontSize: 18, color: 'var(--color-navy)' }}>
            {isEdit ? 'แก้ไข / ลาต่อ' : 'บันทึกการลา'}
          </h2>
          <button className="btn-icon btn-sm" onClick={onClose} style={{ border: 'none' }}>
            <CloseIcon fontSize="small" />
          </button>
        </div>

        {error && (
          <div className="badge badge-red w-full flex-center mb-4 p-2" style={{ borderRadius: 8, whiteSpace: 'normal', textAlign: 'center' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="label">กำลังพล</label>
            {isEdit ? (
              <input type="text" className="input" value={editingPersonnelName} disabled />
            ) : (
              <SearchablePersonnelSelect
                personnel={personnel}
                value={personnelId}
                onChange={setPersonnelId}
                placeholder="ค้นหาชื่อ/นามสกุลกำลังพล..."
              />
            )}
          </div>

          <div className="grid-2">
            <div className="form-group" style={{ margin: 0 }}>
              <label className="label">ตั้งแต่วันที่</label>
              <input
                type="date"
                className="input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="label">จำนวนวัน (วัน)</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                className="input"
                placeholder="ว่าง = ไม่มีกำหนด"
                value={days}
                onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))}
              />
            </div>
          </div>

          <div
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              backgroundColor: 'rgba(243, 241, 241, 1)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 14,
            }}
          >
            <span style={{ color: 'var(--color-text-muted)' }}>วันสิ้นสุด / วันกลับเข้าปฏิบัติหน้าที่:</span>
            <strong style={{ color: 'var(--color-navy)' }}>{endDateDisplay || 'ไม่มีกำหนด'}</strong>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="label">เหตุผลการลา / หมายเหตุ (ไม่บังคับ)</label>
            <textarea
              className="input"
              rows={3}
              placeholder="เช่น ลาพักผ่อน / กลับไปเยี่ยมครอบครัวที่ต่างจังหวัด"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary w-full mt-2"
            disabled={loading}
          >
            {loading ? 'กำลังบันทึก...' : isEdit ? 'บันทึกการแก้ไข' : 'ยืนยันบันทึกการลา'}
          </button>
        </form>
      </div>
    </div>
  );
}
