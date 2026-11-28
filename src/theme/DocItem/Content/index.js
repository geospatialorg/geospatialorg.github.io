import React from 'react';
import clsx from 'clsx';
import {ThemeClassNames} from '@docusaurus/theme-common';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import Heading from '@theme/Heading';
import MDXContent from '@theme/MDXContent';
import PageMarkdownActions from '@site/src/components/PageMarkdownActions';

function useSyntheticTitle() {
  const {metadata, frontMatter, contentTitle} = useDoc();
  const shouldRender =
    !frontMatter.hide_title && typeof contentTitle === 'undefined';
  if (!shouldRender) {
    return null;
  }
  return metadata.title;
}

export default function DocItemContent({children}) {
  const {metadata} = useDoc();
  const syntheticTitle = useSyntheticTitle();
  return (
    <div className={clsx(ThemeClassNames.docs.docMarkdown, 'markdown')}>
      {syntheticTitle ? (
        <header
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <Heading as="h1" style={{marginBottom: '0.5rem', flex: '1 1 260px'}}>
            {syntheticTitle}
          </Heading>
          <PageMarkdownActions title={metadata?.title} />
        </header>
      ) : (
        <div
          style={{
            float: 'inline-end',
            marginInlineStart: '1rem',
            marginBlockStart: '0.25rem',
            marginBlockEnd: '0.5rem',
          }}
        >
          <PageMarkdownActions title={metadata?.title} />
        </div>
      )}
      <MDXContent>{children}</MDXContent>
    </div>
  );
}
