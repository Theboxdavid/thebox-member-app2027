export type CourseType = 'academy' | 'study' | 'unknown';

export function courseType(value: string | null | undefined): CourseType {
  if (value?.includes('스터디')) return 'study';
  if (value?.includes('아카데미')) return 'academy';
  return 'unknown';
}
