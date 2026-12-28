import { it, expect } from 'vitest';
import { jobPageText } from './job-page-text.js';
it('extracts text and line breaks without scripts, head or HTML comments', () => {
  const html =
    '<head><title>test</title></head><body><p title="a > b">웹 &amp; 앱</p><script>ignore me</script><div>개발자<br>QA&nbsp;&#x1f34b;</div><!--skip--></body>';
  expect(jobPageText(html)).toBe('웹 & 앱\n개발자\nQA 🍋');
  expect(
    jobPageText('<body><style>.label{}</style><script>no text</script></body>'),
  ).toBe('');
});
