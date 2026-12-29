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

it.each([
  '<template><template>초안</template>미사용 자격 요건</template>',
  '<svg><svg><text>안쪽</text></svg><text>바깥</text></svg>',
  '<template><svg/><template><svg><svg/></svg>초안</template>배너</template>',
  '<svg><svg title=">"/><!-- </svg> --><text>숨김</text></svg>',
  '<template><script>const tag = "</template>"</script>초안</template>',
])('중첩된 숨김 요소를 끝까지 제외한다 (%s)', (hidden) => {
  expect(jobPageText('<p>채용</p>' + hidden + '<p>개발자 모집</p>')).toBe(
    '채용\n개발자 모집',
  );
});

it.each([
  '<iframe/>숨김</iframe>',
  '<IFRAME src="https://example.org" /><b>대체 문구</b></IFRAME >',
])(
  '종료 태그가 있는 iframe은 /> 표기여도 대체 문구를 제외한다 (%s)',
  (hidden) => {
    expect(jobPageText(hidden + '<p>개발자 모집</p>')).toBe('개발자 모집');
  },
);

it('독립적인 iframe 뒤의 공고 내용은 다음 iframe의 종료 태그에 영향을 받지 않는다', () => {
  expect(
    jobPageText(
      '<iframe/><p>필수 요건</p><iframe>광고</iframe><p>우대 요건</p>',
    ),
  ).toBe('필수 요건\n우대 요건');
});

it('33자의 HTML 문자 참조와 실제 문자가 같은 17자 본문으로 추출된다', () => {
  const encoded = '&ldquo;React&rdquo; &AMP; Node.js';
  const plain = '“React” & Node.js';
  expect(encoded).toHaveLength(33);
  const result = jobPageText('<p>' + encoded + '</p>');
  expect(result).toBe(plain);
  expect(result).toHaveLength(17);
  expect(result).toBe(jobPageText('<p>“React” &amp; Node.js</p>'));
});

it('태그를 제거한 뒤 문자 참조를 한 번만 변환한다', () => {
  expect(jobPageText('<p>&lt;div&gt; &amp;lt;div&amp;gt; &unknown;</p>')).toBe(
    '<div> &lt;div&gt; &unknown;',
  );
});

it('이름과 숫자로 표현된 공백을 일반 공백으로 합치고 줄바꿈은 유지한다', () => {
  expect(
    jobPageText('<p>&nbsp;웹&nbsp; &#160;&emsp;개발&nbsp;</p><p>기획</p>'),
  ).toBe('웹 개발\n기획');
});
