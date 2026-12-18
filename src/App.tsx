import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { MapView } from './map/MapView';
import { GameProvider, useGame } from './game/store';
import { OBJECT_BY_ID } from './game/catalog';
import type { HallId, ObjectId } from './game/types';
import { ActionDock, HexMark, ObjectiveChip, TopBar } from './ui/Hud';
import { ObjectDrawer } from './ui/ObjectDrawer';
import { RackDrawer } from './ui/RackDrawer';
import { HallDrawer } from './ui/HallDrawer';
import { CoachBar, WelcomeOverlay } from './ui/Onboarding';
import type { PanelId } from './ui/uiUtils';
import { ContractsPanel } from './ui/panels/ContractsPanel';
import { FieldGuidePanel } from './ui/panels/FieldGuidePanel';
import { OperationsPanel } from './ui/panels/OperationsPanel';
import { StagePanel } from './ui/panels/StagePanel';
import { SettingsModal } from './ui/modals/SettingsModal';
import { CelebrationModal, LessonCard, Toasts } from './ui/modals/Overlays';
import './styles.css';
import './ui/drawer.css';

const FLOWS_KEY = 'oligarchy.flows.v1';

function readFlowsPreference(): boolean {
  try {
    return window.localStorage.getItem(FLOWS_KEY) === '1';
  } catch {
    return false;
  }
}

function GameRoot() {
  const {
    state,
    derived,
    selection,
    ready,
    welcomeOpen,
    resetNonce,
    selectObject,
    selectRack,
    clearSelection,
    togglePause,
    setSpeed,
  } = useGame();

  const [panel, setPanel] = useState<PanelId | null>(null);
  const [flows, setFlows] = useState<boolean>(() => readFlowsPreference());

  const toggleFlows = useCallback(() => setFlows((v) => !v), []);

  useEffect(() => {
    try {
      window.localStorage.setItem(FLOWS_KEY, flows ? '1' : '0');
    } catch {
      /* storage is optional for this UI preference */
    }
  }, [flows]);

  const openPanel = useCallback(
    (next: PanelId) => {
      setPanel(next);
      clearSelection();
    },
    [clearSelection],
  );

  const togglePanel = useCallback(
    (next: PanelId) => {
      setPanel((current) => (current === next ? null : next));
      clearSelection();
    },
    [clearSelection],
  );

  const closePanel = useCallback(() => setPanel(null), []);

  const handleSelectObject = useCallback(
    (id: ObjectId) => {
      setPanel(null);
      selectObject(id);
    },
    [selectObject],
  );

  const handleSelectRack = useCallback(
    (rackId: string) => {
      setPanel(null);
      selectRack(rackId);
    },
    [selectRack],
  );

  const handleBackgroundClick = useCallback(() => {
    clearSelection();
  }, [clearSelection]);

  // Map keyboard shortcuts: Esc closes, Space pauses, 1/2/3 set speed, F toggles flows.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editable =
        Boolean(target) &&
        (target!.tagName === 'INPUT' ||
          target!.tagName === 'TEXTAREA' ||
          target!.tagName === 'SELECT' ||
          target!.isContentEditable);
      // Space activates a focused button/link natively; never steal it from keyboard users.
      const onControl = Boolean(
        target && target.closest('button, a, summary, [role="button"], [role="tab"], [role="switch"], [role="slider"]'),
      );

      if (event.key === 'Escape') {
        if (editable) return;
        if (panel) {
          event.preventDefault();
          setPanel(null);
        } else if (selection) {
          event.preventDefault();
          clearSelection();
        }
        return;
      }

      if (editable || panel || welcomeOpen) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.code === 'Space' || event.key === ' ') {
        if (onControl) return;
        event.preventDefault();
        togglePause();
        return;
      }
      if (event.key === '1' || event.key === '2' || event.key === '3') {
        event.preventDefault();
        const speed = event.key === '1' ? 1 : event.key === '2' ? 2 : 4;
        setSpeed(speed);
        return;
      }
      if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        toggleFlows();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panel, selection, welcomeOpen, clearSelection, togglePause, setSpeed, toggleFlows]);

  if (!ready) {
    return (
      <div className="boot-screen" role="status" aria-live="polite">
        <div className="boot-card">
          <HexMark size={40} />
          <span className="boot-word">OLIGARCHY</span>
          <span className="boot-sub">Warming up the pilot hall…</span>
        </div>
      </div>
    );
  }

  let drawer: ReactNode = null;
  if (selection?.kind === 'rack') {
    drawer = <RackDrawer rackId={selection.rackId} onClose={clearSelection} onOpenPanel={openPanel} />;
  } else if (selection?.kind === 'object') {
    const def = OBJECT_BY_ID[selection.id];
    if (def?.hall) {
      drawer = <HallDrawer hallId={selection.id as HallId} onClose={clearSelection} onOpenPanel={openPanel} />;
    } else {
      drawer = <ObjectDrawer objectId={selection.id} onClose={clearSelection} onOpenPanel={openPanel} />;
    }
  }

  return (
    <div className={`app-shell${drawer ? ' has-drawer' : ''}${panel ? ` has-panel panel-${panel}` : ''}`}>
      <div className="map-stage">
        <MapView
          state={state}
          derived={derived}
          selection={selection}
          flows={flows}
          reduceMotion={state.settings?.reduceMotion}
          resetKey={resetNonce}
          onSelectObject={handleSelectObject}
          onSelectRack={handleSelectRack}
          onBackgroundClick={handleBackgroundClick}
        />
      </div>

      <TopBar onOpenStage={() => openPanel('stage')} onOpenMenu={() => openPanel('menu')} />

      <div className="hud-bottom-left">
        <CoachBar onOpenPanel={openPanel} />
        <ObjectiveChip onOpenStage={() => openPanel('stage')} onOpenPanel={openPanel} onSelectObject={handleSelectObject} />
      </div>

      <ActionDock activePanel={panel} flows={flows} onToggleFlows={toggleFlows} onOpenPanel={togglePanel} />

      {drawer}

      <ContractsPanel open={panel === 'contracts'} onClose={closePanel} />
      <FieldGuidePanel open={panel === 'field-guide'} onClose={closePanel} />
      <OperationsPanel open={panel === 'operations'} onClose={closePanel} />
      <StagePanel open={panel === 'stage'} onClose={closePanel} />
      <SettingsModal open={panel === 'menu'} onClose={closePanel} />

      <Toasts />
      <LessonCard />
      <CelebrationModal />
      <WelcomeOverlay />
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <GameRoot />
    </GameProvider>
  );
}
