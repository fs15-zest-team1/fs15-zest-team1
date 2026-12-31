import { sql } from 'drizzle-orm';
import type { Db } from '@/db/db.module.js';
import { externalJobPostings } from '@/db/schema/index.js';
import { importFields, seedSections } from '@/job-posting/public-job-import.js';

// These fictional, evergreen openings have stable external IDs. Generate the
// displayed summary from the same data that will be copied into a private job.
const examples = [
  {
    roleCategory: 'DEV',
    companyName: '오솔지도',
    title: '지도 서비스 프론트엔드 개발자',
    requiredSkills: ['React', 'TypeScript'],
    mainTasks: ['장소 검색과 즐겨찾기 화면을 개발하고 지도 API를 연동합니다.'],
    qualifications: ['모바일과 데스크톱에 대응하는 반응형 화면 구현 경험'],
    preferredQualifications: ['키보드 접근성 테스트 경험'],
  },
  {
    roleCategory: 'PM',
    companyName: '달빛장부',
    title: '가계부 앱 프로덕트 매니저',
    requiredSkills: ['사용자 인터뷰', '지표 설계'],
    mainTasks: [
      '예산 관리 기능을 기획하고 출시 후 사용자 잔존율을 분석합니다.',
    ],
    qualifications: ['인터뷰 결과를 바탕으로 요구사항 명세서를 작성한 경험'],
    preferredQualifications: [],
  },
  {
    roleCategory: 'DESIGN',
    companyName: '하루식탁',
    title: '주문 서비스 UX 디자이너',
    requiredSkills: ['Figma'],
    mainTasks: [
      '모바일 주문 흐름을 설계하고 프로토타입으로 사용성 테스트를 진행합니다.',
    ],
    qualifications: [
      '조사 결과를 바탕으로 화면을 개선한 과정을 담은 포트폴리오',
    ],
    preferredQualifications: ['디자인 시스템 운영 경험'],
  },
  {
    roleCategory: 'DATA',
    companyName: '초록물류',
    title: '배송 데이터 분석가',
    requiredSkills: ['SQL', 'Python'],
    mainTasks: ['배송 지연 원인을 분석하고 물류 운영 대시보드를 관리합니다.'],
    qualifications: ['기초 통계 지식과 데이터 시각화 경험'],
    preferredQualifications: [],
  },
  {
    roleCategory: 'QA',
    companyName: '산들서점',
    title: '웹 서비스 QA 엔지니어',
    requiredSkills: ['테스트 시나리오 설계'],
    mainTasks: ['주문과 환불 시나리오를 검증하고 회귀 테스트를 자동화합니다.'],
    qualifications: ['결함 재현 절차와 기대 결과를 문서화한 경험'],
    preferredQualifications: ['Playwright 사용 경험'],
  },
  {
    roleCategory: 'ETC',
    companyName: '여울클라우드',
    title: '기술 문서 작성자',
    requiredSkills: ['HTTP', 'Markdown'],
    mainTasks: ['개발자용 API 가이드와 예제 프로젝트를 작성하고 관리합니다.'],
    qualifications: ['사용자의 질문을 반영해 개발 문서를 개선한 경험'],
    preferredQualifications: [],
  },
] as const;

export const sampleJobs = examples.map(
  ({ roleCategory, companyName, title, ...data }) => {
    const rawPayload = seedSections.parse(data);
    const summaryText = [
      ...rawPayload.mainTasks,
      '요구 기술 · ' + rawPayload.requiredSkills.join(', '),
      '자격 요건 · ' + rawPayload.qualifications.join(', '),
      ...(rawPayload.preferredQualifications.length
        ? ['우대 사항 · ' + rawPayload.preferredQualifications.join(', ')]
        : []),
    ].join('\n');
    const job = {
      sourceApi: 'SEED',
      externalId: 'zest-demo-' + roleCategory,
      roleCategory,
      companyName,
      title,
      summaryText,
      rawPayload,
      employmentType: '정규직',
      originalUrl: null,
      deadlineAt: null,
    };
    importFields(job);
    return job;
  },
);

export async function seedJobs(
  tx: Parameters<Parameters<Db['transaction']>[0]>[0],
) {
  for (const job of sampleJobs) {
    await tx
      .insert(externalJobPostings)
      .values(job)
      .onConflictDoUpdate({
        target: [externalJobPostings.sourceApi, externalJobPostings.externalId],
        set: { ...job, syncedAt: sql`now()` },
      });
  }
}
