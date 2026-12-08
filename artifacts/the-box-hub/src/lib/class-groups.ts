interface ClassMember {
  course: string | null;
  className: string | null;
  classDays: string | null;
  classTime: string | null;
}
export interface ClassGroup<T> {
  key: string;
  title: string;
  course: string;
  days: string;
  time: string;
  students: T[];
}
const text = (value: string | null) => (value || '').normalize('NFC').trim().replace(/\s+/g, ' ');
const weekdays = ['월', '화', '수', '목', '금', '토', '일'];
export function formatClassDays(value: string | null): string {
  const parts = [...new Set(text(value).replace(/요일/g, '').split(/[,/·\s]+/).filter(Boolean))];
  parts.sort((a, b) => {
    const ai = weekdays.indexOf(a), bi = weekdays.indexOf(b);
    return (ai < 0 ? 7 : ai) - (bi < 0 ? 7 : bi) || a.localeCompare(b, 'ko');
  });
  return parts.join(',') || '요일 확인 필요';
}
export function formatClassTime(value: string | null): string {
  const raw = text(value), match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : raw || '시간 확인 필요';
}
export function groupByClass<T extends ClassMember>(members: readonly T[]): ClassGroup<T>[] {
  const groups = new Map<string, ClassGroup<T>>();
  for (const member of members) {
    const title = text(member.className), course = text(member.course);
    // Individual attendance schedules do not define a separately named class.
    // Missing class names retain the schedule fallback; never infer a named class.
    // The sheet reuses teacher/level names for distinct time slots (e.g. 11:00
    // weekends and 20:00 weekdays). Keep individual day variants together.
    const genericLevel = /^(서영|지연)(?:\s*쌤|\s*선생님)?\s*(기초|초급|중급|고급)반$/.test(title);
    const key = JSON.stringify(title ? ['class', course, title, ...(genericLevel ? [formatClassTime(member.classTime)] : [])] : ['unassigned', course, formatClassDays(member.classDays), formatClassTime(member.classTime)]);
    if (!groups.has(key)) groups.set(key, {key, title: title || '반 미지정', course, days: '', time: '', students: []});
    groups.get(key)!.students.push(member);
  }
  for (const group of groups.values()) {
    const days = [...new Set(group.students.map(member => formatClassDays(member.classDays)))];
    const times = [...new Set(group.students.map(member => formatClassTime(member.classTime)))];
    group.days = days.length === 1 ? days[0] : '학생별 요일';
    group.time = times.length === 1 ? times[0] : '학생별 시간';
  }
  return [...groups.values()].sort((a, b) => `${a.title} ${a.course} ${a.days} ${a.time}`.localeCompare(`${b.title} ${b.course} ${b.days} ${b.time}`, 'ko'));
}
