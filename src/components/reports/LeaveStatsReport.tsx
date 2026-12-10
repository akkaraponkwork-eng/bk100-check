'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Box, Typography, CircularProgress, Button, Chip
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  differenceInCalendarDays,
} from 'date-fns';
import { th } from 'date-fns/locale';
import { exportToExcel } from '@/utils/export';
import type { Personnel } from '@/types';

type PeriodMode = 'monthly' | 'custom';
type LeaveStatusFilter = 'all' | 'on_leave' | 'no_leave';

interface LeaveItem {
  id: string;
  personnelId: string;
  startDate: string;
  endDate?: string | null;
  status: string;
  reason?: string;
}

const INCLUDED_STATUSES = new Set(['active', 'returned', 'approved']);

function formatThaiDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), 'd MMM yy', { locale: th });
  } catch {
    return dateStr;
  }
}

export default function LeaveStatsReport() {
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const [periodMode, setPeriodMode] = useState<PeriodMode>('monthly');
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [customStart, setCustomStart] = useState(
    format(startOfMonth(new Date()), 'yyyy-MM-dd')
  );
  const [customEnd, setCustomEnd] = useState(todayStr);

  const [statusFilter, setStatusFilter] = useState<LeaveStatusFilter>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');

  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [allLeaves, setAllLeaves] = useState<LeaveItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [pRes, lRes] = await Promise.all([
          fetch('/api/personnel'),
          fetch('/api/leave'),
        ]);
        const pData = await pRes.json();
        const lData = await lRes.json();

        setPersonnel(pData.personnel || []);
        const leaves: LeaveItem[] =
          lData.allRequests ||
          [...(lData.activeLeaves || []), ...(lData.historyLeaves || [])];
        setAllLeaves(leaves);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const { rangeStart, rangeEnd, periodLabel } = useMemo(() => {
    if (periodMode === 'monthly') {
      const base = parseISO(`${month}-01`);
      const s = format(startOfMonth(base), 'yyyy-MM-dd');
      const e = format(endOfMonth(base), 'yyyy-MM-dd');
      const label = format(base, 'MMMM yyyy', { locale: th });
      return { rangeStart: s, rangeEnd: e, periodLabel: `ประจำเดือน ${label}` };
    }
    const s = customStart <= customEnd ? customStart : customEnd;
    const e = customStart <= customEnd ? customEnd : customStart;
    return {
      rangeStart: s,
      rangeEnd: e,
      periodLabel: `ช่วงวันที่ ${formatThaiDate(s)} - ${formatThaiDate(e)}`,
    };
  }, [periodMode, month, customStart, customEnd]);

  const eligiblePersonnel = useMemo(
    () =>
      personnel.filter((p) => {
        const batch = String(p.batch ?? '').trim();
        const status = String(p.status ?? '').trim();
        const excludedStatuses = ['จ่ายการ', 'ปลดประจำการ', 'Payment', 'out_of_service'];
        return batch !== '100' && !excludedStatuses.includes(status);
      }),
    [personnel]
  );

  const batches = useMemo(() => {
    const set = new Set<string>();
    eligiblePersonnel.forEach((p) => {
      if (p.batch) set.add(String(p.batch));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'));
  }, [eligiblePersonnel]);

  const rows = useMemo(() => {
    const statsByPerson: Record<
      string,
      {
        count: number;
        days: number;
        leaves: { startDate: string; endDate: string | null; status: string }[];
      }
    > = {};

    allLeaves.forEach((leave) => {
      if (!INCLUDED_STATUSES.has(leave.status)) return;
      if (!leave.startDate) return;

      const leaveStart = leave.startDate.slice(0, 10);
      const leaveEnd = leave.endDate ? leave.endDate.slice(0, 10) : todayStr;

      if (leaveStart > rangeEnd || leaveEnd < rangeStart) return;

      const overlapStart = leaveStart > rangeStart ? leaveStart : rangeStart;
      const overlapEnd = leaveEnd < rangeEnd ? leaveEnd : rangeEnd;
      const overlapDays =
        differenceInCalendarDays(parseISO(overlapEnd), parseISO(overlapStart)) + 1;

      if (overlapDays <= 0) return;

      if (!statsByPerson[leave.personnelId]) {
        statsByPerson[leave.personnelId] = { count: 0, days: 0, leaves: [] };
      }
      statsByPerson[leave.personnelId].count += 1;
      statsByPerson[leave.personnelId].days += overlapDays;
      statsByPerson[leave.personnelId].leaves.push({
        startDate: leaveStart,
        endDate: leave.endDate ? leave.endDate.slice(0, 10) : null,
        status: leave.status,
      });
    });

    return eligiblePersonnel
      .filter((p) => batchFilter === 'all' || String(p.batch) === batchFilter)
      .map((p) => {
        const st = statsByPerson[p.id];
        if (st) {
          return {
            personnel: p,
            count: st.count,
            days: st.days,
            leaves: st.leaves,
          };
        }
        const pStatus = String(p.status ?? '').trim();
        if (pStatus === 'ลา' || pStatus === 'leave') {
          return {
            personnel: p,
            count: 1,
            days: 0,
            leaves: [{ startDate: todayStr, endDate: null, status: 'active' }],
          };
        }
        return {
          personnel: p,
          count: 0,
          days: 0,
          leaves: [],
        };
      })
      .filter((row) => {
        if (statusFilter === 'on_leave') return row.count > 0;
        if (statusFilter === 'no_leave') return row.count === 0;
        return true;
      });
  }, [allLeaves, eligiblePersonnel, batchFilter, statusFilter, rangeStart, rangeEnd, todayStr]);

  const handleExport = () => {
    const data = rows.map((row, index) => {
      const p = row.personnel;
      const leaveSummary =
        row.leaves.length === 0
          ? 'ไม่ได้ลา'
          : row.leaves
              .map((l) => {
                const endLabel = l.endDate ? formatThaiDate(l.endDate) : 'กำลังลา';
                const statusLabel = l.status === 'active' ? 'กำลังลา' : 'กลับแล้ว';
                return `${formatThaiDate(l.startDate)} - ${endLabel} (${statusLabel})`;
              })
              .join(', ');

      return {
        ลำดับ: index + 1,
        'ชื่อ-สกุล': `${p.rank}${p.firstName} ${p.lastName}`,
        ผลัด: p.batch,
        'จำนวนครั้งที่ลา': row.count,
        จำนวนวันลา: row.days,
        'ช่วงวันที่ลา / สถานะ': leaveSummary,
      };
    });

    const suffix = periodMode === 'monthly' ? month : `${rangeStart}_${rangeEnd}`;
    exportToExcel(data, `สถิติการลา_${suffix}`, 'LeaveStats');
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
          mb: 3,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          สถิติการลากำลังพล
        </Typography>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          {/* Period Mode Toggle */}
          <Box
            sx={{
              display: 'inline-flex',
              border: '1px solid var(--color-border)',
              borderRadius: 2,
              overflow: 'hidden',
            }}
          >
            <Button
              size="small"
              variant={periodMode === 'monthly' ? 'contained' : 'text'}
              onClick={() => setPeriodMode('monthly')}
              sx={{ borderRadius: 0 }}
            >
              รายเดือน
            </Button>
            <Button
              size="small"
              variant={periodMode === 'custom' ? 'contained' : 'text'}
              onClick={() => setPeriodMode('custom')}
              sx={{ borderRadius: 0 }}
            >
              กำหนดช่วงวัน
            </Button>
          </Box>

          {periodMode === 'monthly' ? (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              style={{
                padding: '7px 12px',
                borderRadius: 8,
                border: '1px solid var(--color-border)',
              }}
            />
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                style={{
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                }}
              />
              <Typography variant="body2" color="text.secondary">
                ถึง
              </Typography>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                style={{
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                }}
              />
            </Box>
          )}

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as LeaveStatusFilter)}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid var(--color-border)',
            }}
          >
            <option value="all">ทั้งหมด</option>
            <option value="on_leave">ผู้ที่ลา</option>
            <option value="no_leave">ผู้ที่ไม่ได้ลา</option>
          </select>

          {/* Batch Filter */}
          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid var(--color-border)',
            }}
          >
            <option value="all">ทุกผลัด</option>
            {batches.map((b) => (
              <option key={b} value={b}>
                ผลัด {b}
              </option>
            ))}
          </select>

          <Button
            variant="contained"
            startIcon={<DownloadIcon />}
            onClick={handleExport}
            disabled={loading || rows.length === 0}
          >
            Export Excel
          </Button>
        </Box>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Box className="print-area">
          <Typography variant="h5" align="center" sx={{ fontWeight: 700 }} gutterBottom>
            สถิติการลากำลังพล
          </Typography>
          <Typography variant="subtitle1" align="center" gutterBottom color="text.secondary">
            {periodLabel} (แสดง {rows.length} นาย)
          </Typography>

          <Box sx={{ mt: 3, overflowX: 'auto' }}>
            <table
              className="responsive-table"
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                border: '1px solid var(--color-border)',
              }}
            >
              <thead>
                <tr style={{ backgroundColor: 'var(--color-surface-2)' }}>
                  <th style={{ padding: '12px', border: '1px solid var(--color-border)', textAlign: 'center', width: '60px' }}>
                    ลำดับ
                  </th>
                  <th style={{ padding: '12px', border: '1px solid var(--color-border)', textAlign: 'left' }}>
                    ชื่อ-สกุล
                  </th>
                  <th style={{ padding: '12px', border: '1px solid var(--color-border)', textAlign: 'center' }}>
                    ผลัด
                  </th>
                  <th style={{ padding: '12px', border: '1px solid var(--color-border)', textAlign: 'center' }}>
                    จำนวนครั้งที่ลา
                  </th>
                  <th style={{ padding: '12px', border: '1px solid var(--color-border)', textAlign: 'center' }}>
                    จำนวนวันลา
                  </th>
                  <th style={{ padding: '12px', border: '1px solid var(--color-border)', textAlign: 'left' }}>
                    ช่วงวันที่ลา / สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        padding: '24px',
                        textAlign: 'center',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      ไม่มีข้อมูล (No Data)
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => {
                    const p = row.personnel;
                    return (
                      <tr key={p.id}>
                        <td
                          data-label="ลำดับ"
                          style={{
                            padding: '12px',
                            border: '1px solid var(--color-border)',
                            textAlign: 'center',
                          }}
                        >
                          {index + 1}
                        </td>
                        <td
                          data-label="ชื่อ-สกุล"
                          style={{ padding: '12px', border: '1px solid var(--color-border)' }}
                        >
                          {p.rank}
                          {p.firstName} {p.lastName}
                        </td>
                        <td
                          data-label="ผลัด"
                          style={{
                            padding: '12px',
                            border: '1px solid var(--color-border)',
                            textAlign: 'center',
                          }}
                        >
                          {p.batch}
                        </td>
                        <td
                          data-label="จำนวนครั้งที่ลา"
                          style={{
                            padding: '12px',
                            border: '1px solid var(--color-border)',
                            textAlign: 'center',
                          }}
                        >
                          {row.count}
                        </td>
                        <td
                          data-label="จำนวนวันลา"
                          style={{
                            padding: '12px',
                            border: '1px solid var(--color-border)',
                            textAlign: 'center',
                            fontWeight: 600,
                            color: 'var(--color-primary-dark)',
                          }}
                        >
                          {row.days}
                        </td>
                        <td
                          data-label="ช่วงวันที่ลา / สถานะ"
                          style={{ padding: '12px', border: '1px solid var(--color-border)' }}
                        >
                          {row.leaves.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">
                              ไม่ได้ลา
                            </Typography>
                          ) : (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              {row.leaves.map((l, idx) => (
                                <Box
                                  key={idx}
                                  sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
                                >
                                  <Typography variant="body2">
                                    {formatThaiDate(l.startDate)} -{' '}
                                    {l.endDate ? formatThaiDate(l.endDate) : 'ปัจจุบัน'}
                                  </Typography>
                                  <Chip
                                    size="small"
                                    label={l.status === 'active' ? 'กำลังลา' : 'กลับแล้ว'}
                                    color={l.status === 'active' ? 'warning' : 'default'}
                                    variant="outlined"
                                  />
                                </Box>
                              ))}
                            </Box>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </Box>
        </Box>
      )}
    </Box>
  );
}
