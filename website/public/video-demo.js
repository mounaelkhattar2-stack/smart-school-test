'use strict';
(() => {
  const db = new Proxy(Object.create(null), { get(_target, property) {
    const client = window.getSmartSchoolSupabase?.();
    if (!client) throw new Error(window.smartSchoolTestConfigError || 'Client Supabase TEST indisponible. Vérifiez la configuration TEST puis rechargez la page.');
    const value = client[property];
    return typeof value === 'function' ? value.bind(client) : value;
  } });

  const expectedStudents = [
    { id: 'TEST-STUDENT-MOHAMED-AMINE', name: 'Mohamed Amin' },
    { id: 'TEST-STUDENT-YASSER', name: 'Yasser' },
  ];
  const dashboardRoot = document.querySelector('#admin-content, #teacher-content, #parent-content');
  if (!dashboardRoot) return;
  const root = document.createElement('div');
  root.id = 'video-demo-root';
  dashboardRoot.parentElement.insertBefore(root, dashboardRoot);
  const isDirectionDashboard = Boolean(document.querySelector('#admin-app'));
  const initialView = location.hash.match(/^#\/direction\/([a-z]+)$/)?.[1] || 'dashboard';
  root.hidden = isDirectionDashboard && initialView !== 'dashboard';
  window.setSmartSchoolVideoDemoView = view => {
    if (isDirectionDashboard) root.hidden = view !== 'dashboard';
  };

  let profile = null;
  let channel = null;
  let data = null;
  let refreshTimer = null;
  let actionPending = false;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
  const dateLabel = value => value
    ? new Intl.DateTimeFormat('fr-MA', { dateStyle: 'long', timeZone: 'Africa/Casablanca' })
      .format(new Date(`${value}T12:00:00+01:00`))
    : '—';
  const timeLabel = value => value
    ? new Intl.DateTimeFormat('fr-MA', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Casablanca' })
      .format(new Date(value))
    : '';
  const statusText = status => ({
    NOT_RECORDED: 'EN ATTENTE', ABSENT: 'ABSENT', PRESENT: 'PRÉSENT',
  })[status] || 'INDISPONIBLE';
  const studentById = id => data.students.find(student => student.student_id === id);
  const attendanceFor = (studentId, occurrenceId) => data.attendance.find(row =>
    row.student_id === studentId && row.occurrence_id === occurrenceId);
  const currentYasser = () => attendanceFor(data.state.yasser_student_id, data.state.current_occurrence_id);

  function render() {
    const state = data?.state;
    if (!state || !Array.isArray(data.students)) {
      root.innerHTML = '<section class="video-demo-panel"><h2>Démonstration par empreinte</h2><p class="video-demo-error">Les données TEST persistantes ne sont pas disponibles.</p></section>';
      return;
    }
    const current = currentYasser();
    const yasserPresent = current?.status === 'PRESENT';
    const latestDenied = data.scanEvents.find(event => event.student_id === state.yasser_student_id && event.result === 'REVIEW_REQUIRED');
    const latestAuthorization = data.decisionEvents.find(event => event.action === 'AUTORISEE');
    const authorizedPending = !yasserPresent && Boolean(latestAuthorization) &&
      (!latestDenied || Date.parse(latestAuthorization.created_at) >= Date.parse(latestDenied.received_at));
    const yasserStatus = yasserPresent
      ? 'PRÉSENT'
      : authorizedPending
        ? 'AUTORISÉ — EN ATTENTE DU DOIGT'
        : latestDenied
          ? 'ABSENT — DIRECTION'
          : statusText(current?.status);
    const heading = profile.role === 'PARENT'
      ? 'Historique des présences'
      : profile.role === 'TEACHER'
        ? 'Séance actuelle · présence par empreinte'
        : 'Démonstration par empreinte';

    let body = '';
    if (profile.role === 'PARENT') {
      if (profile.student_id !== state.yasser_student_id) {
        body = '<p class="video-demo-error">Ce compte parent n’est pas lié à l’élève de la démonstration.</p>';
      } else {
        const previous = attendanceFor(state.yasser_student_id, state.previous_occurrence_id);
        body = `<p class="video-demo-session">${esc(state.class_id)} · ${esc(dateLabel(state.demo_current_date))}</p>
          <table class="video-demo-table"><thead><tr><th>Séance</th><th>Date</th><th>Présence</th><th>Heure</th></tr></thead><tbody>
          <tr><td>Séance précédente</td><td>${esc(dateLabel(state.previous_date))}</td><td><span class="video-demo-status ${previous?.status === 'ABSENT' ? 'is-absent' : 'is-present'}">${esc(statusText(previous?.status))}</span></td><td>—</td></tr>
          <tr><td>Séance actuelle</td><td>${esc(dateLabel(state.demo_current_date))}</td><td><span class="video-demo-status ${current?.status === 'PRESENT' ? 'is-present' : current?.status === 'ABSENT' ? 'is-absent' : 'is-pending'}">${esc(statusText(current?.status))}</span></td><td>${esc(timeLabel(current?.recorded_at))}</td></tr>
          </tbody></table>`;
      }
    } else {
      const rows = expectedStudents.map(expected => {
        const student = studentById(expected.id);
        const record = attendanceFor(expected.id, state.current_occurrence_id);
        const label = expected.id === state.yasser_student_id ? yasserStatus : statusText(record?.status);
        const cls = label.includes('PRÉSENT') ? 'is-present' : label.includes('ABSENT') ? 'is-absent' : 'is-pending';
        return `<tr><td>${esc(student?.full_name || expected.name)}</td><td><span class="video-demo-status ${cls}">${esc(label)}</span></td><td>${esc(timeLabel(record?.recorded_at))}</td></tr>`;
      }).join('');
      body = `<p class="video-demo-session">TEST-CLASS-01 · ${esc(dateLabel(state.demo_current_date))}</p>
        <table class="video-demo-table"><thead><tr><th>Élève</th><th>Présence</th><th>Heure</th></tr></thead><tbody>${rows}</tbody></table>`;
      if (profile.role === 'DIRECTION') {
        const canAuthorize = Boolean(latestDenied) && !yasserPresent && !authorizedPending && data.pendingDecision?.status === 'EN_ATTENTE';
        const scanRows = data.scanEvents.slice(0, 6).map(event => {
          const name = studentById(event.student_id)?.full_name || 'Empreinte non reconnue';
          const label = event.result === 'REVIEW_REQUIRED'
            ? 'Refusée · autorisation Direction requise'
            : event.result === 'CONFIRMED'
              ? 'Présence confirmée'
              : event.result === 'ALREADY_RECORDED'
                ? 'Déjà présent'
                : 'Scan refusé';
          return `<li><strong>${esc(name)}</strong><span>${esc(label)}</span><time>${esc(timeLabel(event.received_at))}</time></li>`;
        }).join('');
        body += `<div class="video-demo-actions">
          ${canAuthorize ? '<button class="video-demo-button" data-video-demo-action="authorize">AUTORISER L’ENTRÉE</button>' : ''}
          <button class="video-demo-button video-demo-button-quiet" data-video-demo-action="reset">RÉINITIALISER LA DÉMONSTRATION</button>
          <p class="video-demo-message" aria-live="polite"></p>
        </div>
        <section class="video-demo-events"><h3>Scans de la séance actuelle</h3>${scanRows ? `<ul>${scanRows}</ul>` : '<p>Aucun scan enregistré pour cette séance.</p>'}</section>`;
      }
    }

    root.innerHTML = `<section class="video-demo-panel" id="video-demo-panel"><div class="video-demo-heading"><div><p class="video-demo-eyebrow">SMART SCHOOL TEST</p><h2>${esc(heading)}</h2></div><span class="video-demo-live">État enregistré</span></div>${body}</section>`;
  }

  async function loadData() {
    const { data: state, error: stateError } = await db.from('video_demo_state')
      .select('demo_id,class_id,device_id,lesson_id,yasser_student_id,previous_occurrence_id,current_occurrence_id,previous_date,demo_current_date,reset_at')
      .eq('demo_id', 'SMART_SCHOOL_TEST_VIDEO_DEMO').maybeSingle();
    if (stateError || !state) throw new Error('La session vidéo TEST n’est pas initialisée.');
    const ids = profile.role === 'PARENT' ? [profile.student_id] : expectedStudents.map(student => student.id);
    const { data: students, error: studentsError } = await db.from('students')
      .select('student_id,full_name,class_id,class_number').in('student_id', ids);
    if (studentsError || !Array.isArray(students) || students.length !== ids.length) throw new Error('Le roster TEST ne correspond pas aux comptes autorisés.');
    if (profile.role === 'PARENT' && (profile.student_id !== state.yasser_student_id || students[0]?.student_id !== 'TEST-STUDENT-YASSER')) {
      throw new Error('Le compte parent TEST n’est pas lié à Yasser.');
    }
    const occurrenceIds = [state.previous_occurrence_id, state.current_occurrence_id];
    const { data: attendance, error: attendanceError } = await db.from('attendance')
      .select('attendance_id,occurrence_id,student_id,student_name,status,recorded_at,access_status')
      .in('occurrence_id', occurrenceIds).in('student_id', ids);
    if (attendanceError) throw new Error('Les présences enregistrées ne sont pas disponibles.');
    let scanEvents = [];
    let pendingDecision = null;
    if (profile.role === 'DIRECTION' || profile.role === 'TEACHER') {
      const [scanResult, decisionResult] = await Promise.all([
        db.from('device_scan_events').select('event_id,student_id,result,received_at')
          .eq('device_id', state.device_id).eq('occurrence_id', state.current_occurrence_id)
          .order('received_at', { ascending: false }).limit(12),
        profile.role === 'DIRECTION'
          ? db.from('entry_decisions').select('decision_id,student_id,status,authorized_lesson_id,authorized_lesson_date,authorized_by,decided_at')
            .eq('absence_attendance_id', 'ATT-TEST-VIDEO-PREV-YASSER')
            .order('decided_at', { ascending: false, nullsFirst: true }).limit(1)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (scanResult.error || decisionResult.error) throw new Error('Les décisions et scans de la démonstration ne sont pas disponibles.');
      scanEvents = scanResult.data || [];
      pendingDecision = decisionResult.data?.[0] || null;
    }
    let decisionEvents = [];
    if (profile.role !== 'PARENT') {
      const { data: events, error: eventsError } = await db.from('entry_decision_events')
        .select('decision_id,action,created_at,authorized_lesson_id,authorized_lesson_date')
        .eq('authorized_lesson_id', state.lesson_id).eq('authorized_lesson_date', state.demo_current_date)
        .order('created_at', { ascending: false }).limit(20);
      if (eventsError) throw new Error('L’historique d’autorisation n’est pas disponible.');
      decisionEvents = events || [];
    }
    data = { state, students, attendance: attendance || [], scanEvents, pendingDecision, decisionEvents };
  }

  async function refresh() {
    try {
      await loadData();
      render();
    } catch (error) {
      root.innerHTML = `<section class="video-demo-panel"><h2>Démonstration par empreinte</h2><p class="video-demo-error">${esc(error.message || 'Données TEST indisponibles.')}</p></section>`;
    }
  }

  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 180);
  }

  root.addEventListener('click', async event => {
    const button = event.target.closest('[data-video-demo-action]');
    if (!button || profile?.role !== 'DIRECTION' || actionPending) return;
    const action = button.dataset.videoDemoAction;
    if (action === 'reset' && !window.confirm('Réinitialiser uniquement les présences, scans et autorisations de cette démonstration TEST ? Les comptes et les gabarits AS608 ne seront pas modifiés.')) return;
    actionPending = true;
    button.disabled = true;
    const message = root.querySelector('.video-demo-message');
    if (message) message.textContent = 'Enregistrement…';
    try {
      const body = action === 'authorize' ? { action: 'authorize_yasser' } : { action: 'reset_demo', confirmed: true };
      const { data: result, error } = await db.functions.invoke('video-demo-management', { body });
      if (error || !result?.ok) throw new Error('La demande n’a pas été enregistrée.');
      await refresh();
    } catch (error) {
      const currentMessage = root.querySelector('.video-demo-message');
      if (currentMessage) currentMessage.textContent = error.message || 'Action impossible. Réessayez.';
    } finally {
      actionPending = false;
      const currentButton = root.querySelector(`[data-video-demo-action="${action}"]`);
      if (currentButton) currentButton.disabled = false;
    }
  });

  async function start() {
    try {
      const { data: { session } } = await db.auth.getSession();
      if (!session) return;
      const { data, error } = await db.from('profiles')
        .select('role,status,student_id').eq('id', session.user.id).single();
      if (error || !data || data.status !== 'ACTIVE' || !['DIRECTION', 'TEACHER', 'PARENT'].includes(data.role)) return;
      profile = data;
      await refresh();
      channel = db.channel(`video-demo-${profile.role.toLowerCase()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'video_demo_state' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'entry_decision_events' }, scheduleRefresh);
      if (profile.role === 'DIRECTION' || profile.role === 'TEACHER') {
        channel.on('postgres_changes', { event: '*', schema: 'public', table: 'device_scan_events' }, scheduleRefresh);
      }
      channel.subscribe();
      window.addEventListener('pagehide', () => { if (channel) db.removeChannel(channel); }, { once: true });
    } catch (error) {
      root.innerHTML = `<section class="video-demo-panel"><h2>Démonstration par empreinte</h2><p class="video-demo-error">${esc(error.message || 'Client Supabase TEST ou session de démonstration indisponible.')}</p></section>`;
    }
  }

  start();
})();
