'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { format, parseISO, differenceInCalendarDays, startOfDay } from 'date-fns';
import { th } from 'date-fns/locale';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import type { LeaveRequest } from '@/types';

interface ActiveLeavesTableProps {
  leaves: LeaveRequest[];
}

export default function ActiveLeavesTable({ leaves }: ActiveLeavesTableProps) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(leaves.length / pageSize));
  const paginatedLeaves = leaves.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const today = startOfDay(new Date());

  const renderRemainingBadge = (endDateStr: string) => {
    if (!endDateStr) {
      return (
        <span
          style={{
            display: 'inline-block',
            padding: '3px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            backgroundColor: 'rgba(100, 116, 139, 0.14)',
            color: '#64748b',
          }}
        >
          ไม่มีกำหนด
        </span>
      );
    }
    const diff = differenceInCalendarDays(parseISO(endDateStr), today);
    if (diff > 0) {
      return (
        <span
          style={{
            display: 'inline-block',
            padding: '3px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            backgroundColor: 'rgba(59, 130, 246, 0.12)',
            color: '#3b82f6',
          }}
        >
          เหลืออีก {diff} วัน
        </span>
      );
    }
    if (diff === 0) {
      return (
        <span
          style={{
            display: 'inline-block',
            padding: '3px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            backgroundColor: 'rgba(245, 158, 11, 0.14)',
            color: '#d97706',
          }}
        >
          กลับวันนี้
        </span>
      );
    }
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '3px 10px',
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 500,
          whiteSpace: 'nowrap',
          backgroundColor: 'rgba(239, 68, 68, 0.14)',
          color: '#ef4444',
        }}
      >
        เกินกำหนด {Math.abs(diff)} วัน
      </span>
    );
  };

  return (
    <div className="card" style={{ padding: 16 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <DirectionsWalkIcon fontSize="small" style={{ color: '#ef4444' }} />
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
            กำลังพลที่กำลังลาอยู่ ({leaves.length})
          </h3>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => router.push('/leave')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 12,
            padding: '4px 10px',
          }}
        >
          จัดการการลา
          <OpenInNewIcon style={{ fontSize: 14 }} />
        </button>
      </div>

      {leaves.length === 0 ? (
        <div
          style={{
            padding: '20px 12px',
            textAlign: 'center',
            color: 'var(--text-muted, #6b7280)',
            fontSize: 13,
          }}
        >
          ไม่มีกำลังพลที่กำลังลาอยู่
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {paginatedLeaves.map((leave) => {
              const name = leave.personnel
                ? `${leave.personnel.rank}${leave.personnel.firstName} ${leave.personnel.lastName}`
                : leave.personnelId;
              const startText = format(parseISO(leave.startDate), 'd MMM', { locale: th });
              const endText = leave.endDate
                ? format(parseISO(leave.endDate), 'd MMM yy', { locale: th })
                : 'ไม่มีกำหนด';

              return (
                <div
                  key={leave.id}
                  onClick={() => router.push('/leave')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 4px',
                    borderBottom: '1px solid var(--border-color, rgba(255,255,255,0.06))',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {name}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-muted, #9ca3af)',
                        marginTop: 2,
                      }}
                    >
                      {startText} - {endText}
                    </div>
                  </div>
                  <div style={{ flexShrink: 0 }}>
                    {renderRemainingBadge(leave.endDate)}
                  </div>
                </div>
              );
            })}
          </div>
          {totalPages > 1 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 12,
                paddingTop: 8,
                borderTop: '1px solid var(--border-color, rgba(255,255,255,0.06))',
                fontSize: 12,
                color: 'var(--text-muted, #9ca3af)',
              }}
            >
              <span>
                หน้า {page} / {totalPages}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                >
                  ก่อนหน้า
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                >
                  ถัดไป
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
