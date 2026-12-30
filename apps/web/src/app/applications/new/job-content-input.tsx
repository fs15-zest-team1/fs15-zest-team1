'use client';

import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { JOB_PARSE_MAX_CHARS } from '@zest/shared';
import { Checkbox } from '@/components/ui/checkbox';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type Props = {
  extractText: (url: string) => Promise<string>;
  onContinue: (text: string, sourceUrl?: string) => void;
  onManual: (text: string, url?: string) => void;
  parsing: boolean;
  existing?: { url: string; id: string };
};

export function JobContentInput({
  extractText,
  existing,
  onContinue,
  onManual,
  parsing,
}: Props) {
  const [mode, setMode] = useState<'url' | 'paste'>('url');
  const [consent, setConsent] = useState(false);
  const [url, setUrl] = useState('');
  const [pasted, setPasted] = useState('');
  const [preview, setPreview] = useState<{ url: string; text: string }>();
  const [busy, setBusy] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string>();
  const [includeUrl, setIncludeUrl] = useState(false);
  const fromUrl = mode === 'url';
  const sourceUrl = fromUrl ? url.trim() : includeUrl ? failedUrl : undefined;
  const body = fromUrl ? (preview?.text ?? '') : pasted;
  const count = body.length;
  const overLimit = count > JOB_PARSE_MAX_CHARS;
  const limit = JOB_PARSE_MAX_CHARS.toLocaleString('ko-KR');

  async function extract() {
    if (busy || !url.trim()) return;
    setBusy(true);
    setFailedUrl(undefined);
    setIncludeUrl(false);
    try {
      const text = await extractText(url.trim());
      if (!text.trim()) throw new Error();
      setPreview({ url: url.trim(), text });
    } catch {
      setMode('paste');
      setFailedUrl(url.trim());
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="채용 공고 입력" className="space-y-5">
      <div role="group" aria-label="입력 방법" className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={busy}
          aria-pressed={fromUrl}
          variant={fromUrl ? 'primary' : 'secondary'}
          onClick={() => setMode('url')}
        >
          URL 입력
        </Button>
        <Button
          type="button"
          disabled={busy}
          aria-pressed={!fromUrl}
          variant={!fromUrl ? 'primary' : 'secondary'}
          onClick={() => setMode('paste')}
        >
          본문 붙여넣기
        </Button>
        <Button
          type="button"
          disabled={busy}
          variant="tertiary"
          onClick={() =>
            onManual(
              fromUrl && preview?.url !== url.trim() ? '' : body,
              sourceUrl,
            )
          }
        >
          수동 등록
        </Button>
      </div>
      {!fromUrl && failedUrl && (
        <div className="space-y-3 wrap-anywhere" role="alert">
          <InlineFeedback
            variant="warning"
            title="공고를 불러오지 못했습니다."
            description="채용 사이트에서 공고 본문을 복사해 아래에 붙여넣어 주세요."
          />
          <Checkbox
            label={`입력한 URL을 원문 주소로 사용 (${failedUrl})`}
            checked={includeUrl}
            onChange={(event) => setIncludeUrl(event.target.checked)}
          />
        </div>
      )}
      {fromUrl && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void extract();
          }}
        >
          <FormField
            label="채용 공고 URL"
            description="공개된 채용 공고 주소를 입력해 주세요. 불러오기가 어려우면 본문을 붙여넣을 수 있어요."
            required
          >
            <Input
              type="url"
              disabled={busy}
              value={url}
              placeholder="https://"
              onChange={(event) => {
                setUrl(event.target.value);
                setPreview(undefined);
              }}
            />
          </FormField>
          <Button
            type="submit"
            loading={busy}
            loadingLabel="공고 불러오는 중…"
            disabled={!url.trim() || preview?.url === url.trim()}
          >
            공고 불러오기
          </Button>
        </form>
      )}
      {(!fromUrl || (preview && preview.url === url.trim())) && (
        <div className="space-y-3">
          <FormField
            label={fromUrl ? '불러온 공고 본문' : '공고 본문'}
            description={
              fromUrl
                ? preview?.url
                : '담당 업무, 자격 요건, 우대 사항이 포함된 내용을 입력해 주세요.'
            }
            error={
              overLimit
                ? `본문을 ${limit}자 이내로 줄인 뒤 AI 분석을 요청해 주세요.`
                : undefined
            }
          >
            <Textarea
              rows={10}
              value={body}
              onChange={(event) => {
                const text = event.target.value;
                if (fromUrl && preview) setPreview({ ...preview, text });
                else setPasted(text);
              }}
            />
          </FormField>
          {existing && existing.url === sourceUrl && (
            <InlineFeedback
              variant="warning"
              title="같은 URL의 공고가 있어요. 검수 후 새로 등록할 수 있습니다."
              actions={
                <Link
                  className="text-label underline"
                  href={`/applications/${existing.id}`}
                >
                  기존 지원 건 보기
                </Link>
              }
            />
          )}
          <Checkbox
            label="이번 공고 본문을 외부 AI에 보내 분석하는 데 동의합니다. 개인정보는 미리 지워 주세요."
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-body-small text-content-secondary">
              {count.toLocaleString('ko-KR')} / {limit}자
            </span>
            <Button
              type="button"
              loading={parsing}
              loadingLabel="공고 분석 중…"
              disabled={
                busy ||
                !consent ||
                overLimit ||
                !body.trim() ||
                (fromUrl && preview?.url !== url.trim())
              }
              onClick={() => onContinue(body, sourceUrl)}
            >
              <Sparkles aria-hidden size={17} /> AI 분석하기
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
