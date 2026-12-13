# 배포

운영 환경은 `AstraHo`의 `main` 및 루트 디렉터리에서 제공한다. `npm ci`, `npm run build`, `npm run verify` 순서로 실행하고 생성된 파일을 소스와 함께 커밋한다. 운영 CNAME은 `astra.moip.ai.kr`이다. 승인 및 필수 CI가 통과한 PR을 병합한다.

검토 환경은 `AstraHo_PR`의 `main` 및 루트 디렉터리에서 제공한다. 기존 배포의 `preview-version.json`과 브랜치 커밋을 확인하고, PR의 검증 대상 커밋에서 런타임 파일을 가져온다. `CNAME`은 `astra-pr.moip.ai.kr`로 유지하고, 세 언어 페이지의 canonical, hreflang, Open Graph URL을 검토 도메인으로 지정한다. 각 페이지에 `noindex, nofollow`를 넣고 크롤러가 해당 지시를 읽을 수 있도록 `robots.txt`는 접근을 허용한다. 검토 sitemap은 빈 목록으로 유지한다.

`site.webmanifest`의 앱 이름으로 검토 설치를 구별한다. 환경별 HTML과 매니페스트를 준비한 뒤 검토본 `precache.js`에 실제 배포 파일의 Git blob SHA-1을 기록한다. 파일 경로, 서비스 워커 및 버전은 소스 빌드와 일치해야 한다. SHA-256 저장소에서도 precache 검증은 Git 저장소 객체 형식과 관계없이 SHA-1을 사용한다. `preview-version.json`에는 소스 저장소, PR 번호, 소스 커밋, 버전과 환경을 기록한다.

검토 커밋을 게시한 후 공개 HTTPS에서 `preview-version.json`, 세 언어 페이지, 서비스 워커, 매니페스트의 상태와 실제 파일 내용을 검증한다. 운영 롤백은 병합 커밋을 되돌리는 PR로 진행하며 동일한 CI를 실행한다.
