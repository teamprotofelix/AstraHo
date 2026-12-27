# Roadmap

## v2.7.5 Compact Header (PR)
- 상단의 언어, 테마, GitHub 링크와 시각 효과를 화면 설정 패널에 모은다. 좁은 화면에서는 메뉴에서도 설정을 연다.

## v2.7.4 Eonia Portals (merged PR #13)
- 포털과 다섯 세계의 주소를 eonia.nexus로 변경하고 Origin과 Observatory 주소는 유지한다.

## v2.1.0 — Infrastructure Hardening
- 목표·범위: 카탈로그·빌드·CI
- 선행: Visual Edition 2
- 기술: 정적 생성 및 JSON Schema
- 완료 기준: 데이터 단일화 및 6개 화면 회귀
- 위험: 기존 디자인 퇴행

## v2.2.0 — Celestial Interface (merged PR #2)
- 목표·범위: 테마·다국어·UI/UX
- 선행: v2.1.0
- 기술: CSS 변수 및 i18n 카탈로그
- 완료 기준: 번역 및 접근성 회귀
- 위험: 테마 대비

## v2.3.0 — ASTRA Companion (merged PR #3)
- 목표·범위: PWA·개인화
- 선행: v2.2.0
- 기술: 서비스워커·로컬 저장
- 완료 기준: 오프라인 한·영·일, 설치 가능성, 캐시 복구, 다중 탭 업데이트와 롤백
- 위험: 캐시 정체

## v2.4.0 — Living Yggdrasil (merged PR #4; outstanding performance and physical-device checks)
- 목표·범위: 동적 세계수
- 선행: v2.3.0
- 기술: SVG/CSS 애니메이션
- 완료 기준: 동작 감소 및 성능
- 위험: 모션 과다

## v2.5.0 — World Atlas (merged PR #5; deployment separate)
- 목표·범위: 세계 지도
- 선행: v2.4.0
- 기술: 그래프 데이터
- 완료 기준: 경로·세계 간 관계, 실제 WebP·README, 성능 및 공개 HTTPS 검증
- 위험: 복잡한 탐색

## v2.6.0 — The Family of Stars (merged PR #6; deployment separate)
- 목표·범위: 승무원 아카이브
- 선행: v2.5.0
- 기술: 인물 스키마
- 완료 기준: 정전 및 출처 분리
- 위험: 정전 충돌

## v2.6.1 — Celestial Portals (merged PR #8)
- 목표: 모바일 글자·여백·줄바꿈 개선, 이미지 중심 탐색, 미르의 신전 공식 연결
- 범위: 기존 여섯 세계 보존, 일곱 번째 세계를 카탈로그·세계수·Atlas·PWA에 추가
- 완료 기준: 기존 기능 회귀 없음, 한·영·일/테마/6개 화면 폭, 이미지와 링크 검증, 운영 승인
- v2.7.0 Draft PR #7과 별도 유지; v2.6.1 병합본을 PR #7에 통합하고 재검증

## v2.7.0 — Akashic Intelligence (merged PR #7)
- 목표·범위: 기록 검색
- 선행: v2.6.0
- 기술: 검색 인덱스
- 완료 기준: 검색 정확성·출처
- 위험: 개인 기록 노출

## v2.7.1 — Aurora
- 모바일 화면 개선 요청 반영. 아이콘 전환, 설정 서랍, 지도 제스처와 이미지 선택창.

## v2.8.0 — Persistent Voyage
- 목표·범위: 항해 기억
- 선행: v2.7.0
- 기술: 버전형 로컬 저장
- 완료 기준: 저장·복원·마이그레이션
- 위험: 데이터 손실

## v2.9.0 — Dimensional Yggdrasil
- 목표·범위: 선택형 3D
- 선행: v2.8.0
- 기술: 선택형 WebGL
- 완료 기준: 2D fallback·GPU 성능
- 위험: GPU 부하

## v3.0.0 — The Living World Ecosystem
- 목표·범위: 통합 생태계
- 선행: v2.9.0
- 기술: 공통 카탈로그
- 완료 기준: 서비스 통합 및 회귀
- 위험: 서비스 간 결합

## v2.7.2 Aurora
Reading-first archive, crew profiles and bounded map navigation.

## v2.7.3 Starlight
Visitor-facing memory gallery and constellation markers. Web gateways stay distinct from expeditions.
