import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Video } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { LinkInput } from '../ui/LinkInput';
import { EmptyState } from '../ui/EmptyState';
import { Modal } from '../ui/Modal';
import { ModalActions } from '../ui/ModalActions';
import { useConfirm } from '../ui/ConfirmDialog';
import { StatusPill } from '../ui/Brand';
import { SectionShell } from './SectionShell';
import { ItemRow } from './ItemRow';
import { AdminNoteField } from './AdminNoteField';
import { GameMoments } from './GameMoments';
import { SelectField, ChoiceField, TextField } from '../hub/Field';
import { MonthField } from '../hub/PlanFields';
import { GAME_LEVELS, KIT_COLOURS, gameName, showDate, momentsOf } from '../../utils/gameFacts';
import { POSITIONS } from '../../utils/catalog';
import { normalizeUrl } from '../../utils/links';
import { TARGETS } from '../../utils/completion';

const BLANK = {
  link: '', label: '', date: '', notes: '', opponent: '', level: '', shirtNumber: '',
  kitShirt: '', kitShorts: '', kitSocks: '', spotMe: '', positionPlayed: '', fromMinute: '', toMinute: '',
  score: '', linkOpen: '', filmedBy: '', filmUse: '',
};

const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }];
const UNSURE = { value: 'notsure', label: 'I do not know' };

export function Section1FullGames({ adminMode, overrideData, adminDocId, adminNotes }) {
  const context = usePlayer();
  const playerData = adminMode ? overrideData : context.playerData;
  const updateSection = adminMode ? null : context.updateSection;

  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(BLANK);
  const { confirm, dialog } = useConfirm();

  const games = playerData?.fullGames || [];

  // Two short pages instead of eleven boxes in one scroll: the game, then him in it.
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState(null);     // the game as it was when he opened the form
  const put = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const openAdd = () => {
    const usual = playerData?.profile?.position;
    setForm({ ...BLANK, positionPlayed: POSITIONS.includes(usual) ? usual : '' });
    setEditingId(null); setPage(1); setIsOpen(true);
  };
  const openEdit = (item) => { setForm({ ...BLANK, ...item }); setOpened(item); setEditingId(item.id); setPage(1); setIsOpen(true); };

  const save = (e) => {
    e.preventDefault();
    if (page === 1 && e.nativeEvent.submitter?.name !== 'later') { setPage(2); return; }
    // His moments are saved from another place while this form is open, so they never travel in
    // it. An old copy written back from here would delete the ones he added since.
    const { moments: _moments, ...facts } = form;
    const entry = { ...facts, link: normalizeUrl(form.link), label: form.opponent.trim() ? `vs ${form.opponent.trim()}` : form.label };
    // Only what he changed in this form goes in, so it never undoes something newer.
    const was = { ...BLANK, ...opened };
    const changed = Object.fromEntries(Object.entries(entry).filter(([k, v]) => v !== was[k]));
    updateSection('fullGames', (list = []) => (
      editingId
        ? list.map((g) => (g.id === editingId ? { ...g, ...changed, id: editingId } : g))
        : [...list, { ...entry, id: uuidv4() }]
    ));
    setIsOpen(false);
  };

  const remove = async (id) => {
    const ok = await confirm({
      title: 'Delete this game?',
      body: 'The link and its notes will be removed from your hub. You can always add it again.',
    });
    if (ok) updateSection('fullGames', (list = []) => list.filter((g) => g.id !== id));
  };

  const changeMoments = (id) => (updater) => updateSection('fullGames', (list = []) => (
    list.map((g) => (g.id === id ? { ...g, moments: updater(momentsOf(g)) } : g))
  ));

  const move = (index, direction) => {
    const to = index + direction;
    if (to < 0 || to >= games.length) return;
    updateSection('fullGames', (list = []) => {
      const next = [...list];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
  };

  return (
    <SectionShell
      icon={Video}
      index={1}
      title="Your full games"
      description="Whole games, start to finish. Then you tell us your best moments in each one. Your video is made from those moments, so nothing happens without them."
      count={games.length}
      target={TARGETS.fullGames}
      action={!adminMode && (
        <Button onClick={openAdd} size="sm" className="gap-1.5">
          <Plus className="w-4 h-4" /> Add game
        </Button>
      )}
    >
      {games.length === 0 ? (
        <EmptyState
          icon={Video}
          title="No games yet"
          description={adminMode
            ? "This player has not added any full matches."
            : "Paste the link to a full game. Google Drive, YouTube, anywhere we can open it."}
          actionText={!adminMode ? 'Add your first game' : null}
          onAction={openAdd}
        />
      ) : (
        <div className="space-y-2.5">
          {games.map((game, i) => (
            <ItemRow
              key={game.id}
              title={gameName(game)}
              badge={game.date && <StatusPill>{showDate(game.date)}</StatusPill>}
              link={game.link}
              note={game.notes}
              index={i}
              total={games.length}
              onMove={move}
              onEdit={() => openEdit(game)}
              onDelete={() => remove(game.id)}
              readOnly={adminMode}
            >
              <GameMoments game={game} readOnly={adminMode} onChange={changeMoments(game.id)} />
              {adminMode && <GameFactsForCoach game={game} />}
              {adminMode && (
                <AdminNoteField
                  docId={adminDocId}
                  noteKey={`fullgame_${game.id}`}
                  initialValue={adminNotes?.perClip?.[`fullgame_${game.id}`] || ''}
                />
              )}
            </ItemRow>
          ))}
        </div>
      )}

      {!adminMode && (
        <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={editingId ? 'Edit full game' : 'Add a full game'}>
          <form onSubmit={save} className="space-y-4">
            <p className="text-xs text-ink-faint">Page {page} of 2: {page === 1 ? 'the game' : 'you in this game'}</p>
            {page === 1 ? (
              <>
                <LinkInput
                  value={form.link} onChange={put('link')} autoFocus
                  hint="A YouTube or Google Drive link. Use whichever you have room for. A full game in 4K will not fit in a free Drive, and YouTube is free and unlimited."
                />
                <ChoiceField
                  label="Can anyone with the link open it?" hint="Try it in a private window. Coaches ask for the full game too."
                  value={form.linkOpen} onChange={put('linkOpen')} options={[...YES_NO, UNSURE]}
                />
                <Input
                  label="Which team did you play against?" placeholder="FC Athens" value={form.opponent}
                  onChange={(e) => put('opponent')(e.target.value)} required={!form.label}
                  hint={form.label && !form.opponent ? `You called this game: ${form.label}` : undefined}
                />
                <SelectField label="What level was this game?" value={form.level} onChange={put('level')} options={GAME_LEVELS} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <MonthField label="When was it?" value={form.date} onChange={put('date')} from={-8} to={0} />
                  <Input label="How did it end? (you can skip this)" placeholder="2-1 for us" value={form.score} onChange={(e) => put('score')(e.target.value)} />
                </div>
                <Input label="Who filmed it?" placeholder="My dad, or our club" value={form.filmedBy} onChange={(e) => put('filmedBy')(e.target.value)} />
                <ChoiceField label="Can we use the film in your video?" value={form.filmUse} onChange={put('filmUse')} options={[...YES_NO, UNSURE]} />
              </>
            ) : (
              <>
                <Input
                  label="Your shirt number in this game" inputMode="numeric" placeholder={String(playerData?.playerCard?.squadNumber || '7')}
                  value={form.shirtNumber} onChange={(e) => put('shirtNumber')(e.target.value)} data-autofocus=""
                  hint="The number on your back that day. Not always the one you have now."
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SelectField label="Shirt colour" value={form.kitShirt} onChange={put('kitShirt')} options={KIT_COLOURS} />
                  <SelectField label="Shorts colour" value={form.kitShorts} onChange={put('kitShorts')} options={KIT_COLOURS} />
                  <SelectField label="Socks colour" value={form.kitSocks} onChange={put('kitSocks')} options={KIT_COLOURS} />
                </div>
                <TextField
                  label="How do we spot you fast? (you can skip this)" placeholder="Orange boots, long sleeves, blond hair"
                  value={form.spotMe} onChange={put('spotMe')}
                />
                <SelectField label="Where did you play in this game?" value={form.positionPlayed} onChange={put('positionPlayed')} options={POSITIONS} />
                <div className="grid grid-cols-2 gap-3">
                  <TextField label="From minute" value={form.fromMinute} onChange={put('fromMinute')} inputMode="numeric" placeholder="1" />
                  <TextField label="To minute" value={form.toMinute} onChange={put('toMinute')} inputMode="numeric" placeholder="90" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="fg-notes" className="text-[13px] font-medium text-ink-muted">Anything else we should know? (you can skip this)</label>
                  <textarea
                    id="fg-notes" value={form.notes} onChange={(e) => put('notes')(e.target.value)}
                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-ink placeholder:text-ink-faint
                               focus:outline-none focus:ring-2 focus:ring-brand/40 focus:border-brand/60 min-h-[72px] transition-all"
                    placeholder="My best game this year."
                  />
                </div>
              </>
            )}
            <ModalActions>
              {page === 1
                ? <Button type="submit" name="later" variant="ghost">Save, finish later</Button>
                : <Button type="button" variant="ghost" onClick={() => setPage(1)}>Back</Button>}
              <Button key={page} type="submit" name={page === 1 ? 'next' : 'save'}>{page === 1 ? 'Next' : 'Save game'}</Button>
            </ModalActions>
          </form>
        </Modal>
      )}

      {dialog}
    </SectionShell>
  );
}

/** Everything he told us about the game, on the coach's page. */
function GameFactsForCoach({ game }) {
  const kit = [game.kitShirt && `${game.kitShirt} shirt`, game.kitShorts && `${game.kitShorts} shorts`, game.kitSocks && `${game.kitSocks} socks`].filter(Boolean).join(', ');
  const facts = [
    ['Level', GAME_LEVELS.find((l) => l.value === game.level)?.label], ['Number', game.shirtNumber], ['Kit', kit],
    ['Spot him', game.spotMe], ['Position', game.positionPlayed],
    ['Minutes', (game.fromMinute || game.toMinute) && `${game.fromMinute || '?'} to ${game.toMinute || '?'}`],
    ['Score', game.score], ['Link opens', game.linkOpen], ['Filmed by', game.filmedBy], ['May use it', game.filmUse],
  ].filter(([, v]) => v);
  if (!facts.length) return null;
  return (
    <p className="mt-3 text-[13px] text-ink-muted leading-relaxed">
      {facts.map(([k, v]) => <span key={k} className="mr-3"><span className="text-ink-faint">{k}:</span> {String(v)}</span>)}
    </p>
  );
}
