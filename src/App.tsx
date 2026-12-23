import { Suspense, useMemo, useState } from 'react';
import { DEFAULT_CHILD_LABEL } from './core/activity';
import { localActivityStore } from './core/localStore';
import { ACTIVITY_MODULES } from './modules/registry';
import { OrientationOverlay } from './components/OrientationOverlay';
import { Lobby } from './pages/Lobby';

export function App() {
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);

  const activeModule = useMemo(
    () => ACTIVITY_MODULES.find((m) => m.id === activeModuleId) ?? null,
    [activeModuleId]
  );

  const ActiveComponent = activeModule?.component ?? null;

  return (
    <>
      <OrientationOverlay />

      {ActiveComponent ? (
        <Suspense
          fallback={
            <div className="app-shell">
              <div className="loading-screen">활동 보드를 준비하고 있어요...</div>
            </div>
          }
        >
          <ActiveComponent
            store={localActivityStore}
            childLabel={DEFAULT_CHILD_LABEL}
            onExit={() => setActiveModuleId(null)}
          />
        </Suspense>
      ) : (
        <Lobby
          modules={ACTIVITY_MODULES}
          childLabel={DEFAULT_CHILD_LABEL}
          store={localActivityStore}
          onSelectModule={setActiveModuleId}
        />
      )}
    </>
  );
}

export default App;
