import type { Metadata, Viewport } from 'next';
import '../globals.css';

/**
 * `/admin/*` 전용 루트 레이아웃 — 공개 페이지(`app/[lang]/layout.tsx`)와 완전히 분리한다.
 * 사이트 헤더·푸터·GA4·카카오 SDK 를 싣지 않고, 검색엔진 색인도 막는다(noindex, nofollow).
 */
export const metadata: Metadata = {
  title: { default: '사연 관리', template: '%s · Less Regret' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#FDFBF7',
  width: 'device-width',
  initialScale: 1,
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600&family=Noto+Serif+KR:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-paper text-ink min-h-screen antialiased selection:bg-accentGold/30">
        {children}
      </body>
    </html>
  );
}
