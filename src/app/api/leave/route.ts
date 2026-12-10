import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { google } from 'googleapis';
import type { LeaveRequest, LeaveStatus } from '@/types';
import { requirePermission, getUserInfo } from '@/lib/auth-guard';
import { LeavePolicy } from '@/lib/services/leave';

function getSheetAuth() {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const sheetId = process.env.GOOGLE_SHEET_ID;
  if (!clientEmail || !privateKey || !sheetId) throw new Error('Missing Google credentials');

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return { auth, sheetId };
}

async function updatePersonnelStatus(
  sheets: ReturnType<typeof google.sheets>,
  sheetId: string,
  personnelId: string,
  newStatus: string
) {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: 'Personnel!A:A',
  });
  const rows = res.data.values || [];
  const rowIndex = rows.findIndex(r => r[0] === personnelId);
  if (rowIndex !== -1) {
    const rowNum = rowIndex + 1;
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: `Personnel!G${rowNum}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [[newStatus]] },
    });
    // @ts-expect-error: Next.js types incorrectly expect 2 arguments
    revalidateTag('personnel');
  }
}

function safeCalculateDays(startDate: string, endDate: string): number {
  try {
    return LeavePolicy.calculateDays(startDate, endDate);
  } catch {
    return 1;
  }
}

// GET: ดึงข้อมูลการลา (activeLeaves + historyLeaves)
export async function GET(request: NextRequest) {
  try {
    const user = getUserInfo(request);
    if (!user.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { auth, sheetId } = getSheetAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    const batchRes = await sheets.spreadsheets.values.batchGet({
      spreadsheetId: sheetId,
      ranges: ['Leave!A2:L', 'Personnel!A2:K'],
    });

    const leaveRows = batchRes.data.valueRanges?.[0].values || [];
    const personnelRows = batchRes.data.valueRanges?.[1].values || [];

    const personnelMap = new Map<string, LeaveRequest['personnel']>();
    for (const row of personnelRows) {
      if (!row[0]) continue;
      personnelMap.set(row[0], {
        id: row[0],
        rank: row[1] || '',
        firstName: row[2] || '',
        lastName: row[3] || '',
        batch: Number(row[4]) || 0,
        status: row[6] || 'available',
      });
    }

    const requests: LeaveRequest[] = leaveRows
      .filter(row => row[0])
      .map(row => {
        const startDate = row[3] || '';
        const endDate = row[4] || '';
        const storedDays = Number(row[10]);
        return {
          id: row[0],
          personnelId: row[1] || '',
          type: row[2] || undefined,
          startDate,
          endDate,
          days: storedDays > 0 ? storedDays : safeCalculateDays(startDate, endDate),
          reason: row[5] || '',
          status: (row[6] as LeaveStatus) || 'active',
          approvedBy: row[7] || undefined,
          approvedAt: row[8] || undefined,
          createdAt: row[9] || '',
          returnedAt: row[11] || undefined,
          personnel: personnelMap.get(row[1] || ''),
        };
      });

    const activeLeaves = requests.filter(r => r.status === 'active' || r.status === 'approved');
    const historyLeaves = requests.filter(r => r.status === 'returned' || r.status === 'rejected' || r.status === 'cancelled');
    const myRequests = requests.filter(r => r.personnelId === user.id);

    return NextResponse.json({
      activeLeaves,
      historyLeaves,
      allRequests: requests,
      myRequests,
      userRole: user.role,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Error';
    console.error('GET Leave Error:', msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// POST: Admin บันทึกการลาใหม่
export async function POST(request: NextRequest) {
  try {
    const { user, error: roleError } = await requirePermission(request, 'Leave.approve');
    if (roleError) return roleError;

    const body = await request.json();
    const { personnelId, startDate, days, reason } = body;

    if (!personnelId || !startDate) {
      return NextResponse.json(
        { error: 'Missing required fields: personnelId, startDate' },
        { status: 400 }
      );
    }

    const numDays = days ? Number(days) : 0;
    let endDate = '';
    if (numDays > 0) {
      try {
        endDate = LeavePolicy.calculateEndDate(startDate, numDays);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Invalid date or days';
        return NextResponse.json({ error: msg }, { status: 400 });
      }
    }

    const { auth, sheetId } = getSheetAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    const now = new Date().toISOString();
    const newLeave: LeaveRequest = {
      id: crypto.randomUUID(),
      personnelId,
      startDate,
      endDate,
      days: numDays,
      reason: reason || '',
      status: 'active',
      approvedBy: user.id,
      approvedAt: now,
      createdAt: now,
    };

    const rowData = [
      newLeave.id,
      newLeave.personnelId,
      '', // type (optional / not required)
      newLeave.startDate,
      newLeave.endDate,
      newLeave.reason,
      newLeave.status,
      newLeave.approvedBy,
      newLeave.approvedAt,
      newLeave.createdAt,
      String(numDays),
      '', // returnedAt
    ];

    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: 'Leave!A:L',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [rowData] },
    });

    await updatePersonnelStatus(sheets, sheetId, personnelId, 'ลา');

    return NextResponse.json({ success: true, leave: newLeave, request: newLeave });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Error';
    console.error('POST Leave Error:', msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// PATCH: แก้ไข/ขยายวันลา หรือ แจ้งกลับเข้าเวร (return to duty)
export async function PATCH(request: NextRequest) {
  try {
    const { error: roleError } = await requirePermission(request, 'Leave.approve');
    if (roleError) return roleError;

    const body = await request.json();
    const { id, action, status, startDate, days, reason } = body;

    if (!id) {
      return NextResponse.json({ error: 'Missing leave id' }, { status: 400 });
    }

    const { auth, sheetId } = getSheetAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    const leaveRes = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: 'Leave!A:L',
    });

    const leaveRows = leaveRes.data.values || [];
    const rowIndex = leaveRows.findIndex(row => row[0] === id);

    if (rowIndex === -1) {
      return NextResponse.json({ error: 'Leave record not found' }, { status: 404 });
    }

    const existingRow = leaveRows[rowIndex];
    const rowNum = rowIndex + 1;
    const personnelId = existingRow[1];

    // Case 1: Return to duty
    if (action === 'return' || status === 'returned') {
      const returnedAt = new Date().toISOString();
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId: sheetId,
        requestBody: {
          valueInputOption: 'USER_ENTERED',
          data: [
            { range: `Leave!G${rowNum}`, values: [['returned']] },
            { range: `Leave!L${rowNum}`, values: [[returnedAt]] },
          ],
        },
      });

      await updatePersonnelStatus(sheets, sheetId, personnelId, 'ว่าง');

      return NextResponse.json({
        success: true,
        id,
        status: 'returned',
        returnedAt,
      });
    }

    // Case 2: Extend / Edit leave
    const newStartDate = startDate ?? existingRow[3];
    const existingDays = Number(existingRow[10]) || safeCalculateDays(existingRow[3], existingRow[4]);
    const newDays = days !== undefined ? Number(days) : existingDays;
    const newReason = reason !== undefined ? reason : (existingRow[5] || '');

    let newEndDate = '';
    if (newDays > 0) {
      try {
        newEndDate = LeavePolicy.calculateEndDate(newStartDate, newDays);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Invalid date or days';
        return NextResponse.json({ error: msg }, { status: 400 });
      }
    }

    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: sheetId,
      requestBody: {
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `Leave!D${rowNum}:F${rowNum}`, values: [[newStartDate, newEndDate, newReason]] },
          { range: `Leave!K${rowNum}`, values: [[String(newDays)]] },
        ],
      },
    });

    return NextResponse.json({
      success: true,
      id,
      startDate: newStartDate,
      endDate: newEndDate,
      days: newDays,
      reason: newReason,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Error';
    console.error('PATCH Leave Error:', msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Missing leave id' }, { status: 400 });
    }

    const { auth, sheetId } = getSheetAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: 'Leave!A:K',
    });
    const rows = res.data.values || [];
    const rowIndex = rows.findIndex((r, idx) => idx > 0 && r[0] === id);

    if (rowIndex === -1) {
      return NextResponse.json({ error: 'Leave request not found' }, { status: 404 });
    }

    const rowNum = rowIndex + 1;
    const existingRow = rows[rowIndex];
    const personnelId = existingRow[1];
    const status = existingRow[6];

    await sheets.spreadsheets.values.clear({
      spreadsheetId: sheetId,
      range: `Leave!A${rowNum}:K${rowNum}`,
    });

    if (status === 'active' && personnelId) {
      await updatePersonnelStatus(sheets, sheetId, personnelId, 'ว่าง');
    }

    return NextResponse.json({ success: true, id });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Error';
    console.error('DELETE Leave Error:', msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
