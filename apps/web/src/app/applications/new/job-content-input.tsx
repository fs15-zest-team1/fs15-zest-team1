'use client';

import { Sparkles, FileText } from 'lucide-react';
import { exampleUrl, exampleText } from './mock-job';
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
  maxCharacters: number;
};

export function JobContentInput({
  extractText,
  onContinue,
  onManual,
  parsing,
  maxCharacters,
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
  const count = Array.from(body).length;
  const overLimit = count > maxCharacters;
  const limit = maxCharacters.toLocaleString('ko-KR');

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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-surface-page p-3 text-body-small text-content-secondary">
        <span className="flex items-center gap-2">
          <FileText size={17} />
          예시 공고로 검수 과정을 확인할 수 있어요.
        </span>
        <Button
          type="button"
          size="compact"
          variant="secondary"
          disabled={busy || Boolean(fromUrl ? url : pasted)}
          onClick={() => {
            setFailedUrl(undefined);
            setIncludeUrl(false);
            if (fromUrl) setUrl(exampleUrl);
            else setPasted(exampleText);
          }}
        >
          예시 채우기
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
            description="개발 모드에서는 예시 URL만 불러올 수 있어요. 실제 공고는 본문을 붙여넣어 주세요."
            required
          >
            <Input
              type="url"
              disabled={busy}
              value={url}
              placeholder="https://"
              onChange={(event) => setUrl(event.target.value)}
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
          <Checkbox
            label="공고 본문 AI 분석에 동의합니다 (모의 분석)"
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
