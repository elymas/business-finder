# Business Finder 운영 안내

## 한 주가 게시되는 과정

```mermaid
flowchart TD
  A["기존 Mac에서 토요일 20시 KST에 조사 시작"] --> B["bin/run-weekly 실행 완료"]
  B -->|종료 코드 0, 인자 없음| C["카드와 보고서 읽기"]
  B -->|수집 실패| X["게시 생략"]
  C --> D{"공개 항목과 연결 관계 검증"}
  D -->|오류| Y["기존 공개본 유지, 로컬 오류 기록"]
  D -->|통과| E{"main의 data/public.json과 비교"}
  E -->|동일| F["변경 없음"]
  E -->|변경| G["공개 파일 한 개 갱신"]
  G --> H["Actions에서 테스트, 빌드, 링크 검사, 브라우저 검사"]
  H -->|성공| I["GitHub Pages에 dist 배포"]
  H -->|실패| J["직전 사이트 유지, Actions 로그 확인"]
```

조사는 기존 Mac 한 대에서만 시작한다. Pages 게시 단계는 조사가 끝나기를 기다린다. 20시는 수집 시작 시각이며 페이지가 바뀌는 시각은 실행 시간과 GitHub 배포 시간에 따라 달라진다.

`bin/run-weekly`의 인자 없는 호출이 대상이다. 수동으로 인자 없이 실행해도 동일하게 게시하므로 주의한다. `bin/run-weekly run`, `status`, `selfcheck` 등 명령을 명시한 호출은 게시하지 않는다. 원본의 실행 시각, 생성 프로그램, launchd 등록, 알림 구성은 그대로 유지한다.

## 무엇이 공개되나

|구분|포함|제외|
|---|---|---|
|아이디어|파일 식별자, 이름, 문제 범위, 예상 고객, 제품·효과 가설, 네 가지 확인 결과, 세 점수, 질문 세 개, 근거 자료|사람이 작성하는 상태·판매자·창업자 접근성·메모·인터뷰 기록, 가격 가설, 원문 인용, 평가 근거 전문|
|주간 보고서|실행 주차와 작성일, 그때의 후보와 점수·동점 후보, 지난달 요약, 선별 자료, 확인 현황 건수|경고 본문, 분석 호출 정보, 수집 로그, 수동 작업 대기 목록, 로컬 파일 정보|
|출처|발행사와 제목, 알려진 발행사의 HTTPS 경로, 수집 범위와 변화 분류|추적 매개변수, 조각 식별자, 원문과 로컬 캡처, 문서 내부 ID|

- [변환기](../scripts/parse.ts)는 원본 두 종류의 형식을 따로 읽는다. 카드 구역의 순서와 경계를 검사하고 사람 구역 본문은 버린다. 원본 Markdown을 HTML로 렌더링하거나 저장소에 복사하지 않는다.
- [공개 형식](../src/lib/schema.ts)에는 지정한 키만 허용한다. 문자열에 포함된 주소·연락처·경로·비밀값 징후와 가격 표현을 검사한다. 허용 목록과 패턴 검사는 모든 민감한 표현을 알아내지는 못한다. 공개용 기계 생성 항목에 비공개 내용을 직접 넣지 않는다.
- [수집기](../scripts/collect.ts)는 `data/run.lock`이 있거나 읽는 도중 파일 목록·크기·수정 시각 등이 바뀌면 중단한다. 링크 파일, 잘못된 주차, 깨진 구역, 중복·누락된 참조와 합계 오류도 거부한다. 원본에서 기존 카드나 호가 통째로 사라지면 자동 삭제하지 않는다.
- 주차는 보고서 이름과 첫 줄을 대조해 정한다. 작성일은 실행 시작 기록의 한국 날짜다. 예를 들어 2027년 1월 2일 토요일은 ISO 기준 `2026-W53`이다. 월초 보고서가 담는 12월 순위는 주간 순위와 따로 보존한다.
- 순위와 자료 출처를 분리한다. 예를 들어 첫 발행 시 52주차 상위 후보는 5개이고, 이 주에 읽은 자료는 11건이다. 그 자료와 직접 연결되는 아이디어는 4개다. 연결은 정규화한 출처 주소의 일치 여부로 판단한다. 이 수치는 새 카드 생성 건수를 뜻하지 않는다.
- 2026년 12월 29일 확인한 50주차 Capgemini 원문 한 건은 발행사에서 404를 반환했다. [출처 컴포넌트](../src/components/SourceList.astro)에 주소를 기록하고 웹에서는 발행사, 제목과 확인일만 보여 준다. 원문이 복구되면 해당 목록을 갱신한다.

## 로컬에서 확인하고 게시하기

일반 웹 개발에는 원본이 필요하지 않다. 아래 명령은 원본이 있는 Mac의 웹 프로젝트 루트에서 실행한다. `BF_SOURCE`에는 `candidates/`와 `reports/`를 함께 포함한 실제 원본 디렉터리의 절대 경로를 넣는다. 원본 경로와 인증 정보는 공개 저장소에 남기지 않는다.

```sh
export BF_SOURCE="/absolute/path/to/business-finder"
pnpm install --frozen-lockfile
pnpm publish:check
```

|명령|영향|
|---|---|
|`pnpm publish:check`|원본을 읽고 현재 GitHub 공개본과 비교한다. 쓰지 않는다.|
|`pnpm sync`|로컬 `data/public.json`만 갱신한다. 검토할 때는 `git diff -- data/public.json`을 사용한다.|
|`pnpm publish:data`|원본에서 **다시** 변환한 공개본을 GitHub와 비교하고 변경분이 있을 때만 한 파일을 게시한다.|
|`pnpm hook --status`|기존 주간 실행 파일의 연결과 백업 위치를 확인한다.|
|`pnpm hook --install`|게시 도구를 빌드하고 읽기 사전 점검과 백업 검증 후 기존 실행 파일에 연결한다. 그 자리에서 수집이나 게시를 시작하지 않는다.|
|`pnpm hook --remove`|보관한 원본 실행 파일을 복원한다. 배포한 사이트와 기존 주간 조사는 유지한다.|

[게시 도구](../scripts/publish.ts)는 로컬에서 인증한 GitHub CLI를 쓴다. 목적지는 `elymas/business-finder`의 `main` 브랜치, 경로는 `data/public.json`으로 고정한다. GitHub에서 이전 파일의 SHA를 읽어 같은 버전에 대해서만 갱신한다. 로컬 작업 트리를 커밋하거나 푸시하지 않는다. 게시한 뒤 로컬에서도 최신 데이터를 쓰려면 깨끗한 작업 트리에서 `git pull --ff-only`로 가져온다. 로컬에 미커밋 편집이 있다면 먼저 변경 내역을 검토한다.

최초 한 번만 빈 경로를 생성하는 `pnpm publish:data --initialize`를 사용한다. 일반적인 재시도에는 사용하지 않는다. 기존 파일의 의도적인 삭제·이름 변경은 자동 게시와 별개로 검토한다. 필요한 경우 `pnpm sync --allow-removal`로 로컬 변경을 만든 다음 참조 관계와 변경 내역을 직접 검토하고 테스트한다.

## 설치와 복원

[scripts/hook.ts](../scripts/hook.ts)가 게시 코드를 단일 모듈로 묶는다. 웹 프로젝트의 의존성 폴더를 지우거나 소스 코드를 편집하는 도중에도 예약 실행은 마지막에 설치한 버전을 쓴다. 인증용 토큰을 모듈이나 실행 파일에 기록하지 않는다.

1. Mac에서 `gh auth status`로 로그인 계정과 저장소 쓰기 권한을 확인한다. 인증은 로컬 계정의 GitHub CLI가 맡는다.
2. 고정된 Node.js 실행 파일을 골라 `BF_PAGES_NODE="$(command -v node)" pnpm hook --install`을 실행한다. 버전 관리자의 임시 경로보다 업그레이드 후에도 유지되는 경로를 사용한다.
3. `pnpm hook --status`와 `/bin/zsh -n "$BF_SOURCE/bin/run-weekly"`로 연결을 확인한다. 백업과 설치본은 `~/.local/share/business-finder-pages/`에 있다. 원본 백업은 `run-weekly-<식별자>.original`, 게시 모듈은 `publish-<식별자>.mjs`이다.
4. 변환기·검증 규칙·게시 코드나 Node.js와 gh의 설치 경로를 변경한 뒤에는 설치 명령을 다시 실행한다. 원본 프로젝트의 설치 프로그램이 `bin/run-weekly`를 다시 만들어도 같은 절차로 연결한다. 순수 웹 편집은 재설치할 필요가 없다.
5. 연결 해제는 `pnpm hook --remove`로 한다. 백업이 없거나 연결 이후 실행 파일이 별도로 바뀌면 자동 덮어쓰기를 거부한다. 먼저 변경 내용을 대조한다.

## 장애 대응

- **새 커밋이 없다면** 원본 폴더의 `logs/launchd.out.log`와 `logs/launchd.err.log`에서 `[Pages]`를 찾는다. 게시 단계가 실패해도 수집 결과와 수집의 종료 코드는 유지한다. 로그인, 네트워크, 원본 형식과 잠금 상태를 확인한다. 원인을 해결한 뒤 `pnpm publish:check`와 `pnpm publish:data`로 수집 없이 재시도한다. 다음 정상 실행 역시 전체 공개 데이터를 다시 비교한다.
- **충돌이 났다면** 자동 덮어쓰기를 하지 않는다. GitHub에 더 최근의 파일이 있는지 확인한 후 공개본과 원본을 대조한다.
- **커밋은 있고 웹이 그대로라면** [Actions 배포 이력](https://github.com/elymas/business-finder/actions/workflows/deploy.yml)에서 해당 커밋을 확인한다. GitHub 쪽 빌드가 실패하면 새 데이터 커밋은 공개 저장소에 남고 웹은 직전 성공본을 유지한다. 로컬에서 `pnpm test`, `pnpm build`, `pnpm test:e2e --project=chromium`으로 재현한다. 수정 사항을 푸시하거나, 일시적 장애인 경우 같은 워크플로를 다시 실행한다.
- **수집이 늦었다면** 원본 보고서의 실행 주차부터 확인한다. 이미 작성한 주차를 다시 조사하면 같은 주소의 페이지가 갱신된다. 정상 동작 시 중복 커밋과 중복 페이지가 생기지 않는다.

## 배포 설정과 편집

`astro.config.mjs`의 `site`는 `https://elymas.github.io`, `base`는 `/business-finder`이다. 저장소의 Pages 소스는 **GitHub Actions**로 설정한다. [워크플로](../.github/workflows/deploy.yml)는 `main`의 푸시 또는 수동 실행을 받는다. 빌드 작업은 읽기 권한으로 공개본과 코드만 검사한다. 배포 작업만 Pages 쓰기와 OIDC 권한을 가지며, 빌드한 `dist`만 게시한다. 동시 게시를 막고 실행 중인 배포를 중간에 취소하지 않는다.

- [카드 편집](../src/data/editorial.ts)과 [검증할 가설](../src/data/questions.ts), [보고서 편집](../src/data/issues.ts), [출처 번역](../src/data/translations.json)은 자동 데이터와 분리한다. 새 호와 새 아이디어에는 기본 설명을 만든다. 순위가 수정되어 기존 해설의 전제와 맞지 않으면 해당 호의 기본 설명으로 돌아간다.
- 테스트는 합성한 카드와 보고서만 사용한다. 실제 원본, 격리된 폴더, 데이터베이스, 캡처 파일, 로그를 테스트 자료로 커밋하지 않는다.
- 운영 시 참고할 공식 문서는 [GitHub Pages의 사용자 지정 워크플로](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [저장소 콘텐츠 API](https://docs.github.com/en/rest/repos/contents)와 [Astro의 GitHub Pages 배포 안내](https://docs.astro.build/en/guides/deploy/github/)다.
