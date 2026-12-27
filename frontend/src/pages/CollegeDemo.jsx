import { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { CollegePage } from '../components/college/CollegePage';
import { DEMO_RECORD, makeDemo } from '../components/college/demoDoor';
import { useCollege } from '../components/college/useCollege';
import { SectionShell } from '../components/dashboard/SectionShell';
import { Button } from '../components/ui/Button';
import { Wordmark } from '../components/ui/Brand';
import { Pick, Small } from '../components/college/parts';
import { ParentView } from './ParentPage';
import { CollegeDesk } from './AdminCollege';

function Player({ demo }) {
  const { view, error, bad, busy, send } = useCollege(demo.player);
  if (!view) return null;
  return (
    <SectionShell icon={GraduationCap} index={12} title="My college" description="Everything for your US college road, one small step at a time. It is all saved." count={view.steps.filter((s) => s.done).length} target={view.steps.length}>
      <CollegePage view={view} record={DEMO_RECORD} send={send} busy={busy} error={error} bad={bad} email="leo@example.com" />
    </SectionShell>
  );
}
const Parent = ({ demo }) => <ParentView college={useCollege(demo.parent)} />;

/** A page to look at and to film: the real screens with a made-up player. It never talks to our server. */
export function CollegeDemo() {
  const [demo, setDemo] = useState(() => makeDemo());
  const [who, setWho] = useState('player');
  const [n, setN] = useState(0);
  return (
    <div className="min-h-dvh pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        <Wordmark sub="Demo with a made-up player" />
        <Small>Nothing here is saved or sent. Press everything you like.</Small>
        <div className="flex flex-wrap gap-2">
          {[['player', 'Player page'], ['parent', 'Parent page'], ['coach', 'Coach page']].map(([k, t]) => <Pick key={k} on={who === k} onClick={() => setWho(k)}>{t}</Pick>)}
          <Button variant="secondary" className="min-h-[48px]" onClick={async () => { await demo.jump(); setN(n + 1); }}>Show 3 weeks later</Button>
          <Button variant="ghost" className="min-h-[48px]" onClick={() => { setDemo(makeDemo()); setN(n + 1); }}>Start over</Button>
        </div>
        {who === 'player' && <Player key={n} demo={demo} />}
        {who === 'coach' && <CollegeDesk key={n} ask={demo.desk} players={[]} />}
      </div>
      {who === 'parent' && <Parent key={n} demo={demo} />}
    </div>
  );
}
