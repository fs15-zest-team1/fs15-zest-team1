# Zest 미결 항목 백로그 (Open Items)

> **SSOT 운영 규칙**  
> 이미 확정된 모든 설계·정책 결정은 [`docs/01_SPEC.md`](./01_SPEC.md), [`docs/02_ERD.md`](./02_ERD.md), [`docs/03_API_CONTRACT.md`](./03_API_CONTRACT.md), [`docs/05_OWNERS.md`](./05_OWNERS.md), [`docs/06_UI_FLOW.md`](./06_UI_FLOW.md)에 직접 반영되어 있으므로 본 문서에 중복 기록하지 않습니다.  
> 이 문서는 **아직 확정되지 않은 설계·정책 및 구현 과정에서 결정해야 할 기술 세부 사항(임계값·시드 목록 포함)**을 `OPEN` 항목으로 관리합니다. 팀 합의가 끝나는 즉시 해당 책임 SSOT에 결정 내용을 반영하고 이 백로그에서 해당 항목을 삭제합니다.

---

## 현재 미결 항목 (`OPEN-01` ~ `OPEN-06`)

| ID | 결정 시점 | 항목 | 결정할 세부 내용 (후보 기준) | 반영 대상 SSOT |
| :--- | :---: | :--- | :--- | :--- |
| `OPEN-01` | EXP 구현 전 | AI STAR 인터뷰 질문 상한 | 최대 후속 질문 턴 수(후보: `4턴`) 및 상한 도달 시 즉시 초안 생성 / 직접 작성 전환 규칙 | `docs/01_SPEC.md` (4.2)<br>`docs/03_API_CONTRACT.md` (3.2) |
| `OPEN-02` | 태그 시드 전 | 초기 표준 역량 태그 시드 & 추천 수 | 6대 역량 축별 초기 태그 목록(후보: 축당 3~4개, 총 18~24개) 및 경험당 AI 최대 추천 개수(후보: `4개`) | `docs/01_SPEC.md` (4.2)<br>`apps/api/src/db/seed` |
| `OPEN-03` | JOB 구현 전 | 공고 URL 추출 타임아웃 & 길이 상한 | 외부 공고 요청 타임아웃(후보: `5초`) 및 파싱 입력 본문 최대 글자 수 | `docs/01_SPEC.md` (4.3)<br>`docs/03_API_CONTRACT.md` (2.2) |
| `OPEN-04` | EXP 구현 전 | GitHub PR·이슈 수집 상한 & 인증 토큰 | 레포당 PR·이슈 최대 수집 건수(후보: 최근 각 `15건`) 및 서버 GitHub API 토큰 Rate Limit 운영 방식 | `docs/01_SPEC.md` (4.2)<br>`docs/03_API_CONTRACT.md` (3.2) |
| `OPEN-05` | GAP·INT 구현 전 | 갭 분석 6축 점수 · 면접 STAR 채점 프롬프트 | 갭 분석 6축 `0~100` 산출 프롬프트 기준 및 면접 피드백 STAR `1~5점` 세부 루브릭 | `docs/01_SPEC.md` (4.3·4.6)<br>`docs/03_API_CONTRACT.md` (3.6) |
| `OPEN-06` | 배포·CI 구성 전 | AWS 세부 배포·CI 인프라 및 공공 API 최종 공급처 | **확정**: AWS, 중간발표(2027-01-06)까지 EC2 + Docker Compose, DB는 RDS PostgreSQL 18.3, CI는 GitHub Actions / **미정**: 중간발표 이후 ECS Fargate 이전 여부, ECR 사용 여부, 공공 채용 API 최종 공급처 | `AGENTS.md` (1장)<br>배포/인프라 설정 |

## 추가 정책 미결 항목 (JOB–APP 및 APP–CL·INT 연동)

| ID | 결정 시점 | 항목 | 결정할 세부 내용 (후보 기준) | 협의 대상 | 반영 대상 SSOT |
| :--- | :---: | :--- | :--- | :--- | :--- |
| `OPEN-07` | JOB·APP 삭제 구현 전 | 종료된 지원 건 자체의 삭제 허용 | 종료 상태에서 `deleteApplication` / `deleteJobPosting` 예외 허용 여부 (허용 제안) | JOB·APP·CL·INT | `docs/01_SPEC.md` (4.5)<br>`docs/03_API_CONTRACT.md` (6장) |
| `OPEN-08` | 자동 일정 구현 전 | 자동 일정 완료 관리 | 자동 일정 완료 여부 직접 변경 허용 및 공고 마감일 변경 시 완료 상태 유지 여부 (허용·유지 제안) | JOB·APP | `docs/01_SPEC.md` (4.5)<br>`docs/03_API_CONTRACT.md` (6장) |
| `OPEN-09` | 일정 수정 구현 전 | 자동 일정 기타 수정 가능 필드 | 제목·메모·장소/링크 등 직접 수정 가능한 필드 범위 | APP·JOB | `docs/03_API_CONTRACT.md` (3·6장) |
| `OPEN-10` | JOB 등록 구현 전 | 직접 등록 공고의 동일 URL 처리 | URL 비교 전 정규화 범위, 복수 일치 시 안내할 지원 건 선택 기준, 중복 안내 후 등록 허용 방향의 세부 동의 여부 및 안내·재시도 규칙 | JOB | `docs/01_SPEC.md` (4.3)<br>`docs/03_API_CONTRACT.md` (6장) |
| `OPEN-11` | CL 환각 점검(P1) 구현 전 | 종료 상태의 신규 환각·과장 점검 | `runCoverLetterFactCheck` 신규 AI 실행 허용 범위 | CL | `docs/01_SPEC.md` (4.4)<br>`docs/03_API_CONTRACT.md` (6장) |
| `OPEN-12` | 연관 데이터 보존·파기 구현 전 | 갭 분석·CL·INT 종속 데이터 보존 및 파기 | 지원 건 삭제 후 물리 보존·파기 방식 및 보존 기간 | JOB·CL·INT·공통 기술 | `docs/02_ERD.md` (핵심 설계 원칙 3) |
| `OPEN-13` | AI/SSE 연동 구현 전 | 이미 진행 중인 AI/SSE와 지원 종료·삭제 | 시작된 분석·초안·면접·피드백의 스트림 중단/완료, 후속 저장·응답·쿼터 정산 및 재시도 기준 | JOB·APP·CL·INT·공용 AI | `docs/03_API_CONTRACT.md` (4·6장) |
| `OPEN-14` | CL·EXP 연동 구현 전 | CL 출처 보존·편집 및 새 초안 적용 시점 | 원본 경험 버전·스냅샷 및 사용자 초안 적용 시점의 기존 CL–EXP 정책과 API/Figma 정합성 확인 | CL·EXP | `docs/01_SPEC.md` (4.2·4.4)<br>`docs/03_API_CONTRACT.md` (4·6장) |
| `OPEN-15` | APP 화면 연결 구현 전 | 지원함 중심 IA 및 대시보드 API 표현 | 공식 Design Handoff 기준으로 지원함·내 일정·대시보드 경로와 상태별 진입점·표시 위치의 정합성 확인 | APP·관련 기능 담당 | `docs/01_SPEC.md` (4.5)<br>`docs/03_API_CONTRACT.md` (3·6장)<br>`docs/06_UI_FLOW.md` (1·2장) |

### ZST-59 선구현 내용 (제안, 팀 확인 필요)

아래는 확정 전에 APP 코드에 먼저 반영한 제안입니다. 확인이 끝나면 책임 SSOT에 반영하고 해당 항목을 삭제합니다.

| 항목 | 제안 (구현 상태) | 확인할 분 |
| :--- | :--- | :--- |
| `OPEN-17` JOB–APP 부분 | 의존은 JOB → APP 한 방향. APP은 `ApplicationService`에서 `createApplication`·`lockApplicationByJobPostingId`·`softDeleteApplication`을 같은 `tx`를 받는 함수로 제공(구현). CL·INT는 일반 변경에 `lockActiveApplication`, 계약 2.1의 종료 상태 예외에 `lockApplication`을 사용(구현) `deleteApplication`은 APP 소유 조정 모듈에 두고 JOB·APP을 함께 호출(JOB 삭제 함수가 나온 뒤 구현) | 승재·소철·다운 |
| `OPEN-07` | 종료된 지원 건도 삭제 허용. 연결된 이력·일정·자소서·면접 데이터는 DB에 보존(구현) | 승재·다운 |
| `OPEN-08` | 제안, 팀 확인 필요. 자동 마감 일정은 완료 체크 대상에서 제외(구현). 문서의 기존 제안(허용·유지)과 다름 | 승재 |
| `OPEN-09` | 제안, 팀 확인 필요. 자동 일정은 모든 필드를 직접 수정할 수 없고 마감일은 공고에서만 변경(구현) | 승재 |
| `OPEN-16` | 제안, 팀 확인 필요. 자동 일정의 수정·완료·삭제 요청은 `VALIDATION_ERROR` + `fieldErrors`로 차단(구현) | 승재·소철 |

## 구현 시 결정할 기술 세부 사항

| ID | 결정 시점 | 항목 | 결정할 세부 내용 | 협의 대상 | 반영 대상 SSOT |
| :--- | :---: | :--- | :--- | :--- | :--- |
| `OPEN-16` | 관련 API 구현 전 | 기존 오류 코드 세부 매핑 | 자동 일정 제한 요청의 기존 오류 코드 매핑 | APP·JOB·공통 기술 | `docs/03_API_CONTRACT.md` (2·6장) |
| `OPEN-17` | JOB·APP·CL·INT 서비스 연동 구현 전 | 지원 건 공통 검증 인터페이스 및 CL·INT 연동 | 조회·변경·종료 예외별 Service 인터페이스와 모듈 의존성, CL·INT 연동 시 트랜잭션 경계와 추가 잠금 대상·순서, Drizzle 적용 방식 | JOB·APP·CL·INT·공통 기술 | `docs/03_API_CONTRACT.md` (2.1·6장) |
| `OPEN-20` | 면접 리포트 생성·실패 재시도 구현 전 | 면접 리포트 생성 상태 및 복구 기술 설계 | 생성 중·실패 판정을 위한 저장 구조 및 상태 표현 방식, 동일 세션의 생성 시도 동시성 제어, 타임아웃·서버 중단 등으로 중단된 생성 작업의 실패 확인·복구 및 쿼터 정산 방식(`OPEN-13`의 지원 종료·삭제 규칙과 정합성 확인) | INT·공용 AI·공통 기술 | `docs/02_ERD.md` (3.5)<br>`docs/03_API_CONTRACT.md` (6장 11번) |

### `OPEN-17` 추가 협의 범위 (JOB–APP 모듈 의존성)

JOB·APP 담당자와 공통 기술 담당자가 연동 구현 전에 다음 세부 사항을 협의하여 확정합니다.

- JOB–APP 간 단방향 모듈 의존성의 방향 및 경계
- 별도 연동 Service 또는 조정 계층의 도입 여부와 책임 범위
- JOB의 공고 삭제 및 APP의 지원 건 삭제에서 각각 시작하는 연동 삭제의 호출 구조

협의 시 [`apps/api/AGENTS.md`](../apps/api/AGENTS.md)의 모듈 순환 참조 금지·트랜잭션 전달 규칙과 기존 테이블 소유권 및 연동 삭제 계약을 준수합니다. `OPEN-17` 확정 시 이 세부 항목도 해당 책임 SSOT에 반영하고 함께 삭제합니다.
