'use client';

import { useState, useEffect, useCallback } from 'react';
import { differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns';
import { th } from 'date-fns/locale';
import type { LeaveRequest, Personnel } from '@/types';
import BeachAccessIcon from '@mui/icons-material/BeachAccess';
import RefreshIcon from '@mui/icons-material/Refresh';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EditIcon from '@mui/icons-material/Edit';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import InfoIcon from '@mui/icons-material/Info';
import {
  Box,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Pagination,
  Select,
  MenuItem,
} from '@mui/material';
import PageHeader from '@/components/layout/PageHeader';
import LeaveFormModal from '@/components/leave/LeaveFormModal';
import LeaveHistoryCalendar from '@/components/leave/LeaveHistoryCalendar';
import { useToast } from '@/hooks/useToast';

export default function LeavePage() {
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');
  const [activeLeaves, setActiveLeaves] = useState<LeaveRequest[]>([]);
  const [historyLeaves, setHistoryLeaves] = useState<LeaveRequest[]>([]);
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingLeave, setEditingLeave] = useState<LeaveRequest | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [confirmReturn, setConfirmReturn] = useState<LeaveRequest | null>(null);

  const [activePage, setActivePage] = useState(1);
  const [activeRowsPerPage, setActiveRowsPerPage] = useState(10);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyRowsPerPage, setHistoryRowsPerPage] = useState(10);

  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [leaveRes, pRes] = await Promise.all([
        fetch('/api/leave'),
        fetch('/api/personnel'),
      ]);

      if (leaveRes.ok) {
        const data = await leaveRes.json();
        setActiveLeaves(data.activeLeaves || []);
        setHistoryLeaves(data.historyLeaves || []);
      }
      if (pRes.ok) {
        const data = await pRes.json();
        setPersonnel(data.personnel || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setActivePage(1);
  }, [activeRowsPerPage]);

  useEffect(() => {
    setHistoryPage(1);
  }, [historyRowsPerPage]);

  const handleSaveLeave = async (data: {
    id?: string;
    personnelId?: string;
    startDate: string;
    days: number;
    reason: string;
  }) => {
    const isEdit = Boolean(data.id);
    const res = await fetch('/api/leave', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'ไม่สามารถบันทึกข้อมูลได้');
    }
    showToast(isEdit ? 'อัปเดตข้อมูลการลาเรียบร้อยแล้ว' : 'บันทึกการลาเรียบร้อยแล้ว', 'success');
    setShowForm(false);
    setEditingLeave(null);
    loadData();
  };

  const handleReturnToDuty = async (id: string) => {
    try {
      const res = await fetch('/api/leave', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'return' }),
      });
      if (res.ok) {
        showToast('บันทึกกลับเข้าปฏิบัติหน้าที่เรียบร้อยแล้ว', 'success');
        loadData();
      } else {
        const err = await res.json();
        showToast(`เกิดข้อผิดพลาด: ${err.error || 'ไม่สามารถทำรายการได้'}`, 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('เกิดข้อผิดพลาดในการเชื่อมต่อ', 'error');
    }
  };

  const handleDeleteLeave = async (id: string) => {
    try {
      const res = await fetch(`/api/leave?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to delete leave');
      }
      showToast('ลบประวัติการลาเรียบร้อยแล้ว', 'success');
      setSelectedRequest(null);
      loadData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'เกิดข้อผิดพลาดในการลบ';
      showToast(msg, 'error');
    }
  };

  const getPersonnelName = (req: LeaveRequest) => {
    const p = req.personnel || personnel.find((x) => x.id === req.personnelId);
    return p ? `${p.rank}${p.firstName} ${p.lastName}` : `ID: ${req.personnelId}`;
  };

  const getPersonnelBatch = (req: LeaveRequest) => {
    const p = req.personnel || personnel.find((x) => x.id === req.personnelId);
    return p?.batch ? `ผลัด ${p.batch}` : '';
  };

  const formatDateRange = (start: string, end: string) => {
    if (!end) return `${format(parseISO(start), 'd MMM yy', { locale: th })} - ไม่มีกำหนด`;
    const s = format(parseISO(start), 'd MMM', { locale: th });
    const e = format(parseISO(end), 'd MMM yy', { locale: th });
    return start === end ? format(parseISO(start), 'd MMM yyyy', { locale: th }) : `${s} - ${e}`;
  };

  const RemainingBadge = ({ endDate }: { endDate: string }) => {
    if (!endDate) {
      return <span className="badge badge-slate">ไม่มีกำหนด</span>;
    }
    const diff = differenceInCalendarDays(parseISO(endDate), startOfDay(new Date()));
    if (diff > 0) {
      return <span className="badge badge-blue">เหลืออีก {diff} วัน</span>;
    }
    if (diff === 0) {
      return <span className="badge badge-yellow">กลับวันนี้</span>;
    }
    return <span className="badge badge-red">เกินกำหนด {Math.abs(diff)} วัน</span>;
  };

  const activePageCount = Math.ceil(activeLeaves.length / activeRowsPerPage);
  const currentActiveLeaves = activeLeaves.slice(
    (activePage - 1) * activeRowsPerPage,
    activePage * activeRowsPerPage
  );

  const historyPageCount = Math.ceil(historyLeaves.length / historyRowsPerPage);
  const currentHistoryLeaves = historyLeaves.slice(
    (historyPage - 1) * historyRowsPerPage,
    historyPage * historyRowsPerPage
  );

  return (
    <>
      <PageHeader
        title="จัดการการลา"
        description="บันทึกการลากำลังพล"
        action={
          <Box sx={{ display: 'flex', gap: 1 }}>
            {/* <IconButton onClick={loadData} disabled={loading} size="small" aria-label="รีเฟรช">
              <RefreshIcon fontSize="small" />
            </IconButton> */}
            <Button
              variant="contained"
              size="small"
              startIcon={<BeachAccessIcon />}
              onClick={() => {
                setEditingLeave(null);
                setShowForm(true);
              }}
              sx={{ bgcolor: 'rgba(0, 140, 255, 1)', '&:hover': { bgcolor: 'rgba(0, 140, 255, 1)' }, textTransform: 'none', borderRadius: 2 }}
            >
              บันทึกการลา
            </Button>
          </Box>
        }
      />

      {/* Tabs */}
      <div
        style={{
          display: 'inline-flex',
          gap: 6,
          padding: 4,
          borderRadius: 10,
          backgroundColor: 'rgba(13, 27, 42, 0.06)',
          marginBottom: 16,
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 14px',
            borderRadius: 8,
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: 13.5,
            fontWeight: activeTab === 'active' ? 600 : 500,
            backgroundColor: activeTab === 'active' ? 'rgba(0, 140, 255, 1)' : 'transparent',
            color: activeTab === 'active' ? '#ffffffff' : '#64748b',
            boxShadow: activeTab === 'active' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          กำลังลาอยู่
          {activeLeaves.length > 0 && (
            <span className="badge badge-blue" style={{ padding: '2px 6px', fontSize: 10 }}>
              {activeLeaves.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '7px 14px',
            borderRadius: 8,
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: 13.5,
            fontWeight: activeTab === 'history' ? 600 : 500,
            backgroundColor: activeTab === 'history' ? 'rgba(0, 140, 255, 1)' : 'transparent',
            color: activeTab === 'history' ? '#ffffffff' : '#64748b',
            boxShadow: activeTab === 'history' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          ประวัติการลา
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 88, borderRadius: 12 }} />
          ))}
        </div>
      ) : activeTab === 'active' ? (
        <div className="flex flex-col gap-3">
          {activeLeaves.length === 0 ? (
            <div className="empty-state card">
              <BeachAccessIcon sx={{ fontSize: 40, color: 'var(--color-text-muted)', mb: 1 }} />
              <div className="empty-state-title">ไม่มีกำลังพลที่กำลังลาอยู่</div>
              <div className="empty-state-desc">กดปุ่ม &ldquo;บันทึกการลา&rdquo; เพื่อเพิ่มรายการลาใหม่</div>
            </div>
          ) : (
            <>
              {currentActiveLeaves.map((req) => (
                <div
                  key={req.id}
                  className="card"
                  onClick={() => setSelectedRequest(req)}
                  style={{ padding: '12px 16px', cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 14, color: 'var(--color-navy)' }}>
                      {getPersonnelName(req)}
                    </strong>
                    {getPersonnelBatch(req) && (
                      <span className="badge badge-slate" style={{ fontSize: 11 }}>
                        {getPersonnelBatch(req)}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                    <span>
                      <span>วันที่: </span>
                      <strong style={{ color: 'var(--color-text)' }}>
                        {formatDateRange(req.startDate, req.endDate)}
                      </strong>
                      {req.days ? <span> ({req.days} วัน)</span> : null}
                    </span>
                    <RemainingBadge endDate={req.endDate} />
                  </div>
                </div>
              ))}

              {activeLeaves.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    marginTop: 8,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      แสดงหน้าละ:
                    </Typography>
                    <Select
                      size="small"
                      value={activeRowsPerPage}
                      onChange={(e) => setActiveRowsPerPage(Number(e.target.value))}
                      sx={{ fontSize: 13, height: 32 }}
                    >
                      <MenuItem value={10}>10</MenuItem>
                      <MenuItem value={20}>20</MenuItem>
                      <MenuItem value={50}>50</MenuItem>
                    </Select>
                    <Typography variant="body2" color="text.secondary">
                      ทั้งหมด {activeLeaves.length} รายการ
                    </Typography>
                  </Box>
                  {activePageCount > 1 && (
                    <Pagination
                      count={activePageCount}
                      page={activePage}
                      onChange={(_, v) => setActivePage(v)}
                      color="primary"
                      size="small"
                    />
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <LeaveHistoryCalendar leaves={historyLeaves} onSelectLeave={setSelectedRequest} />
      )}

      {/* Create / Edit Leave Modal */}
      {showForm && (
        <LeaveFormModal
          personnel={personnel}
          initialData={editingLeave}
          onClose={() => {
            setShowForm(false);
            setEditingLeave(null);
          }}
          onSubmit={handleSaveLeave}
        />
      )}

      {/* Details Dialog */}
      <Dialog
        open={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        maxWidth="xs"
        fullWidth
      >
        {selectedRequest && (
          <>
            <DialogTitle sx={{ fontWeight: 700, color: 'var(--color-navy)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1.5 }}>
              <span>รายละเอียดการลา</span>
              <IconButton
                size="small"
                onClick={() => setSelectedRequest(null)}
                aria-label="ปิด"
                sx={{ color: 'text.secondary' }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: 14 }}>
                <div>
                  <Typography variant="caption" color="text.secondary">กำลังพล</Typography>
                  <Typography sx={{ fontWeight: 600 }}>{getPersonnelName(selectedRequest)}</Typography>
                </div>
                <div>
                  <Typography variant="caption" color="text.secondary">ช่วงวันที่ลา</Typography>
                  <Typography>
                    {formatDateRange(selectedRequest.startDate, selectedRequest.endDate)}
                    {selectedRequest.days ? ` (${selectedRequest.days} วัน)` : ''}
                  </Typography>
                </div>
                <div>
                  <Typography variant="caption" color="text.secondary">สถานะ</Typography>
                  <div style={{ marginTop: 4 }}>
                    {selectedRequest.status === 'returned' ? (
                      <span className="badge badge-green">กลับเข้าปฏิบัติหน้าที่แล้ว</span>
                    ) : (
                      // <RemainingBadge endDate={selectedRequest.endDate} />
                      <Typography>ลาเยี่ยมญาติ</Typography>
                      
                      // <span className="badge badge-green">ลาเยี่ยมญาติ</span>
                      
                    )}
                  </div>
                </div>
                {selectedRequest.reason && (
                  <div>
                    <Typography variant="caption" color="text.secondary">เหตุผล / หมายเหตุ</Typography>
                    <Typography>{selectedRequest.reason}</Typography>
                  </div>
                )}
                {selectedRequest.returnedAt && (
                  <div>
                    <Typography variant="caption" color="text.secondary">วันเวลาที่กลับเข้าปฏิบัติหน้าที่</Typography>
                    <Typography>
                      {format(parseISO(selectedRequest.returnedAt), 'd MMM yyyy HH:mm', { locale: th })}
                    </Typography>
                  </div>
                )}
              </Box>
            </DialogContent>
            <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 3, pb: 2 }}>
              {selectedRequest.status === 'returned' && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteIcon fontSize="small" />}
                  onClick={() => handleDeleteLeave(selectedRequest.id)}
                  sx={{ textTransform: 'none', borderRadius: 2 }}
                >
                  ลบประวัติ
                </Button>
              )}
              {selectedRequest.status !== 'returned' && (
                <>
                  <Button
                    size="small"
                    variant="contained"
                    color="warning"
                    // startIcon={<EditIcon fontSize="small" />}
                    onClick={() => {
                      const req = selectedRequest;
                      setSelectedRequest(null);
                      setEditingLeave(req);
                      setShowForm(true);
                    }}
                    sx={{ textTransform: 'none', borderRadius: 2 }}
                  >
                    แก้ไข
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    // startIcon={<CheckCircleIcon fontSize="small" />}
                    onClick={() => {
                      const req = selectedRequest;
                      setSelectedRequest(null);
                      setConfirmReturn(req);
                    }}
                    sx={{ textTransform: 'none', borderRadius: 2 }}
                  >
                    กลับมาประจำการ
                  </Button>
                </>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Confirm Return to Duty Dialog */}
      <Dialog
        open={Boolean(confirmReturn)}
        onClose={() => setConfirmReturn(null)}
        maxWidth="xs"
        fullWidth
      >
        {confirmReturn && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>ยืนยันกลับเข้าปฏิบัติหน้าที่</DialogTitle>
            <DialogContent>
              <Typography variant="body2">
                ยืนยันว่า <strong>{getPersonnelName(confirmReturn)}</strong> กลับเข้าปฏิบัติหน้าที่แล้ว?
                ระบบจะเปลี่ยนสถานะกำลังพลกลับเป็น &ldquo;ปกติ&rdquo;
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirmReturn(null)} sx={{ textTransform: 'none' }}>
                ยกเลิก
              </Button>
              <Button
                variant="contained"
                color="success"
                onClick={() => {
                  const id = confirmReturn.id;
                  setConfirmReturn(null);
                  handleReturnToDuty(id);
                }}
                sx={{ textTransform: 'none' }}
              >
                ยืนยัน
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
