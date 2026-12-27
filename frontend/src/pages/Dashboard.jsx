import { useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, Download, CloudOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useOnlineStatus, useDurableOffline } from '../hooks/useOnlineStatus';
import { calculateEverything } from '../utils/hubCompletion';
import { AppHeader } from '../components/ui/AppHeader';
import { Splash } from '../components/ui/Splash';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { ProgressPanel } from '../components/dashboard/ProgressPanel';
import { NextStep } from '../components/dashboard/NextStep';
import { VerifyBanner } from '../components/dashboard/VerifyBanner';
import { SectionNav } from '../components/dashboard/SectionNav';
import { FOOTAGE_NAV, ABOUT_NAV } from '../components/dashboard/navItems';
import { cn } from '../utils/cn';
import { turnText } from '../utils/college';

import { Section1FullGames } from '../components/dashboard/Section1FullGames';
import { Section2TopClips } from '../components/dashboard/Section2TopClips';
import { Section3SkillClips } from '../components/dashboard/Section3SkillClips';
import { Section4Photos } from '../components/dashboard/Section4Photos';
import { Section5Drive } from '../components/dashboard/Section5Drive';

import { SectionIdentity } from '../components/hub/SectionIdentity';
import { SectionPlayerCard } from '../components/hub/SectionPlayerCard';
import { SectionContact } from '../components/hub/SectionContact';
import { SectionDeliverables } from '../components/hub/SectionDeliverables';
import { SectionPlatforms } from '../components/hub/SectionPlatforms';
import { PlanTab } from '../components/hub/PlanTab';
import { CollegeTab } from '../components/college/CollegeTab';
import { useMyCollege } from '../components/college/useMyCollege';

/** Shown when a signed-in player has no record yet: an old account waiting to be linked. */
function AwaitingRecord({ email, onLogout }) {
  return (
    <div className="min-h-dvh flex items-center justify-center px-4">
      <GlassCard className="max-w-md text-center">
        <div className="w-14 h-14 rounded-2xl bg-brand/10 border border-brand/25 flex items-center justify-center mx-auto mb-5">
          <LifeBuoy className="w-6 h-6 text-brand-light" />
        </div>
        <h2 className="text-xl font-semibold mb-2">Your account is ready</h2>
        <p className="text-sm text-ink-muted leading-relaxed mb-6">
          We are joining <span className="text-ink">{email}</span> up with the footage you already
          sent us. It usually takes a few minutes. Hit refresh, or come back in a bit. Nothing
          you sent us has been lost.
        </p>
        <div className="flex gap-3 justify-center">
          <Button onClick={() => window.location.reload()}>Refresh</Button>
          <Button variant="ghost" onClick={onLogout}>Sign out</Button>
        </div>
      </GlassCard>
    </div>
  );
}

/**
 * Three tabs, not one long page.
 *
 * Ten sections in one scroll is a wall, and a wall is where a sixteen year old on a phone
 * gives up. The split is the one he already has in his head: the footage he sends us, and
 * everything else about him. The third holds the questions we used to ask one by one.
 */
function Tabs({ tab, onTab, stats, college }) {
  const buttons = [
    { key: 'footage', label: 'My footage', done: stats.footage.done, total: stats.footage.total },
    { key: 'about', label: 'About me', done: stats.hub.done, total: stats.hub.total },
    { key: 'plan', label: 'My game plan', done: stats.plan.done, total: stats.plan.total },
    // Only for a player whose college road is started by the coach. Nobody else ever sees it.
    ...(college.show ? [{ key: 'college', label: 'My college', done: college.view?.steps.filter((s) => s.done).length ?? 0, total: college.view?.steps.length ?? 7 }] : []),
  ];

  return (
    <div className={cn('gap-2 p-1 rounded-2xl bg-black/25 border border-white/[0.07]', buttons.length > 3 ? 'grid grid-cols-2 sm:flex' : 'flex')}>
      {buttons.map((b) => (
        <button
          key={b.key}
          onClick={() => onTab(b.key)}
          className={cn(
            'flex-1 min-w-0 rounded-xl px-2 sm:px-4 py-3 text-[13px] sm:text-sm transition-all min-h-[52px]',
            tab === b.key
              ? 'bg-brand-sheen text-white font-medium shadow-glow'
              : 'text-ink-muted hover:text-ink hover:bg-white/[0.05]',
          )}
        >
          <span className="block">{b.label}</span>
          <span className={cn('block text-[11px] tabular-nums mt-0.5', tab === b.key ? 'text-white/75' : 'text-ink-faint')}>
            {b.done} of {b.total} done
          </span>
        </button>
      ))}
    </div>
  );
}

/** One line above the tabs when his college road waits for him. */
function CollegeNote({ college, hidden, onGo }) {
  const turn = college.view && !college.view.stop && !hidden ? turnText(college.view) : null;
  if (!turn?.mine) return null;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-brand/25 bg-brand/[0.06] p-4">
      <p className="text-sm text-ink"><b className="font-semibold">My college:</b> {turn.title}</p>
      <Button size="sm" className="min-h-[42px]" onClick={onGo}>Open my college</Button>
    </div>
  );
}

export function Dashboard() {
  const { user, logout, resendVerification, refreshUser } = useAuth();
  const { playerData, loading, notFound, saveStatus, updateSection } = usePlayer();
  const online = useOnlineStatus();
  const durable = useDurableOffline();
  const [tab, setTab] = useState('footage');
  const college = useMyCollege(user, playerData?.identity?.dateOfBirth);

  // He took his health yes back. If another device was offline then and still sends an old
  // answer afterwards, it goes too. The promise was "we delete them".
  const body = playerData?.playerCard?.body;
  const leftover = body?.declined === true && Object.keys(body).length > 1;
  useEffect(() => {
    if (leftover) updateSection('playerCard', (card) => ({ ...card, body: { declined: true } }));
  }, [leftover, updateSection]);

  // `scroll-mt-24` on each anchor keeps the sticky header off the heading. The tab has to
  // change before the element exists, so the scroll waits a frame.
  const goTo = useCallback((anchor, wantedTab) => {
    if (wantedTab) setTab(wantedTab);
    if (!anchor) return;
    requestAnimationFrame(() => {
      document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  if (loading) return <Splash label="Opening your hub…" />;
  if (notFound || !playerData) {
    return <AwaitingRecord email={user?.email} onLogout={logout} />;
  }

  const stats = calculateEverything(playerData);
  const firstName = (playerData.profile?.fullName || '').trim().split(' ')[0] || 'there';

  return (
    <div className="min-h-dvh pb-28 sm:pb-20">
      <AppHeader
        subtitle="Player Hub"
        saveStatus={saveStatus}
        userName={playerData.profile?.fullName}
        onLogout={logout}
        accountLink
      />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-7 sm:pt-9 space-y-6">
        {!online && (
          <div className="flex items-start gap-3 bg-warning/[0.08] border border-warning/25 rounded-2xl px-4 py-3.5 animate-fadeIn">
            <CloudOff className={cn('w-5 h-5 flex-none mt-0.5', durable ? 'text-warning' : 'text-error')} />
            <p className="text-sm text-ink-muted leading-relaxed">
              {durable
                ? 'You have no internet right now. Keep going. Everything you add is saved on your phone and sent to us as soon as you get signal.'
                : 'You have no internet, and this browser will not let us save anything on your phone. You can keep typing, but do not close this page until you are back online or you will lose it.'}
            </p>
          </div>
        )}

        {user && !user.emailVerified && (
          <VerifyBanner
            email={user.email}
            onResend={resendVerification}
            onRecheck={refreshUser}
          />
        )}

        <section className="animate-riseIn">
          <h1 className="text-2xl sm:text-3xl font-semibold mb-1.5">
            Hi {firstName}
          </h1>
          <p className="text-ink-muted mb-6 text-sm sm:text-base">
            Everything about you goes in here. One place, so you never have to send it twice.
          </p>
          <ProgressPanel stats={stats} />

          <div className="mt-2.5 flex justify-end">
            <Link
              to="/account"
              className="inline-flex items-center gap-1.5 text-xs text-ink-faint hover:text-ink-muted transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Get a copy of everything you put in
            </Link>
          </div>
        </section>

        <NextStep playerData={playerData} onGo={goTo} />

        <CollegeNote college={college} hidden={tab === 'college'} onGo={() => setTab('college')} />

        <Tabs tab={tab} onTab={setTab} stats={stats} college={college} />

        {tab === 'college' ? (
          <CollegeTab college={college} record={playerData} email={user?.email} />
        ) : tab === 'plan' ? (
          <div id="game-plan" className="scroll-mt-24"><PlanTab /></div>
        ) : tab === 'footage' ? (
          <div className="space-y-5">
            <div id="full-games" className="scroll-mt-24"><Section1FullGames /></div>
            <div id="top-clips" className="scroll-mt-24"><Section2TopClips /></div>
            <div id="skill-clips" className="scroll-mt-24"><Section3SkillClips /></div>
            <div id="photos" className="scroll-mt-24"><Section4Photos /></div>
            <div id="drive-folder" className="scroll-mt-24"><Section5Drive /></div>
          </div>
        ) : (
          <div className="space-y-5">
            <div id="identity" className="scroll-mt-24"><SectionIdentity /></div>
            <div id="player-card" className="scroll-mt-24"><SectionPlayerCard /></div>
            <div id="contact" className="scroll-mt-24"><SectionContact /></div>
            <div id="deliverables" className="scroll-mt-24"><SectionDeliverables /></div>
            <div id="platforms" className="scroll-mt-24"><SectionPlatforms /></div>
          </div>
        )}
      </main>

      {/* My game plan has its own list of topics at the top, so no bar there. */}
      {!['plan', 'college'].includes(tab) && (
        <SectionNav
          items={tab === 'footage' ? FOOTAGE_NAV : ABOUT_NAV}
          stats={stats}
          onGo={goTo}
        />
      )}
    </div>
  );
}
