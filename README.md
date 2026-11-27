# 더박스 멤버 앱

2026-11-27 기준 최신 소스 코드입니다. 새로운 학생 로그인·수강권 UI, 공통 로그인, 학생 홀딩 신청, 선생님 반별 출석부, 운영자 회원 관리 UI가 포함돼 있습니다.

## 이 저장소의 범위

이 공개 저장소는 코드 백업용입니다. 실제 학생 명단·전화번호·결제/출석 데이터, 운영 중인 계정의 로그인 설정, 원본 사진과 스크린샷, 데이터가 포함된 빌드 산출물 및 과거 비공개 커밋 이력은 포함하지 않습니다. 현재 운영 앱과 데이터베이스는 별도로 유지됩니다.

새로 설치하면 학생 목록과 선생님 계정은 비어 있습니다. 학생 정보를 가져오는 코드는 포함돼 있지만, 실제 데이터는 별도로 연결해야 합니다.

## Windows에서 실행

Node.js 24 이상과 pnpm을 설치한 후 저장소 폴더의 PowerShell에서 실행하세요.

```powershell
pnpm install --frozen-lockfile
pnpm run setup:member
$env:ADMIN_LOGIN_ID = "본인이 정한 숫자 4자리"
$env:ADMIN_PASSWORD = "본인이 정한 숫자 4자리"
pnpm run build:member
pnpm run preview:member
```

브라우저에서 `http://localhost:3000`을 엽니다. 위 환경 변수 값은 예시 문구를 실제 숫자 4자리로 바꿔 사용하세요. 로컬 미리보기만 운영자 인증을 모의 처리합니다. 이 서버를 인터넷에 공개하지 마세요.

## 데이터와 배포 설정

- `worker/*.example.json`: 빈 초기 데이터 템플릿. `setup:member`는 로컬 파일이 없을 때만 복사하므로 기존 데이터를 덮어쓰지 않습니다.
- `worker/seed-members.json`, `teacher-accounts.json`, `teacher-seed.json`, `test-member.json`: 로컬에서 별도로 관리하는 파일이며 Git에서 제외됩니다. 실제 학생 데이터는 이 공개 저장소에 추가하지 마세요.
- 운영자 로그인은 서버 환경 변수 `ADMIN_LOGIN_ID`, `ADMIN_PASSWORD`로 설정합니다.
- `.openai/hosting.json`에는 기존 운영 앱 ID가 포함되지 않습니다. 다른 앱으로 배포할 때 대상 프로젝트 ID와 D1 데이터베이스를 별도로 연결하세요.
- 기존 앱의 D1 데이터베이스, 사용자 연결, 동기화 키는 이 저장소 복제만으로 이전되지 않습니다.
- 구글 시트 연동: [설치 안내](integration/README.md).

## 구성

- `artifacts/the-box-hub/src`: React 화면과 최신 회원 관리·출석부 UI
- `worker`: 인증·수강권·홀딩·출석·시트 동기화 API
- `drizzle`: 데이터베이스 마이그레이션
- `scripts/build-member.mjs`: 프런트엔드 검사·빌드 및 Worker 패키징

공개 사본은 비공개 운영 소스 커밋 `04f6e97ef7c8c93f1c47344705b2b0c1318065d3`에서 코드와 설정을 분리해 생성했습니다.

반 분류는 수강 유형·반명을 기준으로 합니다. 같은 반은 한 표에 표시하며, 학생별 수업 요일·시간을 별도 열에서 확인할 수 있습니다.

## 학습 도구 바로가기

홈, 학생 수강권 화면, 보카·영상학습 메뉴에서 더박스 보카와 유튜브 영상 단어 검색을 새 탭으로 열 수 있습니다. 주소 설정은 `artifacts/the-box-hub/src/lib/learning-tools.ts`에서 관리합니다.
