import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AboutPanel } from './AboutPanel';
import { DropZone } from './DropZone';
import { HeaderBar } from './HeaderBar';

describe('Upload info button and shared AboutPanel', () => {
  it('renders DropZone without a visible footer and with a 44px round info button beside ThemeToggle', () => {
    const html = renderToStaticMarkup(
      createElement(DropZone, {
        isLoading: false,
        error: null,
        theme: 'light',
        onToggleTheme: vi.fn(),
        onFileSelected: vi.fn(),
        onDismissError: vi.fn(),
      })
    );

    expect(html).not.toContain('<footer');
    expect(html).toContain('aria-label="About and source code"');
    expect(html).toContain('title="About and source code"');
    expect(html).toContain('rounded-full');
    expect(html).toContain('min-h-11 min-w-11');
    expect(html).toContain('About and source code');
  });

  it('renders shared AboutPanel with AGPL-3.0 notice, Source code link, THIRD-PARTY-LICENSES, and focus-visible styling', () => {
    const html = renderToStaticMarkup(
      createElement(AboutPanel, {
        id: 'test-about',
        onClose: vi.fn(),
      })
    );

    expect(html).toContain('KagazPDF');
    expect(html).toContain('Free and open source (AGPL-3.0)');
    expect(html).toContain('href="https://github.com/princesingh281102-oss/pdf-editor"');
    expect(html).toContain('Source code');
    expect(html).toContain('Third-party licenses');
    expect(html).toContain('THIRD-PARTY-LICENSES');
    expect(html).toContain('outline-none');
    expect(html).toContain('focus-visible:');
  });

  it('keeps viewer HeaderBar About button intact', () => {
    const html = renderToStaticMarkup(
      createElement(HeaderBar, {
        fileName: 'sample.pdf',
        currentPage: 1,
        totalPages: 2,
        theme: 'dark',
        isSidebarOpen: true,
        isExporting: false,
        onToggleTheme: vi.fn(),
        onToggleSidebar: vi.fn(),
        onOpenNewFile: vi.fn(),
        onDownload: vi.fn(),
      })
    );

    expect(html).toContain('aria-label="About KagazPDF"');
    expect(html).toContain('About');
  });
});
