// Holding allowance belongs to a purchased pass, not the current calendar month.
export function holdLimit(student) {
  if (!Number.isInteger(student.purchaseMonths) || student.purchaseMonths < 1) return null;
  const rate = student.course?.includes('스터디') ? 2 : student.course?.includes('아카데미') ? 1 : null;
  return rate === null ? null : student.purchaseMonths * rate;
}
export function seoulDate(now = new Date()) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0,10);
}
export function validFutureDate(date, now = new Date()) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + 'T00:00:00.000Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0,10) === date && date > seoulDate(now);
}
export async function holdSummary(DB, student) {
  const result = await DB.prepare('SELECT id, pass_id AS passId, class_date AS classDate, requested_at AS requestedAt, reason, cancelled_at AS cancelledAt FROM member_holds WHERE member_id = ? ORDER BY class_date DESC').bind(student.id).all();
  const holds = result.results || [];
  const allowance = holdLimit(student);
  const used = holds.filter(h=>h.passId===student.passId&&!h.cancelledAt).length;
  return { allowance, used, remaining: allowance === null ? null : Math.max(0, allowance - used), holds, today: seoulDate() };
}
export async function registerHold(DB, student, input, now = new Date()) {
  if (!validFutureDate(input?.classDate, now)) return {status:400,error:'홀딩은 수업일 전날까지 신청할 수 있습니다. 오늘 이후 날짜를 선택해주세요.'};
  if (typeof input?.reason !== 'undefined' && (typeof input.reason !== 'string' || input.reason.length > 300)) return {status:400,error:'사유는 300자 이내로 입력해주세요.'};
  const allowance = holdLimit(student);
  if (allowance === null) return {status:409,error:'결제 개월수 또는 수강반 확인이 필요합니다. 학원에 문의해주세요.'};
  // A single conditional write makes quota checks atomic, including concurrent requests.
  const result = await DB.prepare(`INSERT INTO member_holds (id, member_id, pass_id, class_date, requested_at, reason)
    SELECT ?, ?, ?, ?, ?, ?
    WHERE (SELECT COUNT(*) FROM member_holds WHERE member_id = ? AND pass_id = ? AND cancelled_at IS NULL) < ?
    AND NOT EXISTS (SELECT 1 FROM member_holds WHERE member_id = ? AND class_date = ? AND cancelled_at IS NULL)
    ON CONFLICT(member_id,pass_id,class_date) DO UPDATE SET cancelled_at=NULL,requested_at=excluded.requested_at,reason=excluded.reason WHERE member_holds.cancelled_at IS NOT NULL`)
    .bind(crypto.randomUUID(), student.id, student.passId, input.classDate, now.toISOString(), (input.reason || '').trim(), student.id, student.passId, allowance, student.id, input.classDate).run();
  if (!result.meta?.changes) {
    const duplicate = await DB.prepare('SELECT id FROM member_holds WHERE member_id = ? AND class_date = ? AND cancelled_at IS NULL').bind(student.id, input.classDate).first();
    return duplicate ? {status:409,error:'이미 홀딩을 신청한 날짜입니다.'} : {status:409,error:'이 수강권의 홀딩 가능 횟수를 모두 사용했습니다.'};
  }
  return {status:201};
}

export async function cancelHold(DB, student, id, now = new Date()) {
  const result=await DB.prepare('UPDATE member_holds SET cancelled_at=? WHERE id=? AND member_id=? AND class_date>? AND cancelled_at IS NULL').bind(now.toISOString(),id,student.id,seoulDate(now)).run();
  if(result.meta.changes)return {status:200};
  const hold=await DB.prepare('SELECT class_date,cancelled_at FROM member_holds WHERE id=? AND member_id=?').bind(id,student.id).first();
  if(!hold)return {status:404,error:'홀딩 신청을 찾을 수 없습니다.'};
  if(hold.cancelled_at)return {status:200};
  return {status:400,error:'홀딩 취소는 수업일 전날까지 가능합니다. 당일·지난 날짜는 취소할 수 없습니다.'};
}
