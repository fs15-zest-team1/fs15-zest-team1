import { it, expect } from 'vitest';
import { jobPageText } from './job-page-text.js';

it.each([
  '<svg/>',
  '<SVG width="16" />',
  '<svg><text>장식</text></svg>',
  '<iframe/>',
  '<IFRAME src="https://example.org/embed" />',
  '<iframe srcdoc="<p>영상 안내</p>">숨김</iframe>',
  '<iframe/><iframe>숨김</iframe>',
])('%s 뒤의 본문을 보존한다', (element) => {
  expect(
    jobPageText('<p>개발자 모집</p>' + element + '<p>필수: TypeScript</p>'),
  ).toBe('개발자 모집\n필수: TypeScript');
});

it.each(['</head><body>', '<body>', ''])(
  'head 뒤에 %s만 있어도 제목과 스크립트를 제외한 본문을 추출한다',
  (boundary) => {
    const head =
      '<head><title>채용</title><script>const tag = "<body>";</script>';
    expect(jobPageText(head + boundary + '<h1>개발자 모집</h1>')).toBe(
      '개발자 모집',
    );
  },
);

it('extracts text and line breaks without scripts, head or HTML comments', () => {
  const html =
    '<head><title>test</title></head><body><p title="a > b">웹 &amp; 앱</p><script>ignore me</script><div>개발자<br>QA&nbsp;&#x1f34b;</div><!--skip--></body>';
  expect(jobPageText(html)).toBe('웹 & 앱\n개발자\nQA 🍋');
  expect(
    jobPageText('<body><style>.label{}</style><script>no text</script></body>'),
  ).toBe('');
});
