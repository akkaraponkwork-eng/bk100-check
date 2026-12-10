'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import type { Personnel, ExcelColumnMapping, ExcelRow } from '@/types';
import { useToast } from '@/hooks/useToast';
import {
  BarChart as BarChartIcon,
  Article as ArticleIcon,
  CheckCircle as CheckCircleIcon,
  Edit as EditIcon,
  Add as AddIcon,
  Close as CloseIcon,
  Delete as DeleteIcon,
  Group as GroupIcon,
  FileUpload as FileUploadIcon,
  Download as DownloadIcon,
  Star as StarIcon,
  Person as PersonIcon,
  FilterList as FilterListIcon,
  Search as SearchIcon,
  SwapVert as SwapVertIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  Save as SaveIcon,
  FormatListNumbered as FormatListNumberedIcon,
  Sort as SortIcon,
} from '@mui/icons-material';
import { Box, Button, Pagination, Select, MenuItem, SelectChangeEvent } from '@mui/material';
import PageHeader from '@/components/layout/PageHeader';

const RANK_OPTIONS = ['พลฯ', 'ส.ต.', 'จ.ส.ต.', 'ส.อ.', 'จ.ส.อ.', 'พล.อส.', 'พ.ต.', 'ร.ท.', 'ร.อ.', 'พ.อ.', 'อื่นๆ'];
const STATUS_LABELS: Record<Personnel['status'], string> = {
  available: 'ว่าง', on_duty: 'เวร', leave: 'ลา', sick: 'ป่วย', out_of_service: 'ปลดประจำการ', Penalized: 'ลงโทษ', Payment: 'จ่ายการ'
};

// ==================== Excel Import Modal ====================
function ExcelImportModal({
  onClose, onImport,
}: {
  onClose: () => void;
  onImport: (personnel: Omit<Personnel, 'id' | 'status' | 'dutyCount'>[]) => void;
}) {
  const [rows, setRows] = useState<ExcelRow[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ExcelColumnMapping>({
    rank: '', firstName: '', lastName: '', batch: '', phone: '',
  });
  const [step, setStep] = useState<'upload' | 'map' | 'preview'>('upload');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = new Uint8Array(e.target!.result as ArrayBuffer);
      const wb = XLSX.read(data, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<ExcelRow>(ws, { defval: '' });
      if (json.length > 0) {
        setColumns(Object.keys(json[0]));
        setRows(json);
        setStep('map');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const mappedPersonnel = rows.map(row => {
    let r = String(row[mapping.rank] || '').trim();
    if (!r || r === 'พลทหาร' || r === 'พล.ทหาร' || r === 'พลทหารฯ' || r === 'พล.ฯ') {
      r = 'พลฯ';
    }
    return {
      rank: r,
      firstName: String(row[mapping.firstName] || '').trim(),
      lastName: String(row[mapping.lastName] || '').trim(),
      batch: Number(row[mapping.batch]) || 0,
      phone: String(row[mapping.phone] || '').trim(),
      isNCOEligible: r !== 'พลฯ',
    };
  }).filter(p => p.firstName);

  const fieldLabels: Record<keyof ExcelColumnMapping, string> = {
    rank: 'ยศ', firstName: 'ชื่อ', lastName: 'นามสกุล', batch: 'ผลัด', phone: 'เบอร์โทร',
  };

  const handleDownloadTemplate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const ws = XLSX.utils.json_to_sheet([{
      'ยศ': 'พลฯ',
      'ชื่อ': 'สมชาย',
      'นามสกุล': 'รักชาติ',
      'ผลัด': '691',
      'เบอร์โทร': '0812345678'
    }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, 'personnel_template.xlsx');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        <div className="flex-between mb-4">
          <h2 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 4 }}><BarChartIcon fontSize="small" /> Import จาก Excel</h2>
          <button className="btn-icon btn-sm" onClick={onClose}><CloseIcon fontSize="small" /></button>
        </div>

        {/* Step Indicator */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {['อัปโหลด', 'Map Column', 'ยืนยัน'].map((s, i) => (
            <div key={s} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: i <= ['upload','map','preview'].indexOf(step) ? 'var(--color-primary-light)' : 'var(--color-text-muted)' }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: i <= ['upload','map','preview'].indexOf(step) ? 'var(--color-primary)' : 'var(--color-surface-2)', margin: '0 auto 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: 'white' }}>
                {i + 1}
              </div>
              {s}
            </div>
          ))}
        </div>

        {step === 'upload' && (
          <>
          <div
            onDrop={handleDrop}
            onDragOver={e => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
            style={{
              border: '2px dashed var(--color-border-light)', borderRadius: 12,
              padding: '40px 20px', textAlign: 'center', cursor: 'pointer',
              background: 'var(--color-surface-2)', transition: 'border-color 0.2s',
            }}
          >
            <ArticleIcon style={{ fontSize: 40, marginBottom: 12, color: 'var(--color-text-muted)' }} />
            <div style={{ fontWeight: 600, marginBottom: 4 }}>ลากไฟล์มาวางที่นี่</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>หรือคลิกเพื่อเลือกไฟล์ .xlsx, .xls</div>
            <input
              ref={fileRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
          </div>
          <button
            className="btn btn-ghost w-full mt-4"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13 }}
            onClick={handleDownloadTemplate}
          >
            <DownloadIcon fontSize="small" /> ดาวน์โหลดไฟล์ต้นแบบ (Template)
          </button>
        </>
        )}

        {step === 'map' && (
          <div>
            <p style={{ fontSize: 13, marginBottom: 12 }}>เลือก column ที่ตรงกับแต่ละข้อมูล</p>
            {(Object.keys(fieldLabels) as (keyof ExcelColumnMapping)[]).map(field => (
              <div className="form-group" key={field}>
                <label className="label">{fieldLabels[field]}</label>
                <select
                  className="select"
                  value={mapping[field]}
                  onChange={e => setMapping(prev => ({ ...prev, [field]: e.target.value }))}
                >
                  <option value="">— เลือก column —</option>
                  {columns.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>
            ))}
            <div style={{ marginTop: 8, padding: '10px 12px', background: 'var(--color-surface-2)', borderRadius: 8, fontSize: 12, color: 'var(--color-text-muted)' }}>
              ตัวอย่างแถวแรก: {columns.slice(0, 4).map(c => `${c}: "${String(rows[0]?.[c] ?? '')}"`).join(' | ')}
            </div>
            <button
              className="btn btn-primary w-full mt-4"
              disabled={!mapping.firstName || !mapping.lastName}
              onClick={() => setStep('preview')}
            >
              ดูตัวอย่างข้อมูล →
            </button>
          </div>
        )}

        {step === 'preview' && (
          <div>
            <p style={{ fontSize: 13, marginBottom: 12 }}>พบ <strong style={{ color: 'var(--color-primary-light)' }}>{mappedPersonnel.length}</strong> รายชื่อ</p>
            <div style={{ maxHeight: 300, overflow: 'auto', borderRadius: 8, border: '1px solid var(--color-border)' }}>
              {mappedPersonnel.slice(0, 20).map((p, i) => (
                <div key={i} style={{
                  padding: '8px 12px', fontSize: 13,
                  borderBottom: '1px solid var(--color-border)',
                  display: 'flex', gap: 8, alignItems: 'center',
                }}>
                  <span style={{ color: 'var(--color-primary-light)', minWidth: 60 }}>{p.rank}</span>
                  <span>{p.firstName} {p.lastName}</span>
                  {p.batch > 0 && <span className="badge badge-gray">ผลัด {p.batch}</span>}
                </div>
              ))}
              {mappedPersonnel.length > 20 && (
                <div style={{ padding: '8px 12px', fontSize: 12, color: 'var(--color-text-muted)' }}>
                  ...และอีก {mappedPersonnel.length - 20} รายชื่อ
                </div>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
              <button className="btn btn-ghost" onClick={() => setStep('map')}>← กลับ</button>
              <button className="btn btn-success" style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center' }} onClick={() => onImport(mappedPersonnel)}>
                <CheckCircleIcon fontSize="small" /> บันทึก {mappedPersonnel.length} รายชื่อ
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ==================== Add/Edit Modal ====================
function PersonnelModal({
  person, nextNum, onClose, onSave,
}: {
  person: Partial<Personnel> | null;
  nextNum: number;
  onClose: () => void;
  onSave: (p: Omit<Personnel, 'id'>) => void;
}) {
  const [form, setForm] = useState<Omit<Personnel, 'id'>>({
    rank: person?.rank || 'พลฯ',
    firstName: person?.firstName || '',
    lastName: person?.lastName || '',
    batch: person?.batch || 691,
    phone: person?.phone || '',
    status: person?.status || 'available',
    dutyCount: person?.dutyCount || 0,
    isNCOEligible: person?.isNCOEligible || false,
    num: person?.num ?? nextNum,
    bedNumber: person?.bedNumber || '',
  });

  const set = (k: keyof typeof form, v: unknown) =>
    setForm(prev => ({ ...prev, [k]: v }));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        <div className="flex-between mb-4">
          <h2 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 4 }}>
            {person?.firstName ? <><EditIcon fontSize="small" /> แก้ไข</> : <><AddIcon fontSize="small" /> เพิ่มกำลังพล</>}
          </h2>
          <button className="btn-icon btn-sm" onClick={onClose}><CloseIcon fontSize="small" /></button>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="label">ยศ</label>
            <select className="select" value={form.rank} onChange={e => set('rank', e.target.value)}>
              {RANK_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="label">ผลัด</label>
            <input className="input" type="number" value={form.batch} onChange={e => set('batch', Number(e.target.value))} placeholder="691" />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="label">ชื่อ</label>
            <input className="input" value={form.firstName} onChange={e => set('firstName', e.target.value)} placeholder="ชื่อ" />
          </div>
          <div className="form-group">
            <label className="label">นามสกุล</label>
            <input className="input" value={form.lastName} onChange={e => set('lastName', e.target.value)} placeholder="นามสกุล" />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="label">เบอร์โทร</label>
            <input className="input" type="tel" value={form.phone || ''} onChange={e => set('phone', e.target.value)} placeholder="08X-XXXXXXX" />
          </div>
          <div className="form-group">
            <label className="label">หมายเลขเตียง</label>
            <input className="input" type="text" value={form.bedNumber || ''} onChange={e => set('bedNumber', e.target.value)} placeholder="เช่น 42, A-1" />
          </div>
        </div>

        <div className="form-group">
          <label className="label">สถานะปัจจุบัน</label>
          <select className="select" value={form.status} onChange={e => set('status', e.target.value as Personnel['status'])}>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>

        <div className="form-group">
          <label className="label">จำนวนเวรสะสม</label>
          <input className="input" type="number" value={form.dutyCount} onChange={e => set('dutyCount', Number(e.target.value))} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--color-surface-2)', borderRadius: 8 }}>
            <input
              type="checkbox" id="nco-eligible"
              checked={form.isNCOEligible || false}
              onChange={e => set('isNCOEligible', e.target.checked)}
              style={{ width: 18, height: 18 }}
            />
            <label htmlFor="nco-eligible" style={{ fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
              <PersonIcon fontSize="small" style={{ color: '#f59e0b' }} /> เป็นสิบเวรได้
            </label>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="label" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>หมายเลขคิว</span>
            </label>
            <input className="input" type="number" value={form.num} onChange={e => set('num', Number(e.target.value))} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button className="btn btn-ghost" onClick={onClose}>ยกเลิก</button>
          <button
            className="btn btn-primary"
            disabled={!form.firstName || !form.lastName}
            onClick={() => onSave(form)}
          >
            บันทึก
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== Main Personnel Page ====================
export default function PersonnelPage() {
  return <PersonnelPageInner />;
}

function PersonnelPageInner() {
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [editPerson, setEditPerson] = useState<Personnel | null | 'new'>(null);
  const [filterBatch, setFilterBatch] = useState<number | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterRankType, setFilterRankType] = useState<'all' | 'private' | 'nco'>('all');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [reorderMode, setReorderMode] = useState(false);
  const [reorderList, setReorderList] = useState<Personnel[]>([]);
  const [reorderBatch, setReorderBatch] = useState<number | 'all'>('all');

  useEffect(() => {
    setPage(1);
  }, [filterBatch, filterStatus, filterRankType, searchText, rowsPerPage]);
  const { showToast } = useToast();

  const loadPersonnel = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/personnel');
      const data = await res.json();
      setPersonnel(data.personnel || []);
    } catch {
      showToast('โหลดข้อมูลไม่ได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const savePersonnel = useCallback(async (list: Personnel[]) => {
    setSaving(true);
    try {
      await fetch('/api/personnel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personnel: list }),
      });
      showToast('บันทึกสำเร็จ');
    } catch {
      showToast('บันทึกไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  }, [showToast]);

  useEffect(() => { loadPersonnel(); }, [loadPersonnel]);

  // Batches available
  const batches = [...new Set(personnel.map(p => p.batch))].sort((a, b) => a - b);

  const filtered = personnel.filter(p => {
    if (filterRankType === 'private' && p.rank !== 'พลฯ') return false;
    if (filterRankType === 'nco' && p.rank === 'พลฯ') return false;
    if (filterBatch !== 'all' && p.batch !== filterBatch) return false;
    if (filterStatus !== 'all' && p.status !== filterStatus) return false;
    if (searchText) {
      const q = searchText.toLowerCase();
      return `${p.rank}${p.firstName}${p.lastName}`.toLowerCase().includes(q);
    }
    return true;
  }).sort((a, b) => {
    const batchA = a.batch || 0;
    const batchB = b.batch || 0;
    const yearA = batchA % 100;
    const termA = Math.floor(batchA / 100);
    const yearB = batchB % 100;
    const termB = Math.floor(batchB / 100);
    
    if (yearA !== yearB) return yearA - yearB;
    if (termA !== termB) return termA - termB;
    return (a.num || 0) - (b.num || 0);
  });

  const activeFiltersCount = (filterRankType !== 'all' ? 1 : 0) 
    + (filterBatch !== 'all' ? 1 : 0) 
    + (filterStatus !== 'all' ? 1 : 0);

  const totalPages = Math.ceil(filtered.length / rowsPerPage);
  const paginated = filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage);


  const handleAdd = async (form: Omit<Personnel, 'id'>) => {
    const newP: Personnel = { ...form, id: crypto.randomUUID() };
    const updated = [...personnel, newP];
    setPersonnel(updated);
    setEditPerson(null);
    await savePersonnel(updated);
  };

  const handleEdit = async (form: Omit<Personnel, 'id'>) => {
    if (!editPerson || editPerson === 'new') return;
    const updated = personnel.map(p =>
      p.id === editPerson.id ? { ...form, id: p.id } : p
    );
    setPersonnel(updated);
    setEditPerson(null);
    await savePersonnel(updated);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('ต้องการลบรายชื่อนี้?')) return;
    const updated = personnel.filter(p => p.id !== id);
    setPersonnel(updated);
    await savePersonnel(updated);
  };

  const handleImport = async (imported: Omit<Personnel, 'id' | 'status' | 'dutyCount'>[]) => {
    let currentMaxNum = Math.max(0, ...personnel.map(p => p.num || 0));
    const newList: Personnel[] = imported.map(p => {
      const isPrivate = p.rank === 'พลฯ';
      if (isPrivate) {
        currentMaxNum++;
      }
      return {
        ...p, id: crypto.randomUUID(), status: 'available', dutyCount: 0, num: isPrivate ? currentMaxNum : 0
      };
    });
    const updated = [...personnel, ...newList];
    setPersonnel(updated);
    setShowImport(false);
    await savePersonnel(updated);
    showToast(`เพิ่ม ${newList.length} รายชื่อสำเร็จ`);
  };

  // ==================== Reorder Handlers ====================
  const enterReorderMode = () => {
    const sorted = [...personnel].sort((a, b) => {
      const yearA = (a.batch || 0) % 100, yearB = (b.batch || 0) % 100;
      const termA = Math.floor((a.batch || 0) / 100), termB = Math.floor((b.batch || 0) / 100);
      if (yearA !== yearB) return yearA - yearB;
      if (termA !== termB) return termA - termB;
      return (a.num || 0) - (b.num || 0);
    });
    setReorderList(sorted);
    setReorderBatch('all');
    setReorderMode(true);
  };

  const reorderFiltered = reorderBatch === 'all'
    ? reorderList
    : reorderList.filter(p => p.batch === reorderBatch);

  const handleReorderMove = (id: string, direction: 'up' | 'down') => {
    setReorderList(prev => {
      const list = [...prev];
      const visibleIds = (reorderBatch === 'all' ? list : list.filter(p => p.batch === reorderBatch)).map(p => p.id);
      const visibleIdx = visibleIds.indexOf(id);
      if (visibleIdx < 0) return prev;
      const swapVisibleIdx = direction === 'up' ? visibleIdx - 1 : visibleIdx + 1;
      if (swapVisibleIdx < 0 || swapVisibleIdx >= visibleIds.length) return prev;
      const realIdxA = list.findIndex(p => p.id === visibleIds[visibleIdx]);
      const realIdxB = list.findIndex(p => p.id === visibleIds[swapVisibleIdx]);

      // Swap items AND their queue numbers (num) so duty order updates immediately
      const numA = list[realIdxA].num;
      const numB = list[realIdxB].num;
      const itemA = { ...list[realIdxA], num: numB };
      const itemB = { ...list[realIdxB], num: numA };

      list[realIdxA] = itemB;
      list[realIdxB] = itemA;
      return list;
    });
  };

  const handleAutoSort = (mode: string) => {
    setReorderList(prev => {
      const list = [...prev];
      list.sort((a, b) => {
        switch (mode) {
          case 'batch_name': {
            const yA = (a.batch || 0) % 100, yB = (b.batch || 0) % 100;
            if (yA !== yB) return yA - yB;
            return `${a.firstName}${a.lastName}`.localeCompare(`${b.firstName}${b.lastName}`, 'th');
          }
          case 'batch_num': {
            const yA = (a.batch || 0) % 100, yB = (b.batch || 0) % 100;
            const tA = Math.floor((a.batch || 0) / 100), tB = Math.floor((b.batch || 0) / 100);
            if (yA !== yB) return yA - yB;
            if (tA !== tB) return tA - tB;
            return (a.num || 0) - (b.num || 0);
          }
          case 'duty_count':
            return (a.dutyCount || 0) - (b.dutyCount || 0);
          case 'name':
            return `${a.firstName}${a.lastName}`.localeCompare(`${b.firstName}${b.lastName}`, 'th');
          default: return 0;
        }
      });
      // Re-assign sequential queue numbers matching the new auto-sort order
      return list.map((item, idx) => ({ ...item, num: idx + 1 }));
    });
    showToast('จัดเรียงและอัปเดตหมายเลขคิวใหม่แล้ว');
  };

  const handleRenumber = () => {
    setReorderList(prev => prev.map((p, idx) => ({ ...p, num: idx + 1 })));
    showToast('รีเซ็ตเลขคิวเรียงลำดับ 1 ถึง ' + reorderList.length + ' แล้ว');
  };

  const handleReorderSave = async () => {
    setPersonnel(reorderList);
    setReorderMode(false);
    await savePersonnel(reorderList);
  };

  const handleReorderCancel = () => {
    setReorderMode(false);
    setReorderList([]);
  };

  return (
    <>

      <PageHeader
        title="กำลังพล"
        description="จัดการรายชื่อและข้อมูลกำลังพลในหน่วย"
        action={
          <Button onClick={() => setShowImport(true)} variant="outlined" size="small" startIcon={<FileUploadIcon />}>
            นำเข้าบัญชี
          </Button>
        }
      />

      <Box sx={{ maxWidth: 1200, mx: 'auto', pb: 10 }}>
        <div className="content-area">
          {!reorderMode ? (
            <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <SearchIcon style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', fontSize: 20 }} />
                <input
                  className="input" placeholder="ค้นหาชื่อ..."
                  value={searchText} onChange={e => setSearchText(e.target.value)}
                  style={{ width: '100%', paddingLeft: 40 }}
                />
              </div>
              <button 
                className={`btn ${activeFiltersCount > 0 ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setShowFilterModal(true)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 16px', border: activeFiltersCount > 0 ? 'none' : '1px solid var(--color-border)' }}
              >
                <FilterListIcon fontSize="small" />
                <span style={{ display: 'inline-block' }}>ตัวกรอง</span>
                {activeFiltersCount > 0 && (
                  <span style={{ background: 'white', color: 'var(--color-primary)', borderRadius: '50%', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, marginLeft: 2 }}>
                    {activeFiltersCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={enterReorderMode}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0 16px',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text-secondary)',
                  fontWeight: 600
                }}
              >
                <SwapVertIcon fontSize="small" style={{ color: 'var(--color-primary)' }} />
                <span>จัดลำดับคิว</span>
              </button>
            </div>
          ) : null}

        {reorderMode ? (
          <div>
            {/* Top Control Panel */}
            <div className="card" style={{ padding: '14px 18px', marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <SwapVertIcon style={{ color: 'var(--color-primary)' }} />
                  <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-text-primary)' }}>จัดลำดับกำลังพล</span>
                  <span className="badge badge-gray" style={{ fontSize: 11 }}>
                    {reorderFiltered.length} นาย
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-ghost btn-sm" onClick={handleReorderCancel}>
                    ยกเลิก
                  </button>
                  <button className="btn btn-primary btn-sm" onClick={handleReorderSave} disabled={saving}>
                    {saving ? 'กำลังบันทึก...' : 'บันทึก'}
                  </button>
                </div>
              </div>

              {/* Action and Filter Toolbar */}
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid var(--color-border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>เรียง:</span>
                  <select
                    className="select"
                    style={{ fontSize: 13, padding: '4px 8px', height: 32 }}
                    onChange={e => { if (e.target.value) handleAutoSort(e.target.value); e.target.value = ''; }}
                    defaultValue=""
                  >
                    <option value="" disabled>เลือกวิธีเรียง...</option>
                    <option value="batch_name">ผลัด + ชื่อ (ก-ฮ)</option>
                    <option value="batch_num">ผลัด + เลขคิวเดิม</option>
                    <option value="duty_count">จำนวนเวร (น้อย→มาก)</option>
                    <option value="name">ชื่อ (ก-ฮ)</option>
                  </select>
                </div>

                <button
                  className="btn btn-ghost btn-sm"
                  onClick={handleRenumber}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, height: 32, fontSize: 12, border: '1px solid var(--color-border)' }}
                >
                  <FormatListNumberedIcon fontSize="small" style={{ color: 'var(--color-primary)' }} />
                  <span>รีเซ็ตเลขคิว</span>
                </button>

                {batches.length > 1 && (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginLeft: 'auto', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>ผลัด:</span>
                    <button
                      className={`btn btn-sm ${reorderBatch === 'all' ? 'btn-primary' : 'btn-ghost'}`}
                      onClick={() => setReorderBatch('all')}
                      style={{ height: 30, padding: '0 10px', fontSize: 12, border: reorderBatch === 'all' ? 'none' : '1px solid var(--color-border)' }}
                    >
                      ทั้งหมด ({reorderList.length})
                    </button>
                    {batches.map(b => (
                      <button
                        key={b}
                        className={`btn btn-sm ${reorderBatch === b ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setReorderBatch(b)}
                        style={{ height: 30, padding: '0 10px', fontSize: 12, border: reorderBatch === b ? 'none' : '1px solid var(--color-border)' }}
                      >
                        ผลัด {b} ({reorderList.filter(p => p.batch === b).length})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* List in EXACT same card format as normal view */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {reorderFiltered.map((p, i) => (
                <div
                  key={p.id}
                  className="card"
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}
                >
                  {/* Left: Sequence number and paired arrows */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', minWidth: 20, textAlign: 'center' }}>
                      {i + 1}
                    </span>
                    <div style={{ display: 'inline-flex', borderRadius: 6, border: '1px solid var(--color-border)', background: 'var(--color-surface-2)', overflow: 'hidden' }}>
                      <button
                        type="button"
                        onClick={() => handleReorderMove(p.id, 'up')}
                        disabled={i === 0}
                        title="เลื่อนขึ้น"
                        style={{
                          padding: '3px 5px',
                          border: 'none',
                          background: 'transparent',
                          cursor: i === 0 ? 'not-allowed' : 'pointer',
                          color: i === 0 ? 'var(--color-border-light)' : 'var(--color-text-secondary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <KeyboardArrowUpIcon style={{ fontSize: 18 }} />
                      </button>
                      <div style={{ width: 1, background: 'var(--color-border)' }} />
                      <button
                        type="button"
                        onClick={() => handleReorderMove(p.id, 'down')}
                        disabled={i === reorderFiltered.length - 1}
                        title="เลื่อนลง"
                        style={{
                          padding: '3px 5px',
                          border: 'none',
                          background: 'transparent',
                          cursor: i === reorderFiltered.length - 1 ? 'not-allowed' : 'pointer',
                          color: i === reorderFiltered.length - 1 ? 'var(--color-border-light)' : 'var(--color-text-secondary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <KeyboardArrowDownIcon style={{ fontSize: 18 }} />
                      </button>
                    </div>
                  </div>

                  {/* Center: EXACT same layout & badges as normal view */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ color: 'var(--color-primary-light)' }}>{p.rank}</span>
                      <span className="truncate">{p.firstName} {p.lastName}</span>
                      {p.isNCOEligible && <StarIcon titleAccess="สิบเวร" style={{ fontSize: 16, color: '#f59e0b' }} />}
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 3, flexWrap: 'wrap' }}>
                      {p.bedNumber && (
                        <span className="badge" style={{ fontSize: 10, background: 'var(--color-primary-light)', color: 'white' }}>
                          เตียง {p.bedNumber}
                        </span>
                      )}
                      <span className={`badge badge-${p.batch >= 691 ? 'junior' : 'senior'}`} style={{ fontSize: 10 }}>
                        ผลัด {p.batch}
                      </span>
                      <span className={`badge badge-${p.status}`} style={{ fontSize: 10 }}>
                        {STATUS_LABELS[p.status]}
                      </span>
                      <span className="badge badge-gray" style={{ fontSize: 10 }}>
                        เวร {p.dutyCount || 0}
                      </span>
                    </div>
                  </div>

                  {/* Right: Direct queue number input */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)' }}>
                      คิวที่
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={p.num || 0}
                      onChange={e => setReorderList(prev => prev.map(x => x.id === p.id ? { ...x, num: Number(e.target.value) || 0 } : x))}
                      style={{
                        width: 50,
                        height: 32,
                        textAlign: 'center',
                        fontSize: 13,
                        fontWeight: 700,
                        color: 'var(--color-text-primary)',
                        background: 'var(--color-surface-2)',
                        border: '1px solid var(--color-border)',
                        borderRadius: 6,
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Actions Bar */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button className="btn btn-ghost btn-sm" onClick={handleReorderCancel}>
                ยกเลิก
              </button>
              <button className="btn btn-primary btn-sm" onClick={handleReorderSave} disabled={saving}>
                {saving ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        ) : loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 64 }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-text-muted)' }}>
            {personnel.length === 0 ? 'ยังไม่มีรายชื่อ กด Import หรือ + เพิ่ม' : 'ไม่พบรายชื่อที่ค้นหา'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {paginated.map((p) => (
              <div key={p.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ color: 'var(--color-primary-light)' }}>{p.rank}</span>
                    <span className="truncate">{p.firstName} {p.lastName}</span>
                    {p.isNCOEligible && <StarIcon titleAccess="สิบเวร" style={{ fontSize: 16, color: '#f59e0b' }} />}
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 3 }}>
                    {p.bedNumber && (
                      <span className="badge" style={{ fontSize: 10, background: 'var(--color-primary-light)', color: 'white' }}>
                        เตียง {p.bedNumber}
                      </span>
                    )}
                    <span className="badge badge-gray" style={{ fontSize: 10 }}>คิวที่ {p.num || 0}</span>
                    <span className={`badge badge-${p.batch >= 691 ? 'junior' : 'senior'}`} style={{ fontSize: 10 }}>
                      ผลัด {p.batch}
                    </span>
                    <span className={`badge badge-${p.status}`} style={{ fontSize: 10 }}>
                      {STATUS_LABELS[p.status]}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setEditPerson(p)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px 8px' }}
                ><EditIcon fontSize="small" /></button>
                <button
                  onClick={() => handleDelete(p.id)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: 'var(--color-danger-light)', cursor: 'pointer', padding: '4px 8px' }}
                ><DeleteIcon fontSize="small" /></button>
              </div>
            ))}

            {totalPages > 1 && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 3, pb: 2, flexWrap: 'wrap', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>แสดงหน้าละ:</span>
                  <Select
                    value={rowsPerPage.toString()}
                    onChange={(e: SelectChangeEvent) => setRowsPerPage(Number(e.target.value))}
                    size="small"
                    sx={{ height: 32, fontSize: 13, '.MuiSelect-select': { py: 0.5 } }}
                  >
                    <MenuItem value={10}>10</MenuItem>
                    <MenuItem value={20}>20</MenuItem>
                    <MenuItem value={50}>50</MenuItem>
                  </Select>
                </Box>
                <Pagination 
                  count={totalPages} 
                  page={page} 
                  onChange={(_, value) => setPage(value)} 
                  color="primary" 
                  shape="rounded"
                />
              </Box>
            )}
          </div>
        )}
      </div>

      {!reorderMode && (
        <button className="fab" onClick={() => setEditPerson('new')} aria-label="เพิ่มกำลังพล">
          <AddIcon />
        </button>
      )}

      {showImport && (
        <ExcelImportModal onClose={() => setShowImport(false)} onImport={handleImport} />
      )}
      {editPerson && (
        <PersonnelModal
          person={editPerson === 'new' ? null : editPerson}
          nextNum={Math.max(0, ...personnel.map(p => p.num || 0)) + 1}
          onClose={() => setEditPerson(null)}
          onSave={editPerson === 'new' ? handleAdd : handleEdit}
        />
      )}

      {showFilterModal && (
        <div className="modal-overlay" onClick={() => setShowFilterModal(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()} style={{ maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-handle" />
            <div className="flex-between mb-4">
              <h2 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 4 }}>
                <FilterListIcon fontSize="small" /> ตัวกรองกำลังพล
              </h2>
              <button className="btn-icon btn-sm" onClick={() => setShowFilterModal(false)}><CloseIcon fontSize="small" /></button>
            </div>
            
            <div style={{ overflowY: 'auto', paddingRight: 4, flex: 1, paddingBottom: 20 }}>
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 10 }}>ประเภทกำลังพล</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className={`btn btn-sm ${filterRankType === 'all' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilterRankType('all')} style={{ flex: 1 }}>ทั้งหมด</button>
                  <button className={`btn btn-sm ${filterRankType === 'private' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilterRankType('private')} style={{ flex: 1 }}>พลทหาร</button>
                  <button className={`btn btn-sm ${filterRankType === 'nco' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilterRankType('nco')} style={{ flex: 1 }}>นายสิบ/พล.อส.</button>
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 10 }}>ผลัด (พลทหาร)</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className={`btn btn-sm ${filterBatch === 'all' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilterBatch('all')}>ทั้งหมด ({personnel.length})</button>
                  {batches.map(b => (
                    <button key={b} className={`btn btn-sm ${filterBatch === b ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilterBatch(b)}>
                      ผลัด {b} ({personnel.filter(p => p.batch === b).length})
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 10 }}>สถานะปัจจุบัน</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {['all', 'available', 'on_duty', 'leave', 'sick'].map(s => (
                    <button key={s} className={`btn btn-sm ${filterStatus === s ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilterStatus(s)}>
                      {s === 'all' ? 'สถานะทั้งหมด' : STATUS_LABELS[s as Personnel['status']]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, paddingTop: 16, borderTop: '1px solid var(--color-border)', marginTop: 'auto' }}>
              <button className="btn btn-ghost w-full" onClick={() => { setFilterRankType('all'); setFilterBatch('all'); setFilterStatus('all'); }}>ล้างตัวกรอง</button>
              <button className="btn btn-primary w-full" onClick={() => setShowFilterModal(false)}>ดูผลลัพธ์ ({filtered.length})</button>
            </div>
          </div>
        </div>
      )}
      </Box>
    </>
  );
}
