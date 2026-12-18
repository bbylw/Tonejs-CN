import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { engine } from '../audio/engine';
import { playOverture } from '../audio/motifs';
import { useEngine } from '../hooks/useEngine';
import { CloseIcon, MenuIcon, WaveMark } from './icons';

const NAV_ITEMS = [
  { id: 'top', label: '序曲' },
  { id: 'keys', label: '琴键' },
  { id: 'rhythm', label: '节奏' },
  { id: 'sculpt', label: '声音雕塑' },
  { id: 'docs', label: '手册' },
];

function AudioPill({ full = false }: { full?: boolean }) {
  const snapshot = useEngine();
  const { status } = snapshot;

  const labels = {
    idle: '启动声音',
    running: '声音开启',
    muted: '已静音',
    error: '音频不可用',
  } as const;

  const ariaLabels = {
    idle: '启动声音',
    running: '声音开启，点击静音',
    muted: '已静音，点击恢复声音',
    error: '音频不可用，点击重试',
  } as const;

  const titles = {
    idle: '点击启动浏览器音频引擎',
    running: '点击静音',
    muted: '点击恢复声音',
    error: snapshot.error ?? '音频启动失败，点击重试',
  } as const;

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
      aria-label={ariaLabels[status]}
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
  const [scrolled, setScrolled] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  // 切回桌面布局时关闭已经打开的抽屉
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 981px)');
    const handleChange = () => {
      if (desktop.matches) {
        const dialog = dialogRef.current;
        if (dialog?.open) dialog.close();
      }
    };
    desktop.addEventListener('change', handleChange);
    return () => desktop.removeEventListener('change', handleChange);
  }, []);

  const openMenu = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setMenuOpen(true);
    // 把初始焦点放在关闭按钮上，后续焦点由原生 dialog 自动约束
    closeButtonRef.current?.focus();
  };

  const closeMenu = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
  };

  const toggleMenu = () => {
    if (dialogRef.current?.open) closeMenu();
    else openMenu();
  };

  const handleDialogClick = (event: ReactMouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) closeMenu();
  };

  return (
    <>
      <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="container header-inner">
          <a className="brand" href="#top" aria-label="Tone.js，回到顶部">
            <WaveMark className="brand-mark" />
            <span className="brand-word">Tone.js</span>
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
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? '关闭导航菜单' : '打开导航菜单'}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={toggleMenu}
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>
      </header>

      <dialog
        ref={dialogRef}
        id="mobile-menu"
        className="mobile-menu"
        aria-label="导航菜单"
        onClick={handleDialogClick}
        onClose={() => setMenuOpen(false)}
      >
        <div className="mobile-menu-inner">
          <div className="mobile-menu-top">
            <a className="brand" href="#top" aria-label="Tone.js，回到顶部" onClick={closeMenu}>
              <WaveMark className="brand-mark" />
              <span className="brand-word">Tone.js</span>
            </a>
            <button
              ref={closeButtonRef}
              type="button"
              className="mobile-menu-close"
              aria-label="关闭导航菜单"
              onClick={closeMenu}
            >
              <CloseIcon />
            </button>
          </div>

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
        </div>
      </dialog>
    </>
  );
}
