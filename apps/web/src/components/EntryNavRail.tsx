import type { Project } from '../types';
// Lovart-style left navigation rail for the entry view.
//
// Renders a narrow icon-only column. The first slot is the brand logo,
// followed by the primary destinations users expect to keep in reach:
// New project, home, projects, brand kit, automations, plugins,
// and integrations. Footer controls are reserved for lower-frequency
// support affordances such as the help launcher.
// Language switching and other account-scoped controls live behind the
// floating settings cog in the top-right corner of the main content.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EntryHelpMenu } from './EntryHelpMenu';
import { Icon } from './Icon';
import { useT } from '../i18n';
import { LIBRARY_UI_VISIBLE } from '../features/libraryUi';

export type EntryView =
  | 'home'
  | 'onboarding'
  | 'projects'
  | 'tasks'
  | 'plugins'
  | 'design-systems'
  | 'library'
  | 'brands'
  | 'integrations';

interface Props {
  view: EntryView;
  onViewChange: (view: EntryView) => void;
  onNewProject: () => void;
  newProjectDisabled?: boolean;
  /** When false the rail is collapsed (hidden off-canvas) on the entry view. */
  open: boolean;
  /** Collapse the rail — called after a destination is chosen or the user dismisses it. */
  onClose: () => void;
  projects?: Project[];
  onOpenProject?: (id: string) => void;
  onOpenSettings?: () => void;
  onDeleteProject?: (id: string) => Promise<boolean | void> | boolean | void;
  onRenameProject?: (id: string, name: string) => void;
}

interface NavButtonProps {
  active?: boolean;
  ariaLabel: string;
  tooltip: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  testId?: string;
  children: ReactNode;
}

function NavButton({ active, ariaLabel, tooltip, label, onClick, disabled, testId, children }: NavButtonProps) {
  return (
    <button
      type="button"
      className={`entry-nav-rail__btn${active ? ' is-active' : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-current={active ? 'page' : undefined}
      data-tooltip={tooltip}
      {...(testId ? { 'data-testid': testId } : {})}
    >
      {children}
      <span className="entry-nav-rail__btn-label">{label}</span>
    </button>
  );
}

export function EntryNavRail({
  view,
  onViewChange,
  onNewProject,
  newProjectDisabled = false,
  open,
  onClose,
  projects,
  onOpenProject,
  onOpenSettings,
  onDeleteProject,
  onRenameProject,
}: Props) {
  const t = useT();
  const PINNED_KEY = 'open-design:pinned-projects';
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PINNED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const togglePin = (id: string) => {
    setPinnedIds((current) => {
      const next = current.includes(id)
        ? current.filter((existing) => existing !== id)
        : [...current, id];
      try {
        localStorage.setItem(PINNED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };
  const pinnedProjects = (projects ?? []).filter((p) => pinnedIds.includes(p.id));
  const recentProjects = (projects ?? [])
    .filter((p) => !pinnedIds.includes(p.id))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  
  const brandLabel = t('app.brand');
  const homeLabel = t('entry.navHome');
  const isHome = view === 'home';

  

  // Once opened the rail stays docked (Manus-style); navigating between
  // destinations no longer collapses it.
  const selectView = (next: EntryView) => {
    onViewChange(next);
  };
  

  // While collapsed the rail is visually hidden but its logo + nav buttons
  // stay mounted. Mark the whole rail `inert` so those controls leave the
  // keyboard tab order and pointer flow entirely — otherwise a fresh Tab on
  // the home screen would land on invisible rail controls before the visible
  // toggle/hero. `inert` is set imperatively to stay compatible across React
  // versions whose JSX types don't yet declare the attribute.
  const railRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const node = railRef.current;
    if (!node) return;
    if (open) {
      node.removeAttribute('inert');
    } else {
      node.setAttribute('inert', '');
    }
  }, [open]);

  return (
    <nav
      ref={railRef}
      className={`entry-nav-rail${open ? ' is-open' : ''}`}
      aria-label="Primary"
      aria-hidden={open ? undefined : true}
    >
      <div className="entry-nav-rail__group">
        <div className="entry-nav-rail__brand">
          <button
            type="button"
            className="entry-nav-rail__logo"
            onClick={() => selectView('home')}
            aria-label={brandLabel}
            data-testid="entry-nav-logo"
            style={{
              backgroundImage: "url('/logo.png')",
              backgroundSize: '22px 22px',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'center',
            }}
          >

          </button>
          <button
            type="button"
            className="entry-nav-rail__collapse"
            onClick={onClose}
            aria-label={t('entry.navCollapse')}
            title={t('entry.navCollapse')}
            data-testid="entry-nav-collapse"
          >
            <Icon name="panel-left" size={20} />
          </button>
        </div>
        <div className="entry-nav-rail__logo-divider" role="separator" aria-hidden="true" />
        <NavButton
          ariaLabel={t('entry.navNewProject')}
          tooltip={t('entry.navNewProject')}
          label="New"
          onClick={onNewProject}
          disabled={newProjectDisabled}
          testId="entry-nav-new-project"
        >
          <Icon name="plus" size={18} />
        </NavButton>
        <NavButton
          active={isHome}
          ariaLabel={homeLabel}
          tooltip={homeLabel}
          label="Home"
          onClick={() => selectView('home')}
          testId="entry-nav-home"
        >
          <Icon name="home" size={18} />
        </NavButton>
        <NavButton
          active={view === 'projects'}
          ariaLabel={t('entry.navProjects')}
          tooltip={t('entry.navProjects')}
          label="Projects"
          onClick={() => selectView('projects')}
          testId="entry-nav-projects"
        >
          <Icon name="folder" size={18} />
        </NavButton>
        <NavButton
          active={view === 'design-systems'}
          ariaLabel={t('entry.navDesignSystems')}
          tooltip={t('entry.navDesignSystems')}
          label="Design"
          onClick={() => selectView('design-systems')}
          testId="entry-nav-design-systems"
        >
          <Icon name="palette" size={18} />
        </NavButton>
        {LIBRARY_UI_VISIBLE ? (
          <NavButton
            active={view === 'library'}
            ariaLabel="Library"
            tooltip="Library"
            label="Library"
            onClick={() => selectView('library')}
            testId="entry-nav-library"
          >
            <Icon name="layers-filled" size={18} />
          </NavButton>
        ) : null}
        <NavButton
          active={view === 'tasks'}
          ariaLabel={t('entry.navTasks')}
          tooltip={t('entry.navTasks')}
          label="Tasks"
          onClick={() => selectView('tasks')}
          testId="entry-nav-tasks"
        >
          <Icon name="kanban" size={18} />
        </NavButton>
        <NavButton
          active={view === 'plugins'}
          ariaLabel={t('entry.navPlugins')}
          tooltip={t('entry.navPlugins')}
          label="Plugins"
          onClick={() => selectView('plugins')}
          testId="entry-nav-plugins"
        >
          <Icon name="grid" size={18} />
        </NavButton>
        <NavButton
          active={view === 'integrations'}
          ariaLabel={t('entry.navIntegrations')}
          tooltip={t('entry.navIntegrations')}
          label="Connect"
          onClick={() => selectView('integrations')}
          testId="entry-nav-integrations"
        >
          <Icon name="link" size={18} />
        </NavButton>
         {pinnedProjects.length > 0 ? (
          <div className="entry-nav-rail__recent">
            <div className="entry-nav-rail__recent-heading">Pinned</div>
            {pinnedProjects.map((project) => (
               <div key={project.id} className="entry-nav-rail__recent-row">
                <button
                  type="button"
                  className="entry-nav-rail__recent-item"
                  onClick={() => onOpenProject?.(project.id)}
                  title={project.name}
                >
                  {project.name}
                </button>
                <div className="entry-nav-rail__menu-anchor">
                  <button
                    type="button"
                    className="entry-nav-rail__pin-btn"
                    onClick={() => setOpenMenuId((current) => current === project.id ? null : project.id)}
                    aria-label="More options"
                    title="More options"
                  >
                    ⋯
                  </button>
                  {openMenuId === project.id ? (
                    <div className="entry-nav-rail__menu">
                      <button type="button" onClick={() => { togglePin(project.id); setOpenMenuId(null); }}>
                        {pinnedIds.includes(project.id) ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          const nextName = window.prompt('Rename project', project.name);
                          if (nextName && nextName.trim() && nextName.trim() !== project.name) {
                            onRenameProject?.(project.id, nextName.trim());
                          }
                        }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          setOpenMenuId(null);
                          if (window.confirm(`Delete "${project.name}"? This cannot be undone.`)) {
                            void onDeleteProject?.(project.id);
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {recentProjects.length > 0 ? (
          <div className="entry-nav-rail__recent">
            <div className="entry-nav-rail__recent-heading">Recent</div>
            {recentProjects.map((project) => (
              <div key={project.id} className="entry-nav-rail__recent-row">
                <button
                  type="button"
                  className="entry-nav-rail__recent-item"
                  onClick={() => onOpenProject?.(project.id)}
                  title={project.name}
                >
                  {project.name}
                </button>
                <div className="entry-nav-rail__menu-anchor">
                  <button
                    type="button"
                    className="entry-nav-rail__pin-btn"
                    onClick={() => setOpenMenuId((current) => current === project.id ? null : project.id)}
                    aria-label="More options"
                    title="More options"
                  >
                    ⋯
                  </button>
                  {openMenuId === project.id ? (
                    <div className="entry-nav-rail__menu">
                      <button type="button" onClick={() => { togglePin(project.id); setOpenMenuId(null); }}>
                        {pinnedIds.includes(project.id) ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          const nextName = window.prompt('Rename project', project.name);
                          if (nextName && nextName.trim() && nextName.trim() !== project.name) {
                            onRenameProject?.(project.id, nextName.trim());
                          }
                        }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          setOpenMenuId(null);
                          if (window.confirm(`Delete "${project.name}"? This cannot be undone.`)) {
                            void onDeleteProject?.(project.id);
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : null}

      </div>
      <div className="entry-nav-rail__footer">
        <div className="entry-nav-rail__divider" role="separator" />
        <EntryHelpMenu />
        {onOpenSettings ? (
          <button
            type="button"
            className="entry-nav-rail__btn"
            onClick={() => onOpenSettings()}
            aria-label="Settings"
            data-tooltip="Settings"
          >
            <Icon name="settings" size={16} />
            <span className="entry-nav-rail__btn-label">Settings</span>
          </button>
        ) : null}
      </div>
    </nav>
  );
}
