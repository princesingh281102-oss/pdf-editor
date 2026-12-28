import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AboutPanel } from './AboutPanel';
import { DropZone } from './DropZone';
import { HeaderBar } from './HeaderBar';

describe('Subtle About triggers and shared AboutPanel', () => {
  it('places the subtle 16px/44px info button in a fixed bottom-right corner on DropZone without a footer', () => {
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
    expect(html).toContain('fixed right-3 bottom-3');
    expect(html).toContain('aria-label="About and source code"');
    expect(html).toContain('title="About and source code"');
    expect(html).toContain('min-h-11 min-w-11');
    expect(html).toContain('h-4 w-4');
    expect(html).toContain('border-0 bg-transparent');
    expect(html).toContain('text-[#2B2A6F]/35');
    expect(html).toContain('hover:text-[#2B2A6F]/80');
    expect(html).toContain('focus-visible:text-[#2B2A6F]/80');
    expect(html).toContain('outline-none');
    expect(html).toContain('focus-visible:outline-2');
    expect(html).toContain('About and source code');
  });

  it('renders shared AboutPanel opening upward when placement="top" for bottom-corner usage', () => {
    const html = renderToStaticMarkup(
      createElement(AboutPanel, {
        id: 'test-about',
        onClose: vi.fn(),
        placement: 'top',
      })
    );

    expect(html).toContain('bottom-full mb-2');
    expect(html).toContain('KagazPDF');
    expect(html).toContain('Free and open source (AGPL-3.0)');
    expect(html).toContain('href="https://github.com/princesingh281102-oss/pdf-editor"');
    expect(html).toContain('Source code');
    expect(html).toContain('Third-party licenses');
    expect(html).toContain('THIRD-PARTY-LICENSES');
    expect(html).toContain('outline-none');
    expect(html).toContain('focus-visible:');
  });

  it('keeps viewer HeaderBar About button with equally subtle borderless low-contrast styling', () => {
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
    expect(html).toContain('border-0 bg-transparent');
    expect(html).toContain('dark:text-[#E2E1F7]/35');
    expect(html).toContain('dark:hover:text-[#E2E1F7]/80');
    expect(html).toContain('dark:focus-visible:text-[#E2E1F7]/80');
  });
});
