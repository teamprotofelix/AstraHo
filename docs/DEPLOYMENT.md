# 배포

운영 환경은 `AstraHo`의 `main` 및 루트 디렉터리에서 제공한다. `npm ci`, `npm run build`, `npm run verify` 순서로 실행하고 생성된 파일을 소스와 함께 커밋한다. 운영 CNAME은 `astra.moip.ai.kr`이다. 승인 및 필수 CI가 통과한 PR을 병합한다.

검토 환경은 `AstraHo_PR`의 `main` 및 루트 디렉터리에서 제공한다. 기존 배포의 `preview-version.json`과 브랜치 커밋을 확인하고, PR의 검증 대상 커밋에서 런타임 파일을 가져온다. `CNAME`은 `astra-pr.moip.ai.kr`로 유지하고, 세 언어 페이지의 canonical, hreflang, Open Graph URL을 검토 도메인으로 지정한다. 각 페이지에 `noindex, nofollow`를 넣고 크롤러가 해당 지시를 읽을 수 있도록 `robots.txt`는 접근을 허용한다. 검토 sitemap은 빈 목록으로 유지한다.

`site.webmanifest`의 앱 이름으로 검토 설치를 구별한다. 환경별 HTML과 매니페스트를 준비한 뒤 검토본 `precache.js`에 실제 배포 파일의 Git blob SHA-1을 기록한다. 파일 경로, 서비스 워커 및 버전은 소스 빌드와 일치해야 한다. SHA-256 저장소에서도 precache 검증은 Git 저장소 객체 형식과 관계없이 SHA-1을 사용한다. `preview-version.json`에는 소스 저장소, PR 번호, 소스 커밋, 버전과 환경을 기록한다.

검토 커밋을 게시한 후 공개 HTTPS에서 `preview-version.json`, 세 언어 페이지, 서비스 워커, 매니페스트의 상태와 실제 파일 내용을 검증한다. 운영 롤백은 병합 커밋을 되돌리는 PR로 진행하며 동일한 CI를 실행한다.

## PWA 이전 버전으로 롤백

v2.3.0에서 서비스 워커가 없던 v2.2.0으로 되돌릴 때는 롤백 PR에 교체용 `sw.js`를 함께 넣는다. 기존 브라우저는 등록 주소에서 HTTP 404를 받으면 이미 설치된 워커와 v2.3.0 캐시를 계속 사용한다.

1. 롤백 브랜치에서 v2.2.0 파일을 복원한 뒤, Companion 배포에 사용한 커밋에서 교체용 워커를 가져온다. `COMPANION_COMMIT`에 롤백 직전 운영 배포 커밋 SHA를 지정한다.

   ```sh
   git show "${COMPANION_COMMIT}:tools/rollback-sw.js" > sw.js
   node --check sw.js
   git add sw.js
   ```

2. 교체용 워커와 v2.2.0 사이트를 같은 롤백 PR에서 배포한다. 공개 HTTPS의 기존 등록 주소 `/sw.js`가 교체용 JavaScript를 HTTP 200으로 제공하는지 확인한다. v2.2.0을 제공하는 동안 해당 주소에 교체용 파일을 유지한다. 장기간 접속하지 않은 브라우저도 돌아왔을 때 업데이트를 받아야 한다.
3. 롤백 전부터 사용하던 브라우저에서 업데이트를 확인하고, 열린 ASTRA 탭과 설치형 앱 창을 모두 닫은 뒤 다시 연다. 브라우저가 v2.2.0을 표시하고 Companion Cache Storage 항목이 제거됐는지 확인한다. 기존 등록을 승계한 교체용 워커는 브라우저의 HTTP 캐시를 우회해 같은 출처의 파일을 다시 받는다. 신규 방문은 v2.2.0의 기본 동작을 따르며 서비스 워커를 등록하지 않는다. 로컬 즐겨찾기와 최근 항해는 Companion 재배포 시 다시 이용할 수 있다.

Companion 브랜치에서는 `python3 tests/e2e/test_pre_pwa_rollback.py`로 실제 v2.2.0을 대상으로 이 절차를 재현한다. 이 테스트는 Git 이력에 v2.2.0 커밋이 있는 작업 사본에서 실행한다.
