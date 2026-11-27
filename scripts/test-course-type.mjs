import assert from 'node:assert/strict';
import { courseType } from '../artifacts/the-box-hub/src/lib/course-type.ts';

const members = [
  { course: '더박스 아카데미' },
  { course: '더박스 원어민 스터디' },
  { course: null },
  {},
  { course: '' },
];
assert.equal(courseType(null), 'unknown');
assert.equal(courseType(undefined), 'unknown');
assert.equal(courseType(''), 'unknown');
assert.equal(courseType('확인 중'), 'unknown');
assert.equal(courseType('더박스 아카데미'), 'academy');
assert.equal(courseType('더박스 원어민 스터디'), 'study');
assert.equal(members.filter(m => courseType(m.course) === 'academy').length, 1);
assert.equal(members.filter(m => courseType(m.course) === 'study').length, 1);
assert.equal(members.filter(m => courseType(m.course) === 'unknown').length, 3);
console.log('Passed: empty course values remain visible as unknown and are excluded from academy/study totals.');
