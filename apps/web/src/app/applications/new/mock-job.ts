import { emptyDraft, localDeadline, roles, type Section } from './job-draft';

export const mockParseMaxCharacters = 15_000;
export const exampleUrl = 'https://jobs.example.com/zest/frontend';
export const exampleText = `기업명: 오솔지도
포지션: 프론트엔드 개발자
직군: 개발
요구 기술: React, TypeScript
주요 업무
- 지도 검색과 즐겨찾기 화면 개발
- 반응형 웹 접근성 개선
자격 요건: REST API 연동 경험
우대 사항: Playwright 사용 경험
마감일: 2027-01-20 18:00`;

export async function extractExample(url: string) {
  if (url !== exampleUrl) throw new Error('예시 URL만 지원합니다.');
  return exampleText;
}

const aliases: Record<string, Section> = {
  요구기술: 'requiredSkills',
  기술스택: 'requiredSkills',
  필수기술: 'requiredSkills',
  주요업무: 'mainTasks',
  담당업무: 'mainTasks',
  자격요건: 'qualifications',
  지원자격: 'qualifications',
  우대사항: 'preferredQualifications',
  우대조건: 'preferredQualifications',
};

function inferRole(value: string) {
  const exact = Object.entries(roles).find(
    ([code, label]) => label === value || code === value.toUpperCase(),
  );
  if (exact) return exact[0];
  if (/데이터|분석가|data scientist/i.test(value)) return 'DATA';
  if (/디자인|디자이너|designer/i.test(value)) return 'DESIGN';
  if (/기획|매니저|\bPM\b/i.test(value)) return 'PM';
  if (/테스트|품질|\bQA\b/i.test(value)) return 'QA';
  if (/개발|프론트엔드|백엔드|developer|engineer/i.test(value)) return 'DEV';
  return '';
}

// 공통 AI 연결 전 개발 화면에서만 사용하는 라벨 기반 모의 파서.
export async function parseExample(text: string, sourceUrl?: string) {
  const draft = emptyDraft(text, sourceUrl);
  let invalidDeadline = false;
  let section: Section | undefined;
  for (const row of text.split(/\r?\n/)) {
    const line = row.trim().replace(/^[-•*]\s*/, '');
    if (!line) continue;
    const match = line.match(/^([^:：]{1,24})[:：]\s*(.*)$/);
    const key = (match?.[1] ?? line).replace(/[\s[\]]/g, '');
    const value = match?.[2] ?? '';
    const heading = Object.hasOwn(aliases, key) ? aliases[key] : undefined;
    if (heading) section = heading;
    else if (match && ['기업명', '회사명', '회사'].includes(key)) {
      section = undefined;
      draft.companyName = value;
    } else if (
      match &&
      ['포지션', '직무', '채용직무', '공고명'].includes(key)
    ) {
      section = undefined;
      draft.positionTitle = value;
    } else if (match && key === '직군') {
      section = undefined;
      draft.roleCategory = inferRole(value);
    } else if (match && ['마감일', '마감일시'].includes(key)) {
      section = undefined;
      const date = value.replace(' ', 'T');
      draft.deadline = localDeadline(date) ? date : '';
      invalidDeadline = Boolean(value && !draft.deadline);
    }
    if (section) {
      const content = heading ? value : line;
      const items =
        section === 'requiredSkills'
          ? content.split(/[,，]/).map((s) => s.trim())
          : [content];
      draft[section] = [draft[section], ...items].filter(Boolean).join('\n');
    }
  }
  draft.roleCategory ||= inferRole(draft.positionTitle);
  return { draft, invalidDeadline };
}
