const STORAGE_KEY = 'memorytrail_v14_tours';
const state = {
  screen: 'home',
  builderMap: null,
  playerMap: null,
  builderMarker: null,
  builderCircle: null,
  playerMarker: null,
  geofenceCircle: null,
  userMarker: null,
  currentTour: null,
  stops: [],
  selectedLatLng: null,
  contentType: 'video',
  unlockType: 'photo',
  playingTour: null,
  playIndex: 0,
  arrived: false,
};

const qs = (id) => document.getElementById(id);
const screens = ['home', 'builder', 'library', 'player'];

function init() {
  bindHome();
  bindBuilder();
  bindLibrary();
  bindPlayer();
  renderCountdown();
  renderContentFields();
  renderUnlockFields();
  showScreen('home');
}

function showScreen(name) {
  state.screen = name;
  screens.forEach((screen) => qs(`screen-${screen}`).classList.toggle('active', screen === name));
  qs('backBtn').classList.toggle('hidden', name === 'home');
  if (name === 'builder') setTimeout(initBuilderMap, 50);
  if (name === 'player') setTimeout(initPlayerMap, 50);
  if (name === 'library') renderLibrary();
}

function bindHome() {
  qs('newTourBtn').addEventListener('click', startNewTour);
  qs('savedToursBtn').addEventListener('click', () => showScreen('library'));
  qs('backBtn').addEventListener('click', () => {
    if (state.screen === 'builder' || state.screen === 'library' || state.screen === 'player') showScreen('home');
  });
}

function startNewTour() {
  state.currentTour = null;
  state.stops = [];
  state.selectedLatLng = null;
  state.contentType = 'video';
  state.unlockType = 'photo';
  qs('tourTitle').value = '';
  qs('stopTitle').value = '';
  qs('stopRadius').value = '40';
  renderContentFields();
  renderUnlockFields();
  renderStops();
  updateBuilderSummary();
  showScreen('builder');
  clearBuilderSelection();
}

function initBuilderMap() {
  if (!state.builderMap) {
    state.builderMap = L.map('builderMap').setView([60.39299, 5.32415], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(state.builderMap);
    state.builderMap.on('click', (e) => {
      state.selectedLatLng = e.latlng;
      drawBuilderSelection();
    });
  }
  setTimeout(() => state.builderMap.invalidateSize(), 80);
}

function drawBuilderSelection() {
  if (!state.selectedLatLng) return;
  const radius = Number(qs('stopRadius').value);
  if (state.builderMarker) state.builderMarker.remove();
  if (state.builderCircle) state.builderCircle.remove();
  state.builderMarker = L.marker(state.selectedLatLng).addTo(state.builderMap);
  state.builderCircle = L.circle(state.selectedLatLng, { radius, color: '#d97242', fillColor: '#d97242', fillOpacity: 0.15 }).addTo(state.builderMap);
  qs('radiusPreview').textContent = `${radius} m`;
}

function clearBuilderSelection() {
  if (state.builderMarker) state.builderMarker.remove();
  if (state.builderCircle) state.builderCircle.remove();
  state.builderMarker = null;
  state.builderCircle = null;
}

function bindBuilder() {
  qs('stopRadius').addEventListener('change', drawBuilderSelection);
  qs('saveStopBtn').addEventListener('click', saveStop);
  qs('finishTourBtn').addEventListener('click', finishTour);

  qs('contentTypeChoices').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-content-type]');
    if (!btn) return;
    state.contentType = btn.dataset.contentType;
    document.querySelectorAll('#contentTypeChoices .choice').forEach((el) => el.classList.toggle('active', el === btn));
    renderContentFields();
  });

  qs('unlockTypeChoices').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-unlock-type]');
    if (!btn) return;
    state.unlockType = btn.dataset.unlockType;
    document.querySelectorAll('#unlockTypeChoices .choice').forEach((el) => el.classList.toggle('active', el === btn));
    renderUnlockFields();
  });
}

function renderContentFields() {
  const wrap = qs('contentFields');
  if (state.contentType === 'video') {
    wrap.innerHTML = `
      <label class="field mt12"><span>Videotekst / hint</span><textarea id="contentText" rows="4" placeholder="F.eks. Gå til husken vi alltid bruker."></textarea></label>
      <label class="field mt12"><span>Videolink (valgfritt)</span><input id="contentUrl" type="text" placeholder="https://..." /></label>`;
  } else if (state.contentType === 'image') {
    wrap.innerHTML = `
      <label class="field mt12"><span>Bildebeskrivelse</span><textarea id="contentText" rows="4" placeholder="Beskriv bildet eller legg inn et lite hint."></textarea></label>
      <label class="field mt12"><span>Bildelink (valgfritt)</span><input id="contentUrl" type="text" placeholder="https://..." /></label>`;
  } else if (state.contentType === 'riddle') {
    wrap.innerHTML = `
      <label class="field mt12"><span>Gåte</span><textarea id="contentText" rows="4" placeholder="Jeg står stille men viser vei. Hva er jeg?"></textarea></label>
      <label class="field mt12"><span>Riktig svar</span><input id="riddleAnswer" type="text" placeholder="F.eks. skilt" /></label>`;
  } else {
    wrap.innerHTML = `
      <label class="field mt12"><span>Historie / minne</span><textarea id="contentText" rows="5" placeholder="Her kan du skrive et minne eller fortelle hva som skjedde her."></textarea></label>`;
  }
}

function renderUnlockFields() {
  const wrap = qs('unlockFields');
  if (state.unlockType === 'photo') {
    wrap.innerHTML = `<p class="muted mt12">Når punktet er åpnet, må gjesten ta et bilde for å gå videre.</p>`;
  } else if (state.unlockType === 'answer') {
    wrap.innerHTML = `
      <label class="field mt12"><span>Hvilket svar går videre?</span><input id="unlockAnswer" type="text" placeholder="F.eks. skilt" /></label>`;
  } else {
    wrap.innerHTML = `<p class="muted mt12">Neste stopp åpnes automatisk når innholdet er lest eller sett.</p>`;
  }
}

function saveStop() {
  if (!state.selectedLatLng) return alert('Trykk på kartet for å velge et sted først.');
  const title = qs('stopTitle').value.trim() || `Stopp ${state.stops.length + 1}`;
  const radius = Number(qs('stopRadius').value);
  const contentText = qs('contentText')?.value.trim() || '';
  const contentUrl = qs('contentUrl')?.value.trim() || '';
  const riddleAnswer = qs('riddleAnswer')?.value.trim() || '';
  const unlockAnswer = qs('unlockAnswer')?.value.trim() || '';

  if (state.contentType === 'riddle' && !riddleAnswer) return alert('Skriv inn riktig svar på gåten.');
  if (state.unlockType === 'answer' && !unlockAnswer && !riddleAnswer) return alert('Skriv inn svar som skal låse opp neste stopp.');

  const stop = {
    id: crypto.randomUUID(),
    title,
    lat: state.selectedLatLng.lat,
    lng: state.selectedLatLng.lng,
    radius,
    contentType: state.contentType,
    contentText,
    contentUrl,
    riddleAnswer,
    unlockType: state.unlockType,
    unlockAnswer: unlockAnswer || riddleAnswer,
  };

  state.stops.push(stop);
  renderStops();
  updateBuilderSummary();
  resetStopForm();
  alert('Stopp lagret. Legg til neste hvis du vil.');
}

function resetStopForm() {
  state.selectedLatLng = null;
  clearBuilderSelection();
  qs('stopTitle').value = '';
  qs('contentText') && (qs('contentText').value = '');
  qs('contentUrl') && (qs('contentUrl').value = '');
  qs('riddleAnswer') && (qs('riddleAnswer').value = '');
  qs('unlockAnswer') && (qs('unlockAnswer').value = '');
}

function renderStops() {
  const list = qs('stopsList');
  if (!state.stops.length) {
    list.className = 'stops-list empty';
    list.textContent = 'Ingen stopp ennå.';
    return;
  }
  list.className = 'stops-list';
  list.innerHTML = state.stops.map((stop, i) => `
    <div class="stop-item">
      <strong>${i + 1}. ${escapeHtml(stop.title)}</strong>
      <div class="stop-meta">${labelContent(stop.contentType)} · ${labelUnlock(stop.unlockType)} · ${stop.radius} m</div>
      <div class="stop-actions">
        <button class="ghost" onclick="removeStop('${stop.id}')">Slett</button>
      </div>
    </div>
  `).join('');
}

window.removeStop = function(id) {
  state.stops = state.stops.filter((s) => s.id !== id);
  renderStops();
  updateBuilderSummary();
};

function updateBuilderSummary() {
  qs('stopCount').textContent = state.stops.length;
  qs('radiusPreview').textContent = `${qs('stopRadius').value} m`;
}

function finishTour() {
  const title = qs('tourTitle').value.trim();
  if (!title) return alert('Skriv inn navn på turen.');
  if (!state.stops.length) return alert('Legg til minst ett stopp først.');

  const tour = {
    id: state.currentTour?.id || crypto.randomUUID(),
    title,
    createdAt: new Date().toISOString(),
    stops: structuredClone(state.stops),
  };

  saveTour(tour);
  state.currentTour = tour;
  alert('Turen er lagret. Nå kan du åpne den, dele den eller spille den.');
  showScreen('library');
}

function getTours() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

function saveTour(tour) {
  const tours = getTours();
  const idx = tours.findIndex((t) => t.id === tour.id);
  if (idx >= 0) tours[idx] = tour; else tours.unshift(tour);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tours));
}

function bindLibrary() {
  qs('importBtn').addEventListener('click', importTour);
  qs('copyShareBtn').addEventListener('click', async () => {
    const value = qs('sharePayload').value;
    if (!value) return;
    await navigator.clipboard.writeText(value);
    alert('Kopiert.');
  });
}

function renderLibrary() {
  const tours = getTours();
  const list = qs('tourList');
  if (!tours.length) {
    list.className = 'tour-list empty';
    list.textContent = 'Ingen lagrede turer ennå.';
    return;
  }
  list.className = 'tour-list';
  list.innerHTML = tours.map(tour => `
    <div class="tour-item">
      <strong>${escapeHtml(tour.title)}</strong>
      <div class="tour-meta">${tour.stops.length} stopp</div>
      <div class="tour-actions">
        <button class="secondary" onclick="openTour('${tour.id}')">Rediger</button>
        <button class="primary" onclick="playTour('${tour.id}')">Bruk tur</button>
        <button class="ghost" onclick="shareTour('${tour.id}')">Del</button>
        <button class="ghost" onclick="deleteTour('${tour.id}')">Slett</button>
      </div>
    </div>
  `).join('');
}

window.openTour = function(id) {
  const tour = getTours().find(t => t.id === id);
  if (!tour) return;
  state.currentTour = tour;
  state.stops = structuredClone(tour.stops);
  qs('tourTitle').value = tour.title;
  renderStops();
  updateBuilderSummary();
  showScreen('builder');
};

window.shareTour = function(id) {
  const tour = getTours().find(t => t.id === id);
  if (!tour) return;
  qs('sharePayload').value = btoa(unescape(encodeURIComponent(JSON.stringify(tour))));
  alert('Tur lagt i feltet under. Kopier teksten og send den videre.');
};

window.deleteTour = function(id) {
  const tours = getTours().filter(t => t.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tours));
  renderLibrary();
};

function importTour() {
  const raw = qs('sharePayload').value.trim();
  if (!raw) return;
  try {
    const decoded = JSON.parse(decodeURIComponent(escape(atob(raw))));
    decoded.id = crypto.randomUUID();
    saveTour(decoded);
    qs('sharePayload').value = '';
    renderLibrary();
    alert('Tur importert.');
  } catch {
    alert('Kunne ikke importere. Bruk delingskoden fra appen.');
  }
}

function bindPlayer() {
  qs('locateBtn').addEventListener('click', locateUser);
  qs('simulateArrivalBtn').addEventListener('click', () => unlockStop(true));
  qs('playAgainBtn').addEventListener('click', () => startPlaying(state.playingTour));
}

window.playTour = function(id) {
  const tour = getTours().find(t => t.id === id);
  if (!tour) return;
  startPlaying(tour);
};

function startPlaying(tour) {
  state.playingTour = structuredClone(tour);
  state.playIndex = 0;
  state.arrived = false;
  qs('playerTourTitle').textContent = tour.title;
  qs('completeCard').classList.add('hidden');
  qs('unlockCard').classList.remove('hidden');
  showScreen('player');
  renderCurrentStop();
}

function initPlayerMap() {
  if (!state.playerMap) {
    state.playerMap = L.map('playerMap').setView([60.39299, 5.32415], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(state.playerMap);
  }
  setTimeout(() => state.playerMap.invalidateSize(), 80);
}

function renderCurrentStop() {
  const tour = state.playingTour;
  const stop = tour.stops[state.playIndex];
  if (!stop) return finishPlay();

  qs('playerProgress').textContent = `Stopp ${state.playIndex + 1} av ${tour.stops.length}`;
  qs('currentStopTitle').textContent = stop.title;
  qs('arrivalBanner').classList.add('hidden');
  qs('distanceText').textContent = 'Gå til punktet for å låse opp innholdet.';
  qs('contentReveal').classList.add('locked');
  qs('contentOutput').innerHTML = '<p class="muted">Innholdet låses opp når du kommer frem.</p>';
  qs('unlockOutput').innerHTML = '<p class="muted">Vent til du er ved punktet.</p>';
  state.arrived = false;

  if (state.playerMarker) state.playerMarker.remove();
  if (state.geofenceCircle) state.geofenceCircle.remove();
  state.playerMarker = L.marker([stop.lat, stop.lng]).addTo(state.playerMap);
  state.geofenceCircle = L.circle([stop.lat, stop.lng], { radius: stop.radius, color: '#d97242', fillColor: '#d97242', fillOpacity: 0.12 }).addTo(state.playerMap);
  state.playerMap.setView([stop.lat, stop.lng], 15);
}

function locateUser() {
  if (!navigator.geolocation) return alert('Denne nettleseren støtter ikke posisjon.');
  navigator.geolocation.getCurrentPosition((pos) => {
    const latlng = [pos.coords.latitude, pos.coords.longitude];
    if (state.userMarker) state.userMarker.remove();
    state.userMarker = L.marker(latlng).addTo(state.playerMap);
    state.playerMap.setView(latlng, 16);
    const stop = state.playingTour.stops[state.playIndex];
    const dist = state.playerMap.distance(latlng, [stop.lat, stop.lng]);
    qs('distanceText').textContent = `Du er ca. ${Math.round(dist)} meter unna.`;
    if (dist <= stop.radius) unlockStop(false);
  }, () => alert('Fikk ikke hentet posisjon.'));
}

function unlockStop(simulated) {
  const stop = state.playingTour.stops[state.playIndex];
  state.arrived = true;
  qs('arrivalBanner').classList.remove('hidden');
  qs('distanceText').textContent = simulated ? 'Simulert ankomst for testing.' : 'Du er inne i geofence-sonen.';
  qs('contentReveal').classList.remove('locked');
  qs('contentOutput').innerHTML = renderStopContent(stop);
  qs('unlockOutput').innerHTML = renderUnlockUI(stop);
  bindUnlockUI(stop);
}

function renderStopContent(stop) {
  if (stop.contentType === 'video') {
    return `<div class="content-box"><strong>Video-hint</strong><p>${escapeHtml(stop.contentText || 'Ingen tekst lagt til.')}</p>${stop.contentUrl ? `<div class="video-thumb">🎥 <a href="${escapeAttr(stop.contentUrl)}" target="_blank">Åpne video</a></div>` : ''}</div>`;
  }
  if (stop.contentType === 'image') {
    return `<div class="content-box"><strong>Bilde</strong><p>${escapeHtml(stop.contentText || 'Ingen beskrivelse lagt til.')}</p>${stop.contentUrl ? `<div class="image-thumb">🖼️ <a href="${escapeAttr(stop.contentUrl)}" target="_blank">Åpne bilde</a></div>` : ''}</div>`;
  }
  if (stop.contentType === 'riddle') {
    return `<div class="content-box"><strong>Gåte</strong><p>${escapeHtml(stop.contentText)}</p></div>`;
  }
  return `<div class="content-box"><strong>Historie</strong><p>${escapeHtml(stop.contentText)}</p></div>`;
}

function renderUnlockUI(stop) {
  if (stop.unlockType === 'photo') {
    return `<div class="unlock-inline"><input id="proofPhoto" type="file" accept="image/*" /><button id="submitProofBtn" class="primary">Bruk bildet og gå videre</button></div>`;
  }
  if (stop.unlockType === 'answer') {
    return `<div class="unlock-inline"><input id="answerInput" type="text" placeholder="Skriv inn svar" /><button id="submitAnswerBtn" class="primary">Sjekk svar</button></div>`;
  }
  return `<button id="nextStopBtn" class="primary">Gå til neste stopp</button>`;
}

function bindUnlockUI(stop) {
  if (stop.unlockType === 'photo') {
    qs('submitProofBtn').addEventListener('click', () => {
      if (!qs('proofPhoto').files.length) return alert('Velg et bilde først.');
      nextStop();
    });
  } else if (stop.unlockType === 'answer') {
    qs('submitAnswerBtn').addEventListener('click', () => {
      const answer = (qs('answerInput').value || '').trim().toLowerCase();
      if (!answer) return;
      if (answer === (stop.unlockAnswer || '').trim().toLowerCase()) {
        nextStop();
      } else {
        alert('Ikke riktig svar ennå.');
      }
    });
  } else {
    qs('nextStopBtn').addEventListener('click', nextStop);
  }
}

function nextStop() {
  state.playIndex += 1;
  if (state.playIndex >= state.playingTour.stops.length) return finishPlay();
  renderCurrentStop();
}

function finishPlay() {
  qs('completeCard').classList.remove('hidden');
  qs('unlockCard').classList.add('hidden');
  qs('contentOutput').innerHTML = '<div class="content-box"><strong>Ferdig</strong><p>Du har fullført hele turen.</p></div>';
  qs('currentStopTitle').textContent = 'Turen er fullført';
  qs('playerProgress').textContent = '';
  qs('arrivalBanner').classList.add('hidden');
  qs('distanceText').textContent = 'Bra jobba.';
}

function renderCountdown() {
  const nextBirthday = new Date();
  nextBirthday.setMonth(4, 1);
  nextBirthday.setHours(0,0,0,0);
  if (nextBirthday < new Date()) nextBirthday.setFullYear(nextBirthday.getFullYear() + 1);
  const days = Math.ceil((nextBirthday - new Date()) / (1000 * 60 * 60 * 24));
  qs('countdownText').textContent = `Bursdag – ${days} dager igjen`;
}

function labelContent(type) {
  return ({ video: 'Video', image: 'Bilde', riddle: 'Gåte', story: 'Historie' })[type] || type;
}
function labelUnlock(type) {
  return ({ photo: 'Ta bilde', answer: 'Skriv svar', auto: 'Automatisk' })[type] || type;
}
function escapeHtml(str = '') {
  return str.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function escapeAttr(str = '') { return escapeHtml(str); }

init();
