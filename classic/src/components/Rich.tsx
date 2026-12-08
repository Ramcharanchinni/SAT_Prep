// Text that may contain maths. Anything between \( and \) is typeset with KaTeX; the rest is plain text.
import katex from 'katex';
import { Fragment, useMemo } from 'react';

/** Typesets one piece of LaTeX. A mistake in the source is shown in place instead of breaking the page. */
export function Tex({ source }: { source: string }) {
  const html = useMemo(() => katex.renderToString(source, { throwOnError: false, output: 'htmlAndMathml' }), [source]);
  // KaTeX builds this markup itself from the test's own data; no student input reaches it.
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Rich({ text }: { text: string }) {
  const parts = text.split(/\\\((.+?)\\\)/g); // odd positions are the maths
  return <>{parts.map((part, i) => (i % 2 ? <Tex key={i} source={part} /> : <Fragment key={i}>{part}</Fragment>))}</>;
}
