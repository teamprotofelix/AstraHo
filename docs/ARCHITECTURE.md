# Architecture v2.1.0
기준: fe824388768fd398801bfa4a56cb7a668559dc72 (Visual Edition 2). 기존 HTML의 6개 열매, 6개 바로가기, 6개 카드 및 14개 표시 이미지, 마우스·키보드·포인터 이벤트, CSP, CSS를 조사했다. 기존 HTML은 script 태그 변경 외에 동일하며 CSS는 바이트 단위로 동일하게 생성했다.
카탈로그는 이름/설명/링크/이미지/표시 순서/좌표/접근성의 원천이다. JSON Schema와 교차 필드 검증 뒤 템플릿에서 root HTML/CSS와 로컬 ES 모듈을 생성한다. app.js는 초기화 진입점, world-tree는 이벤트, world-preview는 상세 DOM을 책임진다. 런타임 fetch는 없으며 connect-src 'none' 유지. 신규 세계는 카탈로그, 공용 문구(현재 여섯 세계 브랜드 문구), 회귀 기대값을 함께 검토한다. crew, timeline, archives 등은 별도 스키마로 향후 확장한다.
회귀 fixture는 기준 커밋의 기존 링크 및 Git blob 해시를 보존한다. 기존 공식 이미지 수정은 명시적 별도 승인으로 처리한다.

## Celestial Interface
Build emits root Korean plus /en/ and /ja/ from the same rendered catalog. Local preferences hold only version, theme and language; explicit language URL takes priority. Navigation and theme modules progressively enhance static links.
