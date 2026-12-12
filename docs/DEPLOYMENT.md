# Deployment
운영: AstraHo main / root, CNAME astra.moip.ai.kr. 빌드 결과를 커밋하며 Pages 방식은 변경하지 않는다. npm run verify 및 verify CI 통과 후 승인된 PR만 병합한다.
검토: AstraHo_PR은 API 404로 미확인. GitHub에서 별도 저장소를 만들고 PR head의 배포 파일(HTML/CSS/app.js/src/core/catalog.js/src/components/assets/manifest/.nojekyll)을 복제한다. 기존 파일이 있으면 먼저 비교한다. 검토 환경만 CNAME, canonical, og:url, og:image를 astra-pr.moip.ai.kr로 변경하고 meta robots noindex,nofollow를 넣는다. robots.txt는 크롤링 허용(noindex 확인 필요), sitemap은 운영과 혼용하지 않는다. manifest / 경로를 유지하고 Pages main/root, DNS CNAME teamprotofelix.github.io, HTTPS를 설정한다. 소스 PR SHA를 검토 기록에 남긴다. 운영 브랜치에는 검토 설정을 커밋하지 않는다.
롤백: 운영 PR 병합 커밋을 revert하는 별도 PR을 생성하고 동일한 CI를 실행한다.
