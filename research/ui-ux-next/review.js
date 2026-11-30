/* Review content for the gallery (research only). Scores are my design judgement after
 * clicking through each prototype and reviewing its screenshots; they are not user-tested. */
window.REVIEW = {
  concepts: {
    mix: {
      plus: ['Simple first screen for everyone: one next step, then the decisions only you can make, then agents as one-line rows', 'Power stays one click away: the timeline toggle, the full Agents screen with event log, and the ⌘K palette', 'Keeps Control Room’s professional look and its checkpoint trace on every work item', 'Trust made visible on every decision: “Only you can decide this”, the exact command, a note + tick'],
      minus: ['More pieces to build than A alone (palette, cards, receipts, timeline)', 'Not user-tested yet: the first-run flow and the timeline toggle need real users', 'Phones hide the item list pane and cut off long checkpoint labels'],
      best: 'Every type of user: beginners get one clear next step, daily users get speed, power users get the timeline and lanes.'
    },
    a: {
      plus: ['Clearest first read: one list, one detail, one accent colour', 'Fastest for daily use: ⌘K palette, keyboard hints, dense rows', 'The agent conversation lives in the item it changes', 'Closest to the IA proposed in docs/ux/03, so the lowest implementation risk'],
      minus: ['The least distinctive: risks reading as “another Linear-style tracker”', 'Parallel agents and time are only visible as tables', 'Beginners rely on a checklist rather than guidance'],
      best: 'Developers who live in the console every day and want speed and calm.'
    },
    b: {
      plus: ['The best picture of what the agents are doing now: the timeline, lanes and event log', 'Live status bar: needs-you, agents, services and the last verification are always visible', 'Checkpoint trace makes governed delivery tangible', 'Instrument styling is professional and on-brand for an engineering tool'],
      minus: ['Dense and dark-first: the steepest first impression for a beginner', 'The status bar and timelines compress poorly on phones', 'Many simultaneous panels mean more re-render and performance work'],
      best: 'Advanced users running queues and parallel lanes across projects.'
    },
    c: {
      plus: ['The most distinctive and AI-native: the project as a guided conversation', 'Decisions, verification and merges arrive as cards you act on in place', 'Trust boundary made explicit (“Only you can decide this”)', 'The warmest, most polished Arabic typography of the three'],
      minus: ['Structured state can get buried in a long thread; Board/List become the real work views at scale', 'The lowest information density for experts', 'The highest build complexity (card types for every capability, two side rails)'],
      best: 'First-time and occasional users, and teams that drive work through the agent.'
    }
  },
  scores: [
    ['First-use clarity', 4, 3, 5, 5],
    ['Daily speed for experienced users', 5, 4, 3, 4],
    ['Agent & parallel-run visibility', 3, 5, 3, 5],
    ['Governance & trust made visible', 4, 4, 5, 5],
    ['Information density (right amount)', 5, 4, 3, 4],
    ['Distinctive identity', 3, 4, 5, 4],
    ['Arabic / RTL quality', 4, 4, 5, 5],
    ['Mobile', 4, 3, 4, 4],
    ['Implementation risk (5 = lowest)', 5, 3, 2, 3],
    ['Fit with the audited IA (docs/ux/03)', 5, 4, 3, 5]
  ],
  rec: `<h3>Direction: “Control Room+”, the Mix (owner-chosen base: Control Room)</h3>
    <p>Each concept had one point of power. The Mix keeps all three while staying simple by default.</p>
    <p><b>From B, Control Room:</b> the look (IBM Plex, graphite and paper), a status bar cut to three plain instruments (Needs you, Agents running, Last check), the checkpoint trace on every work item, and the full Agents screen with timeline, lanes and event log for power users.</p>
    <p><b>From A, Ledger:</b> a labelled sidebar that collapses to the rail, the list + detail work view, and the ⌘K / Ctrl+K palette.</p>
    <p><b>From C, Companion:</b> the next-best-action card at the top, decision cards that say “Only you can decide this”, one-line expandable work receipts, the guided welcome, and Noto Naskh for Arabic titles.</p>
    <p><b>Simple for every user:</b> the home screen reads in four steps (the next step, your decisions, agents, open work). The timeline appears only when you ask for it, and that choice is remembered. Scores are design judgement, not user-tested. Nothing is approved for production yet.</p>`
};
