# 백화 영농일지

1~5동의 일일 작업, 수확, 출고 및 판매 기록을 Google Sheets에 저장하는 웹앱입니다. 2025년 1월 Excel 기록을 옮긴 파일과 2025~2026년 월별 양식은 `google_sheets_import/`에 있습니다. 2025년 1월의 6~8동 기록은 별도 보관 탭에 남기며 1~5동 집계에는 포함하지 않습니다.

웹 화면 왼쪽에서 연도·월과 날짜를 선택하면 해당 일지의 최신 값을 조회합니다. `수정`을 누르면 입력 칸이 열리고, 저장하면 해당 월 Google Sheets 파일에 반영됩니다. 작성 전 날짜를 선택하면 `YYYY-MM-DD` 탭과 집계 행이 자동 생성됩니다. 배포된 Worker는 매일 한국시간 00:05에도 당일 탭을 만듭니다. 시트에서 직접 수정한 내용은 웹에서 날짜를 다시 열거나 `새로고침`을 누르면 반영됩니다.

## 파일과 탭

- Google Drive 폴더 `백화_영농일지` 아래에 `영농일지_YYYY-MM` 이름의 Google Sheets 파일을 둡니다.
- 각 월 파일에는 `_TEMPLATE`와 `_INDEX`가 있습니다.
- 2025년 1월에는 이관한 날짜별 탭 31개와 `과거원본_6-8동`이 있습니다.
- 그 밖의 달은 웹에서 날짜를 선택하거나 매일 00:05 예약 실행 시 날짜별 `YYYY-MM-DD` 탭이 생깁니다. 해당 날짜의 `_INDEX` 5개 행도 생성됩니다.
- 날짜별 시트의 노란 입력 칸은 Google Sheets에서 직접 수정할 수 있습니다. 웹 집계는 `_INDEX`의 최신 계산값을 조회합니다.

## Google 계정 준비

1. `baeckhwago@gmail.com` 계정의 [Google Drive `백화_영농일지` 폴더](https://drive.google.com/drive/u/0/folders/1eXtZ7Btz3JiNfSGjk5SPyCZw5kjTjv0V?hl=ko)를 사용합니다.
2. `영농일지_2025-01`부터 `영농일지_2026-12`까지 24개를 **Google Sheets 형식**으로 등록했습니다. 같은 폴더의 원본 Excel 파일은 백업입니다.
3. Google Cloud 프로젝트에서 Sheets API와 Drive API를 활성화하고 서비스 계정을 만듭니다.
4. 월별 파일이 들어 있는 폴더를 서비스 계정 이메일에 편집자로 공유합니다. 서비스 계정은 파일을 소유하지 않습니다.
5. [2025년 1월 Google Sheets](https://docs.google.com/spreadsheets/d/14gyyO09NSNuylYrCVu0MildtsI6QldRmfSzYtaaSKgw/edit)에서 `_INDEX`의 1~5동 수확량 합계 **1,681 kg**을 확인했습니다. 6동의 **461 kg**은 보관 탭에만 있습니다.

## Cloudflare 준비

1. GitHub 비공개 저장소에 이 프로젝트 코드를 올립니다. `google_sheets_import/`와 서비스 계정 키는 Git에 포함하지 않습니다.
2. Cloudflare Workers Builds에서 저장소를 연결합니다. Worker 이름은 `baekhwago-log`입니다.
3. `wrangler.jsonc`에 운영자 이메일을 설정했습니다. Drive 폴더 ID는 공개 저장소에 올리지 않습니다.
4. Cloudflare Secrets에 `GOOGLE_FOLDER_ID`, `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `KMA_SERVICE_KEY`를 등록합니다. 개인키와 기상청 키는 브라우저 코드나 GitHub에 넣지 않습니다. 기상청 키는 [공공데이터포털 단기예보 조회서비스](https://www.data.go.kr/data/15084084/openapi.do) 활용신청 후 발급받습니다.
5. Cloudflare Access에서 운영자 이메일만 허용하고 **운영 도메인과 `workers.dev` 주소 모두** 보호합니다. `ACCESS_TEAM_DOMAIN`(예: `https://example.cloudflareaccess.com`)과 `ACCESS_AUD`(Access 애플리케이션 AUD 태그)를 Worker 환경변수에 등록합니다. API는 Access JWT 서명과 운영자 이메일을 확인합니다.
6. 도메인 연결 후 휴대폰과 PC에서 날짜 첫 저장, 동일 날짜 재저장, 시트 직접 수정 후 웹 재조회, 무권한 접근을 확인합니다.

## 개발 중 실행

`npm install` 후 `npm run dev`를 사용합니다. 로컬에서 API 인증을 우회해야 할 때만 `.dev.vars`에 `DEV_BYPASS_ACCESS=true`를 설정합니다. 이 파일은 Git에 포함되지 않습니다. 테스트는 `npm test`입니다.

## 아직 필요한 설정

- 농장 주소(경기도 광주시 퇴촌면 산수로 1210)를 기상청 예보 격자 `65,125`로 설정했습니다. 오늘의 새 기록을 열면 단기예보의 날씨·기온·습도를 제안하며, 조회 오류 또는 과거 날짜에는 직접 입력할 수 있습니다. 기상청 키 등록 후 실제 응답을 검증해야 합니다. 예보값은 농장 현장 관측값과 다를 수 있습니다.
- Google Cloud 서비스 계정, Cloudflare 계정과 GitHub 저장소 연결이 필요합니다.
- 실제 Google Sheets의 2025년 1월 집계 수식은 확인했습니다. 인쇄 모양은 아직 확인해야 합니다.

## 데이터 입력 규칙

- 수확량과 출고량은 kg, 판매금액은 원입니다.
- 원본 Excel의 출고 메모는 수량과 거래처가 한 셀에 섞여 있어 `품목/원문`에 보관했습니다. 구조화된 수량·단위·동·금액은 확인 후 입력합니다. 확인되지 않은 출고 수량을 자동 집계하지 않습니다.
- `판매`로 구분된 행의 금액만 판매금액 집계에 포함됩니다. `일반출고`와 `인증출고`의 kg 수량은 출고량에 포함됩니다.
