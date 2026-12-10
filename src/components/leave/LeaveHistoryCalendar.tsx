'use client';

import { useState, useMemo } from 'react';
import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  addMonths,
  subMonths,
  addDays,
  subDays,
  eachDayOfInterval,
  isWithinInterval,
  startOfDay,
  max as maxDate,
  min as minDate,
} from 'date-fns';
import { th } from 'date-fns/locale';
import SearchIcon from '@mui/icons-material/Search';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import type { LeaveRequest } from '@/types';

interface LeaveHistoryCalendarProps {
  leaves: LeaveRequest[];
  onSelectLeave: (leave: LeaveRequest) => void;
}

type RangeMode = 'month' | '14days' | '30days' | 'custom';

export default function LeaveHistoryCalendar({ leaves, onSelectLeave }: LeaveHistoryCalendarProps) {
  const [mode, setMode] = useState<RangeMode>('month');
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfDay(new Date()));
  const [customStart, setCustomStart] = useState<string>(() =>
    format(startOfMonth(new Date()), 'yyyy-MM-dd')
  );
  const [customEnd, setCustomEnd] = useState<string>(() =>
    format(endOfMonth(new Date()), 'yyyy-MM-dd')
  );
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState<string>('all');

  const { rangeStart, rangeEnd } = useMemo(() => {
    if (mode === 'month') {
      return { rangeStart: startOfMonth(anchorDate), rangeEnd: endOfMonth(anchorDate) };
    }
    if (mode === '14days') {
      return { rangeStart: subDays(anchorDate, 13), rangeEnd: anchorDate };
    }
    if (mode === '30days') {
      return { rangeStart: subDays(anchorDate, 29), rangeEnd: anchorDate };
    }
    try {
      const s = startOfDay(parseISO(customStart));
      const e = startOfDay(parseISO(customEnd));
      return s <= e ? { rangeStart: s, rangeEnd: e } : { rangeStart: e, rangeEnd: s };
    } catch {
      return { rangeStart: startOfMonth(new Date()), rangeEnd: endOfMonth(new Date()) };
    }
  }, [mode, anchorDate, customStart, customEnd]);

  const days = useMemo(() => {
    const diffDays = Math.round((rangeEnd.getTime() - rangeStart.getTime()) / 86400000);
    if (diffDays > 90) {
      return eachDayOfInterval({ start: rangeStart, end: addDays(rangeStart, 90) });
    }
    return eachDayOfInterval({ start: rangeStart, end: rangeEnd });
  }, [rangeStart, rangeEnd]);

  const batches = useMemo(() => {
    const set = new Set<string>();
    leaves.forEach((l) => {
      if (l.personnel?.batch) set.add(String(l.personnel.batch));
    });
    return Array.from(set).sort();
  }, [leaves]);

  const personnelRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<
      string,
      {
        personnelId: string;
        name: string;
        batch?: string;
        leaves: LeaveRequest[];
      }
    >();

    leaves.forEach((leave) => {
      if (!leave.startDate || !leave.endDate) return;
      const lStart = startOfDay(parseISO(leave.startDate));
      const lEnd = startOfDay(parseISO(leave.endDate));
      if (lEnd < rangeStart || lStart > rangeEnd) return;

      const name = leave.personnel
        ? `${leave.personnel.rank}${leave.personnel.firstName} ${leave.personnel.lastName}`
        : leave.personnelId;
      const batch = leave.personnel?.batch ? String(leave.personnel.batch) : undefined;

      if (q && !name.toLowerCase().includes(q)) return;
      if (batchFilter !== 'all' && batch !== batchFilter) return;

      const existing = map.get(leave.personnelId);
      if (existing) {
        existing.leaves.push(leave);
      } else {
        map.set(leave.personnelId, {
          personnelId: leave.personnelId,
          name,
          batch,
          leaves: [leave],
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'th'));
  }, [leaves, rangeStart, rangeEnd, search, batchFilter]);

  const handlePrev = () => {
    if (mode === 'month') setAnchorDate((d) => subMonths(d, 1));
    else if (mode === '14days') setAnchorDate((d) => subDays(d, 14));
    else if (mode === '30days') setAnchorDate((d) => subDays(d, 30));
  };

  const handleNext = () => {
    if (mode === 'month') setAnchorDate((d) => addMonths(d, 1));
    else if (mode === '14days') setAnchorDate((d) => addDays(d, 14));
    else if (mode === '30days') setAnchorDate((d) => addDays(d, 30));
  };

  const rangeLabel =
    mode === 'month'
      ? format(rangeStart, 'MMMM yyyy', { locale: th })
      : `${format(rangeStart, 'd MMM', { locale: th })} - ${format(rangeEnd, 'd MMM yyyy', { locale: th })}`;

  const colWidth = 34;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Controls */}
      <div
        className="card"
        style={{
          padding: 12,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select
            className="input"
            value={mode}
            onChange={(e) => setMode(e.target.value as RangeMode)}
            style={{ width: 'auto', minWidth: 120, padding: '6px 10px', fontSize: 13 }}
          >
            <option value="month">รายเดือน</option>
            <option value="14days">14 วันล่าสุด</option>
            <option value="30days">30 วันล่าสุด</option>
            <option value="custom">กำหนดเอง</option>
          </select>

          {mode !== 'custom' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handlePrev}
                style={{ padding: '4px 6px' }}
                aria-label="ก่อนหน้า"
              >
                <ChevronLeftIcon fontSize="small" />
              </button>
              <span style={{ fontSize: 13, fontWeight: 600, minWidth: 130, textAlign: 'center' }}>
                {rangeLabel}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleNext}
                style={{ padding: '4px 6px' }}
                aria-label="ถัดไป"
              >
                <ChevronRightIcon fontSize="small" />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <input
                type="date"
                className="input"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                style={{ width: 'auto', padding: '5px 8px', fontSize: 13 }}
              />
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>ถึง</span>
              <input
                type="date"
                className="input"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                style={{ width: 'auto', padding: '5px 8px', fontSize: 13 }}
              />
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <SearchIcon
              style={{
                position: 'absolute',
                left: 8,
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: 16,
                color: 'var(--text-muted, #9ca3af)',
              }}
            />
            <input
              type="text"
              className="input"
              placeholder="ค้นหาชื่อ-สกุล..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: 28, paddingRight: 10, paddingTop: 6, paddingBottom: 6, fontSize: 13, width: 170 }}
            />
          </div>

          <select
            className="input"
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            style={{ width: 'auto', minWidth: 110, padding: '6px 10px', fontSize: 13 }}
          >
            <option value="all">ทุกผลัด</option>
            {batches.map((b) => (
              <option key={b} value={b}>
                ผลัด {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Timeline Matrix */}
      {personnelRows.length === 0 ? (
        <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted, #6b7280)', fontSize: 14 }}>
          ไม่พบประวัติการลาในช่วงเวลาที่เลือก
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <div style={{ minWidth: 180 + days.length * colWidth }}>
              {/* Header Row */}
              <div
                style={{
                  display: 'flex',
                  borderBottom: '1px solid var(--border-color, rgba(255,255,255,0.1))',
                  backgroundColor: 'rgba(13, 27, 42, 0.03)',
                }}
              >
                <div
                  style={{
                    width: 180,
                    minWidth: 180,
                    position: 'sticky',
                    left: 0,
                    zIndex: 2,
                    backgroundColor: 'var(--bg-card, #fff)',
                    padding: '10px 12px',
                    fontSize: 12.5,
                    fontWeight: 600,
                    borderRight: '1px solid var(--border-color, rgba(255,255,255,0.1))',
                  }}
                >
                  กำลังพล ({personnelRows.length})
                </div>
                <div style={{ display: 'flex' }}>
                  {days.map((day) => {
                    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                    return (
                      <div
                        key={day.toISOString()}
                        style={{
                          width: colWidth,
                          minWidth: colWidth,
                          textAlign: 'center',
                          padding: '6px 2px',
                          fontSize: 11,
                          borderRight: '1px solid var(--border-color, rgba(255,255,255,0.06))',
                          backgroundColor: isWeekend ? 'rgba(0,0,0,0.03)' : 'transparent',
                        }}
                      >
                        <div style={{ fontWeight: 600 }}>{format(day, 'd')}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted, #9ca3af)' }}>
                          {format(day, 'MMM', { locale: th })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Personnel Rows */}
              {personnelRows.map((row) => (
                <div
                  key={row.personnelId}
                  style={{
                    display: 'flex',
                    borderBottom: '1px solid var(--border-color, rgba(255,255,255,0.06))',
                    alignItems: 'stretch',
                  }}
                >
                  <div
                    onClick={() => row.leaves[0] && onSelectLeave(row.leaves[0])}
                    style={{
                      width: 180,
                      minWidth: 180,
                      position: 'sticky',
                      left: 0,
                      zIndex: 1,
                      backgroundColor: 'var(--bg-card, #fff)',
                      padding: '8px 12px',
                      borderRight: '1px solid var(--border-color, rgba(255,255,255,0.1))',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {row.name}
                    </div>
                    {row.batch && (
                      <div style={{ fontSize: 11, color: 'var(--text-muted, #9ca3af)' }}>
                        ผลัด {row.batch}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', position: 'relative' }}>
                    {days.map((day) => {
                      const matchingLeave = row.leaves.find((l) =>
                        isWithinInterval(day, {
                          start: startOfDay(parseISO(l.startDate)),
                          end: startOfDay(parseISO(l.endDate)),
                        })
                      );
                      const isWeekend = day.getDay() === 0 || day.getDay() === 6;

                      return (
                        <div
                          key={day.toISOString()}
                          onClick={() => matchingLeave && onSelectLeave(matchingLeave)}
                          title={
                            matchingLeave
                              ? `${format(parseISO(matchingLeave.startDate), 'd MMM', { locale: th })} - ${format(parseISO(matchingLeave.endDate), 'd MMM yy', { locale: th })} (${matchingLeave.days || 1} วัน)`
                              : undefined
                          }
                          style={{
                            width: colWidth,
                            minWidth: colWidth,
                            minHeight: 42,
                            borderRight: '1px solid var(--border-color, rgba(255,255,255,0.06))',
                            backgroundColor: isWeekend ? 'rgba(0,0,0,0.02)' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: matchingLeave ? 'pointer' : 'default',
                          }}
                        >
                          {matchingLeave && (
                            <div
                              style={{
                                width: '100%',
                                height: 22,
                                backgroundColor: 'rgba(16, 185, 129, 0.22)',
                                borderTop: '2px solid #10b981',
                                borderBottom: '2px solid #10b981',
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
