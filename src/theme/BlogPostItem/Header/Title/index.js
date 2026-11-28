import React from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useBlogPost} from '@docusaurus/plugin-content-blog/client';
import PageMarkdownActions from '@site/src/components/PageMarkdownActions';

export default function BlogPostItemHeaderTitle({className}) {
  const {metadata, isBlogPostPage} = useBlogPost();
  const {permalink, title} = metadata;
  const TitleHeading = isBlogPostPage ? 'h1' : 'h2';

  if (!isBlogPostPage) {
    return (
      <TitleHeading
        className={clsx(className)}
        style={{fontSize: '2rem', marginBottom: '0.5rem'}}
      >
        <Link to={permalink}>{title}</Link>
      </TitleHeading>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '1rem',
        flexWrap: 'wrap',
        marginBottom: '0.5rem',
      }}
    >
      <TitleHeading
        className={clsx(className)}
        style={{fontSize: '2.5rem', marginBottom: 0, flex: '1 1 280px'}}
      >
        {title}
      </TitleHeading>
      <div style={{marginTop: '0.35rem'}}>
        <PageMarkdownActions title={title} />
      </div>
    </div>
  );
}
