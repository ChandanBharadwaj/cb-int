SD.register({
  slug: 'calendar',
  domain: 5,
  title: 'Calendar & Meeting Scheduling',
  examples: 'Google Calendar, Outlook, Calendly',
  tagline: 'Store <b>rules, not rows</b>: a weekly meeting is one RRULE in a time zone, expanded on read into instances, intersected across people for free/busy, and synced to every device with <b>sync tokens</b>.',
  tldr: {
    problem: 'A meeting repeats forever, moves across DST changes, has one cancelled week and one moved week, involves people in three zones, must remind everyone 10 minutes before, and must look the same on a phone, a laptop and an old CalDAV client.',
    idea: 'Store each series as <b>DTSTART in local time + IANA zone + RRULE + EXDATE + overrides</b> (RFC 5545). Expand into instances <b>in local time</b> for a query window, convert to UTC for comparison, and keep a <b>materialised busy index</b> for a bounded horizon to serve free/busy fast.',
    insight: '<b>UTC is right for instants, wrong for rules.</b> "Every Monday 09:00 New York" is a wall-clock promise. Adding 7×24 h in UTC drifts by an hour after each DST change.',
    numbers: [
      { v: 'RFC 5545', l: 'iCalendar: RRULE, EXDATE, RECURRENCE-ID (2009)' },
      { v: '410 Gone', l: 'Google Calendar API: sync token invalid, do a full sync' },
      { v: '50', l: 'max calendars expanded per Google freeBusy query (calendarExpansionMax)' }
    ]
  },

  intro: {
    what: 'A calendar system stores <b>events</b> (one-off or repeating), shows each person their schedule in their own time zone, tells you when colleagues are <b>free or busy</b>, sends <b>invitations</b> and collects replies, and reminds you before things start. It keeps phones, laptops and third-party apps in sync.',
    analogy: {
      icon: '🗓️',
      title: 'A standing restaurant booking vs a pile of reservation slips',
      text: 'A regular customer says "my table, every Monday at 7 pm". The restaurant writes that <b>rule</b> once instead of 52 slips. When one Monday is a holiday, they cross out that date (an exception). When the customer moves one week to 8 pm, they note that single change. When the clocks change, dinner is still at 7 pm local time. The analogy breaks in one place: a restaurant has one time zone, a calendar has many.'
    },
    problem: 'Without a rule-based model you either store millions of copied rows that all need editing when the meeting moves, or you store times in UTC and every repeating meeting shifts by an hour twice a year. Finding a slot for five people in three zones becomes a slow scan. The core question is <b>"when does this event really happen, in whose local time, and who is free then?"</b>',
    story: [
      {
        stage: 'naive',
        title: 'Copy every occurrence into a table, in UTC',
        text: 'Creating a weekly meeting inserts one row per week for two years, each with a UTC start computed as "first start + 7 days × n". Queries are simple: <code>WHERE start BETWEEN ...</code>.',
        scene: {
          nodes: [
            { id: 'u', label: 'Organizer', sub: 'weekly 09:00', kind: 'client', at: [70, 0] },
            { id: 'api', label: 'Event API', sub: 'insert 104 rows', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'events table', sub: 'UTC starts', kind: 'store', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'api' }, { from: 'api', to: 'db' }],
          flow: ['u>api', 'api>db']
        }
      },
      {
        stage: 'breaks',
        title: 'DST, edits and "forever" break it',
        text: 'After the March clock change every row is <b>one hour off</b> in local time. "Move this and all following" rewrites hundreds of rows per attendee. A series with no end date cannot be copied at all.',
        scene: {
          nodes: [
            { id: 'u', label: 'Organizer', sub: 'edits series', kind: 'client', at: [70, 0] },
            { id: 'api', label: 'Event API', sub: 'rewrite N rows', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'events table', sub: '10:00 after DST', kind: 'store', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'api' }, { from: 'api', to: 'db' }],
          flow: ['u>api', 'api>db', 'api>db'],
          err: ['db'],
          warn: ['api'],
          badges: { db: ['1 h off', 'err'], api: ['write storm', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Store the rule in local time, expand on read',
        text: 'Store <b>one series row</b>: local start, IANA zone, RRULE, exceptions. Expand it in local time when someone views a week, then convert to UTC. A <b>busy index</b> keeps the next months pre-expanded for fast free/busy.',
        scene: {
          nodes: [
            { id: 'u', label: 'Organizer', sub: 'weekly 09:00', kind: 'client', at: [70, 0] },
            { id: 'api', label: 'Event API', sub: 'one series row', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'series', sub: 'RRULE + tzid', kind: 'store', at: [70, 220] },
            { id: 'idx', label: 'Busy index', sub: 'next 12 months', kind: 'cache', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'api' }, { from: 'api', to: 'db' }, { from: 'api', to: 'idx' }],
          flow: ['u>api', ['api>db', 'api>idx']],
          ok: ['db', 'idx'],
          badges: { db: ['09:00 local', 'ok'] }
        }
      }
    ],
    usedBy: ['Google Calendar', 'Microsoft Outlook / Exchange', 'Apple Calendar (iCloud, CalDAV)', 'Calendly', 'Fastmail and other CalDAV servers'],
    whenToUse: [
      'People in several time zones share events that <b>repeat</b>',
      'You need "who is free when?" across many people or rooms',
      'Several devices and third-party clients must stay in sync offline and online'
    ],
    whenNot: [
      'Booking scarce inventory (seats, rooms by the night) where overselling is the main risk: see <a href="hotel-booking.html">Hotel Booking</a>',
      'Running jobs on a schedule: that is a <a href="job-scheduler.html">Job Scheduler</a>, even if it also uses cron-like rules',
      'Many people editing the same document live: see <a href="collab-editing.html">Collaborative Editing</a>'
    ],
    glossary: [
      { term: 'RRULE', def: 'An RFC 5545 recurrence rule such as FREQ=WEEKLY;BYDAY=MO,WE;COUNT=12.' },
      { term: 'EXDATE', def: 'A list of occurrence start times removed from a recurrence set.' },
      { term: 'RECURRENCE-ID', def: 'Identifies the original start of one occurrence that an override replaces.' },
      { term: 'IANA zone id', def: 'A tz database name such as Europe/Berlin, which carries the full history of offsets and DST rules.' },
      { term: 'Free/busy', def: 'Busy time ranges for a person or room, without the event details.' },
      { term: 'Sync token', def: 'An opaque cursor a server returns so a client can later ask only for what changed since then.' },
      { term: 'CalDAV', def: 'The WebDAV-based protocol (RFC 4791) that Apple Calendar, Thunderbird and others use to read and write calendars.' },
      { term: 'iTIP / RSVP', def: 'The invitation protocol (REQUEST, REPLY, CANCEL) and the attendee answer: accepted, declined or tentative.' }
    ]
  },

  requirements: {
    functional: [
      'Create, edit and delete one-off and recurring events (RRULE, EXDATE, overrides)',
      'Edit scope: this instance, this and following, or the whole series',
      'Show day, week and month views in the viewer\'s time zone',
      'Free/busy lookup and "find a time" for N people and rooms',
      'Invitations with RSVP (accept, decline, tentative) and organizer updates',
      'Reminders (push, email) N minutes before each instance; sync to all clients'
    ],
    nonFunctional: [
      'Week view p99 ≲ 200 ms, including recurrence expansion',
      'Free/busy for 10 people over 2 weeks ≲ 300 ms',
      'Correct wall-clock times across DST changes and tzdata updates',
      'Reminders fire within ~1 min of their time, at least once, deduplicated',
      'Incremental sync: clients fetch only changes since their token',
      'No lost edits when two devices change the same event (detect and resolve)'
    ],
    outOfScope: ['Video meeting infrastructure', 'Room hardware and check-in panels', 'Email delivery itself (see Notifications)', 'Booking payments (Calendly-style paid slots)']
  },

  calculator: {
    inputs: [
      { id: 'users', label: 'Active users', min: 1000000, max: 1000000000, value: 100000000, log: true },
      { id: 'rec', label: 'Recurring series per user', min: 1, max: 50, value: 10 },
      { id: 'ipm', label: 'Instances per series per month', min: 1, max: 30, value: 4 },
      { id: 'oneoff', label: 'One-off events per user per month', min: 1, max: 100, value: 20 },
      { id: 'horizon', label: 'Materialised horizon', min: 1, max: 24, value: 12, unit: 'months' },
      { id: 'devices', label: 'Synced devices per user', min: 1, max: 5, value: 2 }
    ],
    outputs: [
      { label: 'Series rows (rule-based storage)', f: (v) => v.users * v.rec },
      { label: 'Instance rows if materialised', f: (v) => v.users * v.rec * v.ipm * v.horizon },
      { label: 'Busy-index size (~64 B per instance)', fmt: 'bytes', f: (v) => v.users * (v.rec * v.ipm + v.oneoff) * v.horizon * 64 },
      { label: 'Event writes / second (avg)', f: (v) => (v.users * v.oneoff) / (30 * 86400) },
      { label: 'Reminders / second at a :00 peak', f: (v) => (v.users * (v.rec * v.ipm + v.oneoff) / 30) * 0.05 / 60 },
      { label: 'Sync polls / second (every 5 min)', f: (v) => (v.users * v.devices) / 300 }
    ],
    note: 'All inputs are <em>estimates</em>. The reminder peak assumes <em>5% of a day\'s instances start on the same hour mark</em> and fire within one minute, which is why the scheduler must be sharded by time bucket. Push notifications instead of 5-minute polling cut the sync load to "only devices with changes".'
  },

  api: [
    { m: 'POST', p: '/v1/calendars/{cid}/events', d: 'Body <code>{summary, start:{dateTime, timeZone}, end, recurrence:["RRULE:FREQ=WEEKLY;BYDAY=MO", "EXDATE;TZID=..."], attendees, reminders}</code>. Local time plus IANA zone, not a bare UTC instant.' },
    { m: 'GET', p: '/v1/calendars/{cid}/events?timeMin&timeMax&singleEvents=true', d: 'Server expands series into instances for the window, ordered by start. Without <code>singleEvents</code> you get series and exceptions and expand yourself.' },
    { m: 'PATCH', p: '/v1/events/{id}/instances/{originalStart}', d: 'Override one occurrence. <code>originalStart</code> is its RECURRENCE-ID, so the override still matches after the series is edited.' },
    { m: 'POST', p: '/v1/freeBusy', d: '<code>{timeMin, timeMax, items:[{id}]}</code> returns busy ranges per calendar, never titles. "Find a time" intersects them with working hours.' },
    { m: 'POST', p: '/v1/events/{id}/attendees/me', d: 'RSVP <code>{status: accepted|declined|tentative}</code>. Updates the attendee row and sends an iTIP REPLY to the organizer.' },
    { m: 'GET', p: '/v1/calendars/{cid}/events?syncToken=…', d: 'Returns changes (including deletions) since the token plus a new token. <b>410 Gone</b> means the token expired: wipe and full-sync. CalDAV clients use the sync-collection REPORT (RFC 6578).' }
  ],
  dataModel: [
    { name: 'event_series', store: 'Postgres, sharded by calendar_id', fields: [['event_id', 'uuid', 'pk'], ['calendar_id', 'bigint', 'idx'], ['dtstart_local', 'timestamp'], ['tzid', 'text (IANA)'], ['duration', 'interval'], ['rrule', 'text'], ['exdates', 'timestamp[]'], ['etag / version', 'bigint']], note: 'One row per series. <code>dtstart_local</code> has no zone; <code>tzid</code> gives it meaning. One-off events are series with no rrule.' },
    { name: 'event_override', store: 'Postgres', fields: [['event_id', 'uuid', 'pk'], ['recurrence_id', 'timestamp (local)', 'pk'], ['start_local / tzid', 'timestamp, text'], ['status', 'confirmed | cancelled'], ['patch', 'jsonb']], note: 'One row per moved or edited instance, keyed by the instance\'s original local start.' },
    { name: 'busy_instance', store: 'Postgres (tstzrange + GiST)', fields: [['user_id', 'bigint', 'pk'], ['span', 'tstzrange (UTC)', 'idx'], ['event_id', 'uuid', 'fk'], ['transparency', 'busy | free']], note: 'Materialised for a bounded horizon (e.g. 12 months) by the indexer. Rebuilt for a series when it or tzdata changes.' },
    { name: 'calendar_change', store: 'Postgres (append-only)', fields: [['calendar_id', 'bigint', 'pk'], ['seq', 'bigint', 'pk'], ['event_id', 'uuid'], ['op', 'upsert | delete']], note: 'A sync token encodes <code>(calendar_id, seq)</code>. Pruned after N days; an older token gets 410.' }
  ],

  architecture: {
    title: 'Calendar architecture',
    nodes: [
      { id: 'cli', label: 'Apps', sub: 'web · iOS · Android', kind: 'client', wide: [90, 110], tall: [70, 0], tip: 'First-party clients keep a local copy and sync with tokens.' },
      { id: 'dav', label: 'CalDAV clients', sub: 'Apple · Thunderbird', kind: 'client', wide: [90, 330], tall: [350, 0], tip: 'Speak RFC 4791 CalDAV and RFC 6578 sync-collection.' },
      { id: 'gw', label: 'API gateway', sub: 'REST · CalDAV', kind: 'edge', wide: [270, 220], tall: [210, 105], tip: 'Auth, rate limits, routes by calendar id.' },
      { id: 'sync', label: 'Sync service', sub: 'tokens · ETags', kind: 'service', wide: [470, 0], tall: [210, 215], tip: 'Reads the per-calendar change log after a token; 410 when the token is too old.' },
      { id: 'evt', label: 'Event service', sub: 'series · RRULE', kind: 'service', wide: [470, 110], tall: [70, 215], tip: 'Validates RRULEs, stores series and overrides, writes the change log in the same transaction (outbox).' },
      { id: 'fb', label: 'Free/busy svc', sub: 'find a time', kind: 'service', wide: [470, 330], tall: [350, 215], tip: 'Scatter-gathers busy ranges for N users, intersects with working hours in each user\'s zone.' },
      { id: 'edb', label: 'Events DB', sub: 'Postgres · by calendar', kind: 'store', wide: [690, 110], tall: [70, 325], tip: 'Series, overrides, attendees and the change log. Sharded by calendar id.' },
      { id: 'kfk', label: 'Change stream', sub: 'Kafka · outbox', kind: 'queue', wide: [690, 220], tall: [210, 325], tip: 'Every committed change, relayed from the outbox. Feeds the indexer, invites and reminders.' },
      { id: 'idx', label: 'Busy index', sub: 'instances · 12 months', kind: 'cache', wide: [690, 330], tall: [350, 325], tip: 'Pre-expanded instances as UTC ranges per user. Rebuilt when a series or tzdata changes.' },
      { id: 'sched', label: 'Reminder sched.', sub: 'time-bucketed', kind: 'compute', wide: [890, 110], tall: [210, 435], tip: 'Holds the next reminder time per (event instance, user). Fires due buckets each minute.' },
      { id: 'notif', label: 'Notifications', sub: 'push · email', kind: 'service', wide: [890, 0], tall: [350, 435], tip: 'Delivers reminders and invite updates; deduplicates by idempotency key.' },
      { id: 'inv', label: 'Invite service', sub: 'iTIP · RSVP', kind: 'service', wide: [890, 330], tall: [70, 435], tip: 'Copies the event into each attendee calendar, tracks RSVP, sends REQUEST / REPLY / CANCEL.' },
      { id: 'mail', label: 'External mail', sub: 'iMIP invites', kind: 'external', wide: [890, 440], tall: [70, 545], tip: 'Attendees on other systems get an .ics attachment by email.' }
    ],
    edges: [
      { from: 'cli', to: 'gw', bidi: true },
      { from: 'dav', to: 'gw', bidi: true },
      { from: 'gw', to: 'evt' },
      { from: 'gw', to: 'sync' },
      { from: 'gw', to: 'fb' },
      { from: 'evt', to: 'edb' },
      { from: 'sync', to: 'edb' },
      { from: 'evt', to: 'kfk' },
      { from: 'kfk', to: 'idx' },
      { from: 'fb', to: 'idx' },
      { from: 'kfk', to: 'sched' },
      { from: 'sched', to: 'notif' },
      { from: 'kfk', to: 'inv' },
      { from: 'inv', to: 'mail' }
    ]
  },

  scenarios: [
    {
      id: 'create', title: 'Create a recurring meeting with invites', tone: 'info',
      steps: [
        { text: 'The organizer saves <code>RRULE:FREQ=WEEKLY;BYDAY=MO</code>, start <b>09:00 America/New_York</b>, 4 attendees, a 10-minute reminder.', flow: ['cli>gw', 'gw>evt'] },
        { text: 'The event service validates the rule and writes <b>one series row</b> plus a change-log row in the same transaction (outbox).', flow: ['evt>edb'], badges: { edb: '1 row' }, tone: 'ok' },
        { text: 'The change is relayed to the stream. The indexer expands the next 12 months <b>in New York local time</b> and writes UTC busy ranges for every attendee.', flow: ['evt>kfk', 'kfk>idx'], badges: { idx: '52 × 5 users' } },
        { text: 'The invite service copies the event into each attendee calendar and emails an .ics REQUEST to the external guest.', flow: ['kfk>inv', 'inv>mail'], badges: { inv: 'REQUEST' } },
        { text: 'The scheduler stores only the <b>next</b> reminder per attendee. After it fires, it computes the following one from the rule.', flow: ['kfk>sched'], badges: { sched: 'next: Mon 08:50' }, tone: 'ok' }
      ]
    },
    {
      id: 'findtime', title: 'Find a time for 3 people in 3 zones', tone: 'ok',
      steps: [
        { text: 'A user asks for a 60-minute slot with colleagues in London, New York and Berlin next week.', flow: ['cli>gw', 'gw>fb'] },
        { text: 'Free/busy fetches each person\'s <b>busy ranges in UTC</b> from the busy index. Titles are never returned, only ranges.', flow: ['fb>idx'], badges: { idx: '3 users · 2 weeks' } },
        { text: 'Each person\'s working hours are converted to UTC <b>for that date</b>: in late March the US is already on DST and Europe is not, so the overlap shrinks or grows by an hour.', nodes: ['fb'], badges: { fb: 'overlap 13–16Z' } },
        { text: 'Busy ranges are merged (union), subtracted from the shared working window, and gaps ≥ 60 min are returned as suggestions.', nodes: ['fb'], ok: ['fb'], badges: { fb: ['3 slots', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'sync', title: 'Phone wakes up and syncs', tone: 'info',
      steps: [
        { text: 'The phone sends its last <b>sync token</b> (an opaque cursor) for each calendar.', flow: ['cli>gw', 'gw>sync'] },
        { text: 'The sync service decodes it to <code>(calendar_id, seq)</code> and reads change-log rows after that seq: upserts and deletions.', flow: ['sync>edb'], badges: { edb: '7 changes' } },
        { text: 'The response contains only those 7 events and a <b>new token</b>. Many changes are paged; the new token comes on the last page.', flow: ['sync>gw', 'gw>cli'], tone: 'ok', badges: { cli: ['up to date', 'ok'] } },
        { text: 'If the device edited an event offline, it sends the old <b>ETag</b>. A mismatch returns 412, and the client re-fetches and merges field by field or asks the user.', flow: ['cli>gw', 'gw>evt'], warn: ['evt'], badges: { evt: ['412 ETag', 'warn'] } }
      ]
    },
    {
      id: 'allhands', title: 'Scale: all-hands for 40,000 people', tone: 'warn',
      steps: [
        { text: 'HR sends a weekly all-hands to a 40,000-person group. Copying it into every calendar is a fan-out of <b>40,000 writes</b> per change.', flow: ['cli>gw', 'gw>evt', 'evt>kfk', 'kfk>inv'], warn: ['inv'], badges: { inv: ['fan-out 40k', 'warn'] }, tone: 'warn' },
        { text: 'Store the event once and give attendees a <b>reference</b> plus their own RSVP row. Expand the group lazily on read instead of copying the body.', nodes: ['inv', 'edb'], badges: { edb: '1 body + 40k RSVPs' } },
        { text: 'The busy index and reminders still need per-user rows. They are written by partitioned consumers at a controlled rate, so the change stream absorbs the burst.', flow: ['kfk>idx', 'kfk>sched'], badges: { kfk: 'lag ↑ then ↓' } },
        { text: 'At 09:50 every Monday, 40,000 reminders are due in the same minute. The scheduler shards by <b>time bucket × user hash</b> and notifications rate-limit per channel.', flow: ['sched>notif'], ok: ['notif'], tone: 'ok' }
      ]
    },
    {
      id: 'reminder-crash', title: 'Reminder worker dies mid-bucket', tone: 'err',
      steps: [
        { text: 'A scheduler worker claims the 08:50 bucket, sends half of its reminders, and crashes.', flow: ['sched>notif'], err: ['sched'], badges: { sched: ['crashed', 'err'] }, tone: 'err' },
        { text: 'Its lease on the bucket expires. Another worker claims it and <b>re-sends the whole bucket</b>: delivery is at-least-once.', nodes: ['sched'], warn: ['sched'], badges: { sched: ['lease taken over', 'warn'] }, tone: 'warn' },
        { text: 'Notifications deduplicate with the key <code>(event_id, recurrence_id, user, offset)</code>, so nobody gets two pushes.', flow: ['sched>notif'], ok: ['notif'], badges: { notif: ['dup dropped', 'ok'] } },
        { text: 'If the event was edited after the reminder was scheduled, the worker re-reads the version and skips stale reminders.', nodes: ['sched', 'kfk'], ok: ['sched'], tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Each control is a real design choice. Watch the busy index node, the read path and the meters.',
    controls: [
      { id: 'rec', label: 'Recurring events', type: 'seg', value: 'hybrid', options: [
        { v: 'read', l: 'Rule only, expand on read' }, { v: 'mat', l: 'Materialise all instances' }, { v: 'hybrid', l: 'Rule + materialised horizon' }] },
      { id: 'time', label: 'How start times are stored', type: 'seg', value: 'local', options: [
        { v: 'utc', l: 'UTC instant only' }, { v: 'offset', l: 'Local + fixed offset' }, { v: 'local', l: 'Local + IANA zone id' }] },
      { id: 'sync', label: 'Client sync', type: 'seg', value: 'token', options: [
        { v: 'full', l: 'Full re-download' }, { v: 'token', l: 'Sync tokens' }, { v: 'push', l: 'Push + sync tokens' }] },
      { id: 'fb', label: 'Free/busy source', type: 'seg', value: 'index', options: [
        { v: 'scan', l: 'Expand series per query' }, { v: 'index', l: 'Busy index (tstzrange)' }] }
    ],
    evaluate(s) {
      const hasIdx = s.rec !== 'read' || s.fb === 'index';
      const metrics = [
        { k: 'Week view latency', v: { read: 'expand per view (ms per series)', mat: 'plain range scan', hybrid: 'range scan; expand beyond horizon' }[s.rec], s: { read: 0.55, mat: 0.9, hybrid: 0.85 }[s.rec] },
        { k: 'Edit "this and following"', v: { read: '1 row update', mat: 'rewrite every future row × attendees', hybrid: '1 row + async re-index' }[s.rec], s: { read: 0.95, mat: 0.2, hybrid: 0.8 }[s.rec] },
        { k: 'Infinite series', v: s.rec === 'mat' ? 'must truncate (no end)' : 'fine: rule has no end', s: s.rec === 'mat' ? 0.2 : 0.9 },
        { k: 'DST correctness', v: { utc: 'drifts 1 h after DST change', offset: 'drifts 1 h after DST change', local: 'correct wall-clock times' }[s.time], s: { utc: 0.1, offset: 0.2, local: 0.95 }[s.time] },
        { k: 'Sync bandwidth', v: { full: 'whole calendar per poll', token: 'only changes per poll', push: 'only changes, only when changed' }[s.sync], s: { full: 0.1, token: 0.75, push: 0.95 }[s.sync] },
        { k: 'Free/busy for 10 people', v: s.fb === 'index' ? 'GiST range lookup' : 'load + expand every series of 10 users', s: s.fb === 'index' ? 0.9 : 0.4 },
        { k: 'Moving parts', v: (hasIdx ? 'indexer + ' : '') + (s.sync === 'push' ? 'push channel + ' : '') + 'event store', s: 0.95 - (hasIdx ? 0.25 : 0) - (s.sync === 'push' ? 0.2 : 0) }
      ];
      const notes = [];
      if (s.time !== 'local') notes.push('"Every Monday 09:00" in New York is 14:00Z in winter and 13:00Z in summer. A stored UTC instant or fixed offset cannot express that; you need the <b>IANA zone id</b> and expansion in local time.');
      if (s.time === 'local') notes.push('Keep tzdata current. When a government changes DST rules, re-expand affected series; past instances stay as they were.');
      if (s.rec === 'mat') notes.push('Materialising everything turns one edit into thousands of row writes and forces an arbitrary end date on infinite series.');
      if (s.rec === 'hybrid') notes.push('The series row is the source of truth; the materialised window is a <b>derived index</b> you can drop and rebuild.');
      if (s.sync === 'full') notes.push('Full re-download on every poll multiplies bandwidth by calendar size and drains phone batteries.');
      if (s.sync === 'push') notes.push('Push only says "something changed"; the client still pulls with its sync token, so a lost push costs latency, not correctness.');
      if (s.fb === 'scan' && s.rec !== 'read') notes.push('You already have materialised instances: use them for free/busy instead of expanding again.');
      let verdict;
      if (s.time !== 'local') verdict = '❌ <b>Recurring events will be an hour off</b> for half the year. Store local time plus IANA zone id.';
      else if (s.rec === 'mat') verdict = '⚠ <b>Fast reads, painful edits.</b> Keep the rule as truth and materialise only a horizon.';
      else if (s.sync === 'full') verdict = '⚠ <b>Correct but wasteful sync.</b> Add sync tokens backed by a change log.';
      else if (s.rec === 'hybrid' && s.fb === 'index' && s.sync === 'push') verdict = '✅ <b>Production shape:</b> rule as truth, a busy index for the next months, push plus sync tokens.';
      else verdict = '👍 <b>Workable.</b> Check the meters for the cost you are paying.';
      const readFlow = s.rec === 'read' ? ['cli>gw', 'gw>evt', 'evt>edb'] : ['cli>gw', 'gw>fb', 'fb>idx'];
      return {
        metrics, verdict, notes,
        labels: { idx: { label: 'Busy index', sub: s.rec === 'mat' ? 'all instances' : 'instances · 12 months' }, sync: { label: 'Sync service', sub: { full: 'full dump', token: 'tokens · ETags', push: 'push + tokens' }[s.sync] } },
        hide: hasIdx ? [] : ['idx'],
        hot: s.sync === 'push' ? ['notif'] : [],
        warn: s.time !== 'local' ? ['evt'] : (s.rec === 'mat' ? ['edb'] : []),
        badges: s.time !== 'local' ? { evt: ['DST drift', 'err'] } : {},
        flow: readFlow.concat(s.sync === 'full' ? ['gw>sync', 'sync>edb'] : ['gw>sync'])
      };
    }
  },

  widget: {
    title: 'RRULE expander across a DST change + 3-person free/busy',
    caption: 'Pick a <b>time zone</b> and a rule. The series starts Mon 2 Mar 2026 09:00 local; instances are generated <b>in local time</b>, then converted to UTC, so the UTC column jumps when the zone changes offset. Switch to <b>naive UTC</b> to see the bug. Below, three people in London, New York and Berlin: busy blocks and working hours are intersected in UTC.'
  },

  realWorld: {
    intro: 'Calendars are standards-heavy. Most of the hard rules are written down in IETF RFCs and public API docs.',
    timeline: [
      { when: '2007', who: 'IETF', title: 'CalDAV (RFC 4791)', text: 'Calendaring extensions to WebDAV. Defines the <b>calendar-query</b> REPORT and a <b>free-busy-query</b> REPORT, so a server can return busy time for a calendar collection without event details.', src: 1 },
      { when: '2009', who: 'IETF', title: 'iCalendar (RFC 5545)', text: 'Obsoletes RFC 2445. Defines <b>RRULE</b>, <b>EXDATE</b> and <b>RECURRENCE-ID</b>, the vocabulary nearly every calendar still uses for recurring events and overridden instances.', src: 0 },
      { when: '2010', who: 'Google', title: '"Find a time" across time zones', text: 'Google Calendar added a <b>Find a time</b> view for seeing coworkers\' schedules side by side across time zones: free/busy intersection as a product feature.', src: 7 },
      { when: '2012', who: 'IETF', title: 'WebDAV sync-collection (RFC 6578)', text: 'Adds an <b>opaque sync token</b> per collection. A client sends its last token and gets changed and removed members. A server may keep limited history, so clients must fall back to a full sync with an empty token.', src: 2 },
      { when: '2015', who: 'IETF', title: 'Non-Gregorian recurrence (RFC 7529)', text: 'Extends RRULE with <b>RSCALE</b> so rules can follow other calendar systems, for example lunar-calendar holidays.', src: 8 },
      { when: 'Current', who: 'Google', title: 'Calendar API: sync tokens and 410 Gone', text: 'Incremental sync returns a <code>nextSyncToken</code> on the last page. When the server invalidates a token it returns <b>410 Gone</b> and the client should wipe its store and do a full sync.', src: 3 },
      { when: 'Current', who: 'Google', title: 'Calendar API: recurring events', text: 'Instances carry <code>recurringEventId</code> and <code>originalStartTime</code> (the RECURRENCE-ID). <code>singleEvents=true</code> makes the server expand series; ordering by start time is only available then.', src: 4 },
      { when: 'Current', who: 'Microsoft', title: 'Graph findMeetingTimes', text: 'Suggests meeting times from attendee availability. Default duration is 30 minutes, suggestions are in UTC unless a <code>Prefer: outlook.timezone</code> header is sent, and an <code>emptySuggestionsReason</code> explains empty results.', src: 6 }
    ],
    lessons: [
      'Store <b>local time + IANA zone + rule</b>; derive UTC instances. Never the reverse.',
      'Treat expanded instances as a <b>rebuildable index</b>, not the source of truth.',
      'Sync with an <b>opaque token over a change log</b>, and always support "token too old: full resync".',
      'Free/busy returns <b>ranges only</b>: it is a privacy boundary as much as an API.'
    ],
    sources: [
      { title: 'RFC 5545: Internet Calendaring and Scheduling Core Object Specification (iCalendar)', url: 'https://rfc-editor.org/rfc/rfc5545', pub: 'IETF, 2009' },
      { title: 'RFC 4791: Calendaring Extensions to WebDAV (CalDAV)', url: 'https://www.rfc-editor.org/rfc/rfc4791', pub: 'IETF, 2007' },
      { title: 'RFC 6578: Collection Synchronization for WebDAV', url: 'https://rfc-editor.org/rfc/rfc6578', pub: 'IETF, 2012' },
      { title: 'Synchronize resources efficiently', url: 'https://developers.google.com/calendar/api/guides/sync', pub: 'Google Calendar API docs' },
      { title: 'Recurring events', url: 'https://developers.google.com/calendar/recurringevents', pub: 'Google Calendar API docs' },
      { title: 'Freebusy: query', url: 'https://developers.google.com/workspace/calendar/v3/reference/freebusy/query', pub: 'Google Calendar API reference' },
      { title: 'user: findMeetingTimes', url: 'https://learn.microsoft.com/graph/api/user-findmeetingtimes', pub: 'Microsoft Graph docs' },
      { title: 'Work better across time zones with Google Calendar', url: 'https://cloud.googleblog.com/2010/08/work-better-across-time-zones-with.html', pub: 'Google Enterprise Blog, August 2010' },
      { title: 'RFC 7529: Non-Gregorian Recurrence Rules in iCalendar', url: 'https://www.rfc-editor.org/rfc/rfc7529.html', pub: 'IETF, 2015' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Recurring storage', '<b>Rule only</b>: tiny, edits are one row', '<b>Materialised instances</b>: plain range scans', 'Rule as truth plus a materialised <b>horizon</b> as a derived index'],
      ['Time representation', '<b>UTC instant</b>: easy comparisons', '<b>Local + IANA zone</b>: correct across DST', 'UTC for one-off instants and the busy index; local + zone for anything that repeats'],
      ['Expansion', '<b>Server-side</b> (singleEvents): thin clients', '<b>Client-side</b>: offline, fewer bytes', 'Server-side for web and free/busy; clients that work offline also need an expander'],
      ['Invites', '<b>Copy per attendee</b>: simple reads, per-user edits', '<b>Shared body + RSVP rows</b>: cheap fan-out', 'Copy for small meetings; shared body for large groups'],
      ['Sync', '<b>Polling with tokens</b>: simple, robust', '<b>Push + tokens</b>: fresher, less load', 'Push for first-party apps; tokens alone for CalDAV clients']
    ]
  },
  failures: [
    { f: 'Recurring meeting an hour off after DST', detect: 'User reports; tests across known DST dates', fix: 'Store local time + IANA zone and expand in local time; never add 7×24 h in UTC.' },
    { f: 'Government changes DST rules (new tzdata)', detect: 'tzdata release pipeline', fix: 'Roll out tzdata everywhere, re-expand the busy index for affected zones, keep past instances unchanged.' },
    { f: 'Sync token expired or change log pruned', detect: '410 Gone on incremental sync', fix: 'Client wipes local store and does a full sync; server keeps enough log history for typical offline periods.' },
    { f: 'Two devices edit the same event offline', detect: 'ETag / version mismatch (412)', fix: 'Optimistic concurrency; merge non-conflicting fields, otherwise last-writer-wins with a visible conflict copy.' },
    { f: 'Duplicate or missed reminders', detect: 'Dedup-key hits; lag on due buckets', fix: 'Leased time buckets, at-least-once delivery, idempotency key per (instance, user, offset), version check before send.' },
    { f: 'Override lost after series edit', detect: 'Override with RECURRENCE-ID matching no instance', fix: 'On "this and following", split the series (new UID or end with UNTIL) and re-attach or drop orphaned overrides explicitly.' },
    { f: 'Free/busy hot spot for a big room or exec', detect: 'Per-calendar QPS', fix: 'Cache busy ranges per calendar with short TTL; invalidate from the change stream.' }
  ],

  interview: [
    { q: 'Why not store every event in UTC?', a: '<p>UTC is perfect for a <b>single instant</b>, but a recurring rule is a wall-clock promise: "Mondays 09:00 in New York" is 14:00Z in winter and 13:00Z in summer.</p><p>Store <b>local start + IANA zone id + RRULE</b>, expand in local time, then convert each instance to UTC for comparisons and the busy index.</p>', fu: 'Why an IANA id and not "-05:00"? (An offset has no DST rules or history.)', lvl: 'core' },
    { q: 'Expand recurring events on read or materialise them?', a: '<p><b>Expand on read</b>: one row per series, cheap edits, infinite series work, but every view and free/busy query pays CPU.</p><p><b>Materialise</b>: fast range scans, but edits rewrite many rows and infinite series need an artificial end.</p><p>Common answer: <b>rule is the truth</b>, a materialised window (e.g. 12 months) is a derived index rebuilt on change.</p>', lvl: 'core' },
    { q: 'How do you model "cancel one week" and "move one week"?', a: '<ul><li><b>EXDATE</b>: add the original start of that instance to the series\' exclusion list.</li><li><b>Override</b>: a separate component keyed by <b>RECURRENCE-ID</b> (the original start) with new time or fields.</li></ul><p>Keying by the original start means the override still matches when other instances are listed.</p>', lvl: 'core' },
    { q: 'What happens with "edit this and all following"?', a: '<p>Split the series: end the old one with <code>UNTIL</code> just before the chosen instance, create a new series starting there with the new rule. Move overrides after the split point to the new series or drop them deliberately.</p>', fu: 'How do attendees\' copies learn about the split? (iTIP REQUEST for the new series, updated REQUEST for the truncated one.)', lvl: 'deep' },
    { q: 'How do you find a common free slot for N people?', a: '<ol><li>Fetch busy ranges in UTC for each person over the window (busy index).</li><li>Convert each person\'s working hours in their zone to UTC <b>for each date</b>.</li><li>Intersect working windows, subtract the <b>union</b> of busy ranges (sort + merge, O(n log n)).</li><li>Return gaps ≥ duration, ranked by preference.</li></ol>', lvl: 'core' },
    { q: 'How does incremental sync work?', a: '<p>Each calendar has an append-only <b>change log</b> with a sequence number. The server returns an <b>opaque token</b> encoding the last seq; the next request returns rows after it, including deletions (tombstones), plus a new token.</p><p>If the log was pruned, return <b>410 Gone</b> and the client does a full resync. CalDAV does the same with RFC 6578 sync-collection.</p>', lvl: 'core' },
    { q: 'How do you schedule reminders for millions of recurring events?', a: '<p>Do not pre-create reminders forever. Keep only the <b>next</b> reminder per (series, user) in a time-bucketed store. When it fires, compute the next one from the rule.</p><p>Buckets are leased by workers; delivery is at-least-once with an idempotency key. See <a href="job-scheduler.html">Job Scheduler</a> and <a href="notifications.html">Notifications</a>.</p>', lvl: 'deep' },
    { q: 'What if a meeting falls in a DST gap or overlap?', a: '<p>A 02:30 meeting does not exist on spring-forward day and happens twice on fall-back day. Pick a rule and apply it consistently. <code>java.time</code> shifts gap times forward by the gap length and takes the <b>earlier offset</b> in an overlap, which matches common calendar behaviour.</p>', lvl: 'deep' },
    { q: 'How do you handle concurrent edits from two devices?', a: '<p>Every event has an <b>ETag/version</b>. Writes send <code>If-Match</code>; a mismatch returns 412. The client re-fetches, merges changes to different fields automatically, and surfaces true conflicts. Unlike <a href="collab-editing.html">collaborative editing</a>, edits are coarse, so optimistic concurrency is enough.</p>', lvl: 'core' },
    { q: 'How do invitations and RSVP work across systems?', a: '<p>Inside one system: the event lives in the organizer calendar, attendees get a copy or reference plus an RSVP row. Across systems: <b>iTIP</b> messages (REQUEST, REPLY, CANCEL) are sent as .ics over email (iMIP). The organizer copy is authoritative; attendee REPLY only updates their own PARTSTAT.</p>', lvl: 'core' },
    { q: 'How do you shard the data?', a: '<p>Shard events by <b>calendar id</b>, so a user\'s views and sync hit one shard. Free/busy for N people is a scatter-gather across shards, which is why it reads the compact busy index rather than full events.</p>', lvl: 'deep' },
    { q: 'What changes when tzdata changes?', a: '<p>Future instances of series in that zone move in UTC while keeping their local time. Re-expand the busy index for affected zones and reschedule reminders. Past instances stay as they happened.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Java 17+: expand a weekly RRULE in the event\'s zone', lang: 'java',
      code: `import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

/** FREQ=WEEKLY;BYDAY=...;COUNT=n with EXDATEs and overrides (keyed by RECURRENCE-ID). */
public record WeeklySeries(LocalDateTime dtStart, ZoneId zone, Duration length,
                           Set<DayOfWeek> byDay, int count,
                           Set<LocalDateTime> exDates,
                           Map<LocalDateTime, LocalDateTime> overrides) {

  public record Occurrence(LocalDateTime recurrenceId, ZonedDateTime start) {}

  public List<Occurrence> expand(Instant from, Instant to) {
    List<Occurrence> out = new ArrayList<>();
    LocalDate week = dtStart.toLocalDate()
        .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));   // WKST=MO
    int generated = 0;
    while (generated < count && week.atStartOfDay(zone).toInstant().isBefore(to)) {
      for (DayOfWeek d : DayOfWeek.values()) {                       // MO..SU
        if (!byDay.contains(d) || generated >= count) continue;
        LocalDateTime local = week.plusDays(d.ordinal()).atTime(dtStart.toLocalTime());
        if (local.isBefore(dtStart)) continue;
        generated++;                                 // COUNT is applied before EXDATE
        if (exDates.contains(local)) continue;
        // Resolve the WALL-CLOCK time in the zone: DST changes move the UTC instant.
        ZonedDateTime start = ZonedDateTime.of(overrides.getOrDefault(local, local), zone);
        Instant s = start.toInstant();
        if (s.isBefore(to) && s.plus(length).isAfter(from)) out.add(new Occurrence(local, start));
      }
      week = week.plusWeeks(1);
    }
    out.sort(Comparator.comparing(Occurrence::start));
    return out;
  }
}`,
      note: '<code>ZonedDateTime.of</code> moves a time in a spring-forward gap later by the gap length and picks the earlier offset in an overlap. Serve it from a Spring <code>@Service</code> behind the events endpoint; for full RFC 5545 coverage use a library such as ical4j rather than extending this by hand.'
    },
    {
      title: 'Postgres 14+: busy index and a free-slot query', lang: 'sql',
      code: `CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE busy_instance (
  user_id   bigint     NOT NULL,
  event_id  uuid       NOT NULL,
  span      tstzrange  NOT NULL,            -- [start_utc, end_utc)
  PRIMARY KEY (user_id, event_id, span)
);
CREATE INDEX busy_by_user_span ON busy_instance USING gist (user_id, span);

-- Free slots of at least 60 minutes for users 1, 2, 3 inside a shared window.
WITH busy AS (
  SELECT range_agg(span) AS spans           -- union of all busy ranges (multirange)
  FROM busy_instance
  WHERE user_id = ANY (ARRAY[1, 2, 3])
    AND span && tstzrange('2026-03-18 13:00+00', '2026-03-18 16:00+00')
),
free AS (
  SELECT unnest(
           tstzmultirange(tstzrange('2026-03-18 13:00+00', '2026-03-18 16:00+00'))
           - coalesce(spans, '{}'::tstzmultirange)) AS slot
  FROM busy
)
SELECT lower(slot) AS starts, upper(slot) AS ends
FROM free
WHERE upper(slot) - lower(slot) >= interval '60 minutes'
ORDER BY starts;`,
      note: 'The window is the overlap of everyone\'s working hours, computed per date in each person\'s zone. Multiranges and <code>range_agg</code> need Postgres 14+.'
    }
  ],

  related: ['job-scheduler', 'notifications', 'collab-editing', 'hotel-booking', 'file-sync', 'message-queue']
});
