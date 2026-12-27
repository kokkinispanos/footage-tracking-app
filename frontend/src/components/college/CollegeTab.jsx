import { GraduationCap, Loader2 } from 'lucide-react';
import { SectionShell } from '../dashboard/SectionShell';
import { Button } from '../ui/Button';
import { CollegePage } from './CollegePage';
import { Oops, Small } from './parts';

export function CollegeTab({ college, record, email }) {
  const { view, error, bad, busy, send } = college;
  return (
    <SectionShell
      icon={GraduationCap} index={12} title="My college" count={view?.steps.filter((s) => s.done).length ?? 0} target={view?.steps.length ?? 7}
      description="Everything for your US college road, one small step at a time. It is all saved, so you can stop and come back."
    >
      {view ? <CollegePage view={view} record={record} send={send} busy={busy} error={error} bad={bad} email={email} />
        : error ? <div className="space-y-3"><Oops>{error}</Oops><Button onClick={() => send('load')}>Try again</Button></div>
          : <Small className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> We open your college page</Small>}
    </SectionShell>
  );
}
