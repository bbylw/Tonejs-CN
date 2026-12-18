import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { engine } from '../audio/engine';
import { playOverture } from '../audio/motifs';
import { useEngine } from '../hooks/useEngine';
import { CloseIcon, MenuIcon, WaveMark } from './icons';

const NAV_ITEMS = [
  { id: 'top', label: '序曲' },
  { id: 'keys', label: '琴键' },
  { id: 'rhythm', label: '节奏' },
  { id: 'sculpt', label: '声音雕塑' },
  { id: 'docs', label: '中文手册' },
];

function AudioPill({ full = false }: { full?: boolean }) {
  const snapshot = useEngine();
  const { status } = snapshot;

  const labels: Record<typeof status, string> = {
    idle: '启动声音',
    running: '声音开启',
    muted: '已静音',
    error: '音频不可用',
  };
  const titles: Record<typeof status, string> = {
    idle: '点击启动浏览器音频引擎',
    running: '点击静音',
    muted: '点击恢复声音',
    error: snapshot.error ?? '音频启动失败，点击重试',
  };

  const handleClick = async () => {
    if (status === 'running') {
      engine.mute();
      return;
    }
    const shouldPlayChime = status !== 'muted';
    const okay = await engine.start();
    if (okay && shouldPlayChime) playOverture();
  };

  return (
    <button
      type="button"
      className={`audio-pill audio-pill--${status}${full ? ' audio-pill--full' : ''}`}
      onClick={handleClick}
      title={titles[status]}
      aria-label={status === 'running' ? '静音' : titles[status]}
    >
      <span className="audio-led" aria-hidden="true" />
      <span className="audio-pill-label">{labels[status]}</span>
      {full ? (
        <span className="audio-pill-hint">
          {status === 'running' ? '点击静音' : status === 'muted' ? '点击恢复' : ''}
        </span>
      ) : null}
    </button>
  );
}

export function Header() {
  const [activeSection, setActiveSection] = useState('top');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: '-38% 0px -55% 0px', threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const desktop = window.matchMedia('(min-width: 981px)');
    const handleResize = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    desktop.addEventListener('change', handleResize);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
      desktop.removeEventListener('change', handleResize);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <a
            className="brand"
            href="#top"
            aria-label="Tone.js 中文站，回到顶部"
            onClick={closeMenu}
          >
            <WaveMark className="brand-mark" />
            <span className="brand-word">Tone.js</span>
            <span className="brand-cn">中文站</span>
          </a>

          <nav className="desktop-nav" aria-label="主导航">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`nav-link${activeSection === item.id ? ' is-active' : ''}`}
                aria-current={activeSection === item.id ? 'location' : undefined}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="header-actions">
            <AudioPill />
            <button
              ref={menuButtonRef}
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? '关闭导航菜单' : '打开导航菜单'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen
        ? createPortal(
            <div id="mobile-menu" className="mobile-menu">
              <nav className="mobile-nav" aria-label="移动端导航">
                {NAV_ITEMS.map((item, index) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className={`mobile-nav-link${activeSection === item.id ? ' is-active' : ''}`}
                    onClick={closeMenu}
                  >
                    <span className="mobile-nav-index">{String(index + 1).padStart(2, '0')}</span>
                    <span>{item.label}</span>
                  </a>
                ))}
              </nav>
              <div className="mobile-menu-footer">
                <AudioPill full />
                <p>戴上耳机，或者把音量调低一点再开始。</p>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
