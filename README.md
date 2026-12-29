# Business Finder

**[아이디어 탐색](https://elymas.github.io/business-finder/)** · [주간 보고서](https://elymas.github.io/business-finder/reports/) · [평가 기준](https://elymas.github.io/business-finder/about/) · [RSS](https://elymas.github.io/business-finder/feed.xml)

글로벌 컨설팅 리포트에서 혼자 시작해 볼 사업을 찾는 한국어 주간지입니다. 관심 있는 분야와 직무로 아이디어를 찾고, 읽어 본 근거와 검증할 사업 가설을 구분해 살펴보세요.

[![Business Finder PC 화면. 등대 표지 아래에 분야별 아이디어와 검색창이 있습니다.](docs/images/home.webp)](https://elymas.github.io/business-finder/)

## 처음 읽는다면

- [금융 콘텐츠 검토 대기열](https://elymas.github.io/business-finder/ideas/fincontent-review-queue/)에서 예상 고객, 작은 실험, 확인 과제와 인터뷰 질문을 살펴보세요. 질문 세 개는 한 번에 복사할 수 있습니다.
- [2026년 52주차 보고서](https://elymas.github.io/business-finder/reports/2026-W52/)에서 당시의 상위 후보와 그 주에 새로 읽은 자료를 비교하세요. 변화 유형이나 발행사를 골라 출처를 좁힐 수 있습니다.
- 관심 있는 카드를 두 개 이상 저장하면 [저장함](https://elymas.github.io/business-finder/saved/)에서 나란히 비교할 수 있습니다. 저장 목록은 현재 브라우저에만 남습니다.

점수는 자동 분석에 따른 추정치입니다. 제품을 개발하기 전에 원문을 읽고 실제 고객에게 최근 겪은 일부터 물어보세요.

## 어떻게 갱신되나요

기존 Business Finder가 한국 시간 토요일 20시에 조사를 시작합니다. 수집이 끝나면 원본 Mac에서 공개 항목만 골라 검증합니다. 변경된 [공개 데이터](data/public.json)가 GitHub에 도착하면 [배포 워크플로](.github/workflows/deploy.yml)가 테스트와 정적 빌드를 거쳐 GitHub Pages를 갱신합니다.

편집된 카드에는 한국어 이름과 실험 제안, 별도 삽화가 있습니다. 새 카드는 원본 이름과 공개용 업무 범위, 분야별 삽화, 인터뷰 질문으로 바로 열립니다. 보고서 순위와 점수는 각 호가 작성된 당시의 값입니다.

## 개발 환경

원본 프로젝트 없이 공개 저장소만으로 실행할 수 있습니다. Node.js 24.12 이상과 pnpm 10.29.3을 사용합니다.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

기본 주소는 [localhost:4321/business-finder/](http://localhost:4321/business-finder/)입니다. 배포 경로와 같은 하위 경로를 유지합니다.

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
```

`pnpm build`는 타입 검사, 페이지 생성, 링크·앵커·이미지·사이트맵·RSS 검사까지 수행합니다. 브라우저 테스트는 실제 빌드 결과를 사용합니다.

## 더 읽기

- [디자인 조사와 설계](docs/design.md) · [모바일 화면](docs/images/mobile.webp) · [보고서 화면](docs/images/report.webp)
- [수집과 배포 운영 안내](docs/publishing.md) · [배포 이력](https://github.com/elymas/business-finder/actions/workflows/deploy.yml)
- [그림 파일과 생성 프롬프트, 서체 라이선스](docs/art-direction.md)
