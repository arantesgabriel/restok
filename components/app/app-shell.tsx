"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { RestokTheme } from "@/components/ui/theme";
import { CircleAlert, ChevronRight } from "lucide-react";
import { HouseSwitcher } from "./house-switcher";
import { Navigation, type AppScreen } from "./navigation";
import { RestokIcon } from "@/components/ui/brand-mark";
import { MobileNavigation } from "./mobile-navigation";
import styles from "./app-shell.module.css";

type AppShellProps = {
  screen: AppScreen;
  onChange: (screen: AppScreen) => void;
  houseName?: string;
  onHouseOpen?: () => void;
  purchaseHouseSwitcher?: ReactNode;
  profile: ReactNode;
  accountInitials?: string;
  onProfileOpen?: () => void;
  feedback?: ReactNode;
  notices: ReactNode;
  noticeTitle?: string;
  noticeUrgent?: boolean;
  children: ReactNode;
  context?: ReactNode;
  contextLayout?: "responsive" | "desktop-only";
  dock?: ReactNode;
  overlays: ReactNode;
  keyboardOpen: boolean;
  householdLoading?: "loading" | "arrived";
};

export function AppShell({
  screen,
  onChange,
  houseName,
  onHouseOpen,
  purchaseHouseSwitcher,
  profile,
  accountInitials,
  onProfileOpen,
  feedback,
  notices,
  noticeTitle,
  noticeUrgent = false,
  children,
  context,
  contextLayout = "responsive",
  dock,
  overlays,
  keyboardOpen,
  householdLoading,
}: AppShellProps) {
  const hasContext = context !== undefined && context !== null && context !== false;
  const hasDock = Boolean(dock);
  const mainRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const hasFooter = !keyboardOpen || hasDock;
  const people = screen === "people";
  const catalog = screen === "home";
  const history = screen === "history";
  const purchase = screen === "shop" && Boolean(purchaseHouseSwitcher);
  useEffect(() => {
    const element = footerRef.current;
    if (!hasFooter || !element) {
      mainRef.current?.style.setProperty("--shell-measured-footer-height", "0px");
      return;
    }
    const measure = () => {
      const height = element.getBoundingClientRect().height;
      if (height > 0) mainRef.current?.style.setProperty("--shell-measured-footer-height", `${height}px`);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [hasFooter, hasDock, keyboardOpen]);

  return (
    <RestokTheme className={styles.shell}>
      <a
        href="#restok-main"
        className={styles.skip}
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("restok-main")?.focus();
        }}
      >
        Ir para o conteúdo
      </a>
      <div className={styles.frame} data-household-loading={householdLoading} data-purchase-shell={purchase || undefined} data-catalog-shell={catalog || undefined} data-history-shell={history || undefined} data-people-shell={people || undefined}>
        <aside data-app-sidebar className={styles.sidebar}>
          <div className={styles.globalTop} data-has-house={Boolean(houseName && onHouseOpen) || undefined}>
            <span data-restok-sidebar-mark className={styles.sidebarMark}><RestokIcon /></span>
            {(purchase || catalog || history || people) && purchaseHouseSwitcher ? purchaseHouseSwitcher : houseName && onHouseOpen ? <HouseSwitcher name={houseName} onOpen={onHouseOpen} /> : null}
          </div>
          <div className={styles.sidebarNavigation}>
            <p className={styles.navLabel}>Principal</p>
            <Navigation screen={screen} onChange={onChange} desktop />
          </div>
          <div data-global-controls className={styles.globalFooter}>
            {noticeTitle ? <details key={noticeTitle} data-global-notice className={styles.notice} open={noticeUrgent}
              onKeyDown={event => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}>
              <summary aria-label={noticeTitle} title={noticeTitle}>
                <CircleAlert size={18} aria-hidden="true" />
                <span role="status" className={styles.noticeCaption}>{noticeTitle}</span>
              </summary>
              <div data-global-notice-panel className={styles.noticePanel}>{notices}</div>
            </details> : null}
            <div className={styles.accountActions}>
              {profile}
            </div>
          </div>
        </aside>
        <div className={styles.body}>
        <header data-app-topbar className={styles.topbar}>
          <div className={styles.breadcrumb}><span>{houseName ?? "Casa"}</span><ChevronRight size={14}/><strong>{{shop:"Compra",home:"Casa",history:"Histórico",people:"Casas e pessoas"}[screen]}</strong></div>
          {onProfileOpen ? <button type="button" aria-label="Editar perfil na barra superior" className={styles.topbarProfile} onClick={onProfileOpen}><span className={styles.avatar}>{accountInitials}</span></button> : null}
        </header>
        <main
          ref={mainRef}
          id="restok-main"
          data-app-main
          data-dialog-return-focus
          data-has-dock={Boolean(dock)}
          tabIndex={-1}
          className={styles.main}
        >
          <div
            className={styles.workspace}
            data-has-context={hasContext ? "true" : undefined}
            data-context-layout={hasContext && contextLayout === "desktop-only" ? "desktop-only" : undefined}
          >
            <div key={screen} data-app-work className={styles.content}>
              {feedback}
              {children}
            </div>
            {hasContext ? (
              <aside data-app-context className={styles.context} aria-label="Contexto da tela">
                {context}
              </aside>
            ) : null}
          </div>
        </main>
        </div>
      </div>
      {hasFooter ? <div ref={footerRef} data-mobile-footer data-purchase-footer={purchase || undefined} data-catalog-footer={catalog || undefined} data-history-footer={history || undefined} data-people-footer={people || undefined} className={styles.mobileFooter}>
        {!keyboardOpen ? <div className={styles.navigation}>{purchase || catalog || history || people ? <Navigation screen={screen} onChange={onChange} /> : <MobileNavigation screen={screen} onChange={onChange} />}</div> : null}
        {dock ? <div data-shopping-dock className={styles.dock}>{dock}</div> : null}
      </div> : null}
      {overlays}
    </RestokTheme>
  );
}
