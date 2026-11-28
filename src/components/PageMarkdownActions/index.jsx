import React, { useId, useRef, useEffect } from 'react';
import { useLocation } from '@docusaurus/router';
import { usePluginData } from '@docusaurus/useGlobalData';
import {
  convertElementToMarkdown,
  convertSectionToMarkdown,
} from '@site/src/utils/htmlToMarkdown';
import styles from './styles.module.css';

const SITE_URL = 'https://geo-spatial.org';
const timers = new WeakMap();
let lastAnnouncedMessage = '';

function legacyCopy(text) {
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
  }
}

function reportCopyResult(button, ok) {
  if (!button) return;
  const tip = button.nextElementSibling;
  clearTimeout(timers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');

  let message = ok ? 'Copied' : 'Copy failed';
  if (message === lastAnnouncedMessage) {
    message += '\u00A0';
  }
  lastAnnouncedMessage = message;

  if (tip) {
    tip.textContent = '';
  }
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  if (tip) {
    requestAnimationFrame(() => {
      tip.textContent = message;
    });
  }

  timers.set(
    button,
    setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip) {
        tip.textContent = '';
      }
    }, 2000)
  );
}

async function writeClipboardWithFeedback(button, text) {
  if (!text) return;
  try {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (!legacyCopy(text)) {
        throw new Error('Copy failed');
      }
    }
    reportCopyResult(button, true);
  } catch {
    reportCopyResult(button, false);
  }
}

function normalizePath(pathname) {
  if (!pathname) return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

function findArticleContainer(triggerEl) {
  if (typeof document === 'undefined') return null;
  const closestArticle = triggerEl?.closest('article');
  if (closestArticle) {
    return closestArticle.querySelector('.markdown') || closestArticle;
  }
  return (
    document.querySelector('article .markdown') ||
    document.querySelector('article') ||
    document.querySelector('main .markdown') ||
    document.querySelector('main')
  );
}

export default function PageMarkdownActions({ title }) {
  const rawId = useId();
  const panelId = `llm-actions-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const copyBtnRef = useRef(null);
  const toggleBtnRef = useRef(null);
  const panelRef = useRef(null);
  const location = useLocation();

  let markdownByRoute = {};
  try {
    const pluginData = usePluginData('docusaurus-plugin-llm-markdown');
    if (pluginData?.markdownByRoute) {
      markdownByRoute = pluginData.markdownByRoute;
    }
  } catch {
    // Fallback to DOM serialization if plugin data is unavailable
  }

  const normalizedRoute = normalizePath(location.pathname);
  const prebuiltEntry = markdownByRoute[normalizedRoute];
  const canonicalUrl = `${SITE_URL}${normalizedRoute === '/' ? '' : normalizedRoute}`;
  const aiPrompt = `Read ${canonicalUrl} so I can ask questions about it.`;
  const chatGptUrl = `https://chatgpt.com/?hints=search&q=${encodeURIComponent(aiPrompt)}`;
  const claudeUrl = `https://claude.ai/new?q=${encodeURIComponent(aiPrompt)}`;
  const perplexityUrl = `https://www.perplexity.ai/search/new?q=${encodeURIComponent(aiPrompt)}`;

  const getPageMarkdown = () => {
    if (prebuiltEntry?.markdown && !prebuiltEntry.hasCustomJsx) {
      return prebuiltEntry.markdown;
    }
    const container = findArticleContainer(copyBtnRef.current);
    const domMd = convertElementToMarkdown(container, {
      title: title || prebuiltEntry?.title,
    });
    return domMd || prebuiltEntry?.markdown || '';
  };

  useEffect(() => {
    // Conditionally load popover polyfill only if native Popover API is missing
    if (
      typeof window !== 'undefined' &&
      typeof HTMLElement !== 'undefined' &&
      !Object.hasOwn(HTMLElement.prototype, 'popover') &&
      !document.getElementById('oddbird-popover-polyfill')
    ) {
      const script = document.createElement('script');
      script.id = 'oddbird-popover-polyfill';
      script.type = 'module';
      script.src = 'https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js';
      document.head.appendChild(script);
    }
  }, []);

  useEffect(() => {
    const panel = panelRef.current;
    const trigger = toggleBtnRef.current;
    if (!panel || !trigger) return;

    const positionFallback = () => {
      if (typeof CSS !== 'undefined' && CSS.supports('position-area: block-end')) {
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const panelWidth = panel.offsetWidth || 260;
      const panelHeight = panel.offsetHeight || 280;
      const margin = 8;

      let left = rect.right - panelWidth;
      if (left < margin) left = margin;
      if (left + panelWidth > window.innerWidth - margin) {
        left = window.innerWidth - panelWidth - margin;
      }

      let top = rect.bottom + 6;
      if (top + panelHeight > window.innerHeight - margin && rect.top - panelHeight - 6 > margin) {
        top = rect.top - panelHeight - 6;
      }

      panel.style.left = `${Math.round(left)}px`;
      panel.style.top = `${Math.round(top)}px`;
    };

    const onToggle = (event) => {
      const isOpen =
        event.newState === 'open' || panel.matches(':popover-open, .\\:popover-open');
      trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      if (isOpen) {
        positionFallback();
      }
    };

    panel.addEventListener('toggle', onToggle);
    window.addEventListener('resize', positionFallback);
    return () => {
      panel.removeEventListener('toggle', onToggle);
      window.removeEventListener('resize', positionFallback);
    };
  }, []);

  const closePopover = () => {
    const panel = panelRef.current;
    if (panel && typeof panel.hidePopover === 'function') {
      try {
        panel.hidePopover();
      } catch {
        // Ignore if already closed
      }
    }
  };

  const handleCopyPage = async () => {
    const md = getPageMarkdown();
    closePopover();
    await writeClipboardWithFeedback(copyBtnRef.current, md);
  };

  const handleViewMarkdown = () => {
    const md = getPageMarkdown();
    closePopover();
    if (!md) return;
    const blob = new Blob([md], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  return (
    <div className={styles.wrapper} data-llm-ignore="true">
      <div className={styles.splitGroup}>
        <span className={styles.copyContext}>
          <button
            ref={copyBtnRef}
            type="button"
            className={styles.copyMainBtn}
            onClick={handleCopyPage}
          >
            <span className={styles.iconSlot} aria-hidden="true">
              <svg
                className={styles.iconCopy}
                viewBox="0 0 16 16"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="5.5" y="5.5" width="8.5" height="8.5" rx="1.75" />
                <path d="M10.5 5.5V3.75A1.75 1.75 0 0 0 8.75 2h-5A1.75 1.75 0 0 0 2 3.75v5a1.75 1.75 0 0 0 1.75 1.75H5.5" />
              </svg>
              <svg
                className={styles.iconCheck}
                viewBox="0 0 16 16"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 8.5l3.2 3.2L13 4.8" />
              </svg>
            </span>
            <span>Copy</span>
          </button>
          <span className={styles.tip} role="status"></span>
        </span>

        <button
          ref={toggleBtnRef}
          type="button"
          className={styles.chevronBtn}
          aria-label="More page actions for LLMs"
          aria-expanded="false"
          {...{ popovertarget: panelId }}
        >
          <svg
            className={styles.chevronIcon}
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 6l4 4 4-4" />
          </svg>
        </button>

        <div
          ref={panelRef}
          id={panelId}
          className={`${styles.panel} ${styles.anchoredOverlay}`}
          {...{ popover: 'auto' }}
        >
          <button
            type="button"
            className={styles.actionItem}
            onClick={handleCopyPage}
          >
            <span className={styles.itemIcon} aria-hidden="true">
              <svg
                viewBox="0 0 16 16"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="5.5" y="5.5" width="8.5" height="8.5" rx="1.75" />
                <path d="M10.5 5.5V3.75A1.75 1.75 0 0 0 8.75 2h-5A1.75 1.75 0 0 0 2 3.75v5a1.75 1.75 0 0 0 1.75 1.75H5.5" />
              </svg>
            </span>
            <span className={styles.itemBody}>
              <span className={styles.itemTitle}>Copy page</span>
              <span className={styles.itemDesc}>Copy page as Markdown for LLMs</span>
            </span>
          </button>

          <button
            type="button"
            className={styles.actionItem}
            onClick={handleViewMarkdown}
          >
            <span className={styles.itemIcon} aria-hidden="true">
              <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
                <path d="M1.5 2.75A1.25 1.25 0 0 1 2.75 1.5h10.5a1.25 1.25 0 0 1 1.25 1.25v10.5a1.25 1.25 0 0 1-1.25 1.25H2.75a1.25 1.25 0 0 1-1.25-1.25V2.75zm2.25 2.5v5.5h1.5V7.3l1.4 1.85 1.4-1.85v3.45h1.5v-5.5h-1.5L6.65 7.2 5.25 5.25h-1.5zm7.5 0v2.75H9.75l2.25 2.75 2.25-2.75h-1.5V5.25h-1.5z" />
              </svg>
            </span>
            <span className={styles.itemBody}>
              <span className={styles.itemTitle}>
                View as Markdown
                <span className={styles.extArrow} aria-hidden="true">↗</span>
              </span>
              <span className={styles.itemDesc}>View this page as plain text</span>
            </span>
          </button>

          <hr className={styles.separator} />

          <a
            href={chatGptUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.actionItem}
            onClick={closePopover}
          >
            <span className={styles.itemIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
              </svg>
            </span>
            <span className={styles.itemBody}>
              <span className={styles.itemTitle}>
                Open in ChatGPT
                <span className={styles.extArrow} aria-hidden="true">↗</span>
              </span>
              <span className={styles.itemDesc}>Ask ChatGPT about this page</span>
            </span>
          </a>

          <a
            href={claudeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.actionItem}
            onClick={closePopover}
          >
            <span className={styles.itemIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M11.2 2h1.6l.65 7.05 4.55-5.4 1.15 1.15-5.4 4.55L20.8 10v1.6l-7.05.65 5.4 4.55-1.15 1.15-4.55-5.4L12.8 19.6h-1.6l-.65-7.05-4.55 5.4-1.15-1.15 5.4-4.55L3.2 11.6V10l7.05-.65-5.4-4.55 1.15-1.15 4.55 5.4L11.2 2z" />
              </svg>
            </span>
            <span className={styles.itemBody}>
              <span className={styles.itemTitle}>
                Open in Claude
                <span className={styles.extArrow} aria-hidden="true">↗</span>
              </span>
              <span className={styles.itemDesc}>Ask Claude about this page</span>
            </span>
          </a>

          <a
            href={perplexityUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.actionItem}
            onClick={closePopover}
          >
            <span className={styles.itemIcon} aria-hidden="true">
              <svg
                viewBox="0 0 16 16"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 1.5v13M3 3l10 10M13 3L3 13M3 8h10" />
              </svg>
            </span>
            <span className={styles.itemBody}>
              <span className={styles.itemTitle}>
                Open in Perplexity
                <span className={styles.extArrow} aria-hidden="true">↗</span>
              </span>
              <span className={styles.itemDesc}>Ask Perplexity about this page</span>
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * Subtle section-level copy button placed inside h2 / h3 headings so users can copy
 * just a single section as Markdown for LLMs.
 */
export function SectionCopyButton({ headingId, headingLabel }) {
  const btnRef = useRef(null);

  const handleCopySection = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const btn = btnRef.current;
    const headingEl =
      btn?.closest('h2, h3, h4') || (headingId ? document.getElementById(headingId) : null);
    if (!headingEl) return;
    const sectionMd = convertSectionToMarkdown(headingEl);
    await writeClipboardWithFeedback(btn, sectionMd);
  };

  return (
    <span className={styles.sectionCopyWrap} data-llm-ignore="true">
      <button
        ref={btnRef}
        type="button"
        className={styles.sectionCopyBtn}
        aria-label={`Copy section "${headingLabel || headingId}" as Markdown`}
        title="Copy section as Markdown for LLMs"
        onClick={handleCopySection}
      >
        <span className={styles.iconSlot} aria-hidden="true">
          <svg
            className={styles.iconCopy}
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="5.5" y="5.5" width="8.5" height="8.5" rx="1.75" />
            <path d="M10.5 5.5V3.75A1.75 1.75 0 0 0 8.75 2h-5A1.75 1.75 0 0 0 2 3.75v5a1.75 1.75 0 0 0 1.75 1.75H5.5" />
          </svg>
          <svg
            className={styles.iconCheck}
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 8.5l3.2 3.2L13 4.8" />
          </svg>
        </span>
      </button>
      <span className={styles.tip} role="status"></span>
    </span>
  );
}
