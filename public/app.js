const connectionForm = document.querySelector('#connection-form');
const organizationInput = document.querySelector('#organization');
const patInput = document.querySelector('#pat');
const connectButton = document.querySelector('#connect-button');
const forgetButton = document.querySelector('#forget-button');
const projectSelect = document.querySelector('#project');
const teamSelect = document.querySelector('#team');
const iterationSelect = document.querySelector('#iteration');
const storyButton = document.querySelector('#story-button');
const storyFilter = document.querySelector('#story-filter');
const storyPickerSummary = document.querySelector('#story-picker-summary');
const storyOptions = document.querySelector('#story-options');

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle('error', isError);
}

async function request(path, options) {
  const response = await fetch(path, options);
  let result;
  try {
    result = await response.json();
  } catch {
    result = {};
  }
  if (!response.ok) {
    throw new Error(result.error || `Permintaan gagal (HTTP ${response.status}).`);
  }
  return result;
}

function setOptions(select, items, placeholder, getValue, getLabel) {
  select.replaceChildren(new Option(placeholder, ''));
  for (const item of items) {
    select.add(new Option(getLabel(item), getValue(item)));
  }
  select.disabled = items.length === 0;
}

function setConnectionReady(ready) {
  projectSelect.disabled = !ready;
  teamSelect.disabled = true;
  iterationSelect.disabled = true;
  forgetButton.hidden = !ready;
  clearStoryOptions(
    ready ? 'Pilih project, team, dan sprint terlebih dahulu' : 'Hubungkan Azure DevOps terlebih dahulu'
  );
  if (!ready) {
    setOptions(projectSelect, [], 'Hubungkan Azure DevOps terlebih dahulu', () => '', () => '');
    setOptions(teamSelect, [], 'Pilih project terlebih dahulu', () => '', () => '');
    setOptions(iterationSelect, [], 'Pilih team terlebih dahulu', () => '', () => '');
  }
}

async function loadProjects() {
  const projects = await request('/api/projects');
  setOptions(projectSelect, projects, 'Pilih project', (item) => item.name, (item) => item.name);
  showMessage(document.querySelector('#selection-message'),
    `${projects.length} project berhasil dimuat.`);
}

async function loadTeams() {
  const message = document.querySelector('#selection-message');
  setOptions(teamSelect, [], 'Memuat team...', () => '', () => '');
  setOptions(iterationSelect, [], 'Pilih team terlebih dahulu', () => '', () => '');
  clearStoryOptions('Pilih sprint terlebih dahulu');
  try {
    const query = new URLSearchParams({ project: projectSelect.value });
    const teams = await request(`/api/teams?${query}`);
    setOptions(teamSelect, teams, 'Pilih team', (item) => item.name, (item) => item.name);
    showMessage(message, `${teams.length} team berhasil dimuat.`);
  } catch (error) {
    setOptions(teamSelect, [], 'Team gagal dimuat', () => '', () => '');
    showMessage(message, error.message, true);
  }
}

async function loadIterations() {
  const message = document.querySelector('#selection-message');
  setOptions(iterationSelect, [], 'Memuat sprint...', () => '', () => '');
  clearStoryOptions('Pilih sprint terlebih dahulu');
  try {
    const query = new URLSearchParams({
      project: projectSelect.value,
      team: teamSelect.value
    });
    const iterations = await request(`/api/iterations?${query}`);
    setOptions(iterationSelect, iterations, 'Pilih sprint', (item) => item.path,
      (item) => item.name);
    showMessage(message, `${iterations.length} sprint berhasil dimuat.`);
  } catch (error) {
    setOptions(iterationSelect, [], 'Sprint gagal dimuat', () => '', () => '');
    showMessage(message, error.message, true);
  }
}

function clearStoryOptions(summary, message = '') {
  storyFilter.value = '';
  storyFilter.disabled = true;
  storyOptions.replaceChildren();
  storyPickerSummary.textContent = summary;
  storyButton.disabled = true;
  document.querySelector('#story-details').replaceChildren();
  showMessage(document.querySelector('#story-message'), '');
  showMessage(document.querySelector('#story-options-message'), message);
}

function getSelectedStoryIds() {
  return [...storyOptions.querySelectorAll('input[type="checkbox"]:checked')]
    .map((checkbox) => Number(checkbox.value));
}

function updateStorySelection() {
  const selectedIds = getSelectedStoryIds();
  storyPickerSummary.textContent = selectedIds.length > 0
    ? `${selectedIds.length} User Story dipilih`
    : 'Pilih satu atau lebih User Story';
  storyButton.disabled = selectedIds.length === 0;
}

function renderStoryOptions(stories) {
  storyOptions.replaceChildren();
  for (const story of stories) {
    const label = document.createElement('label');
    label.className = 'story-option';
    label.dataset.search = `${story.id} ${story.title}`.toLowerCase();

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = String(story.id);
    checkbox.addEventListener('change', updateStorySelection);

    const title = document.createElement('span');
    title.textContent = `${story.id} — ${story.title}`;
    label.append(checkbox, title);
    storyOptions.append(label);
  }

  storyFilter.disabled = stories.length === 0;
  storyFilter.placeholder = stories.length > 0 ? 'Ketik ID atau judul' : 'Tidak ada User Story';
  storyPickerSummary.textContent = stories.length > 0
    ? `Pilih User Story (${stories.length} tersedia)`
    : 'Tidak ada User Story pada sprint ini';
  showMessage(document.querySelector('#story-options-message'),
    `${stories.length} User Story ditemukan untuk team dan sprint terpilih.`);
}

async function loadStoryOptions() {
  const project = projectSelect.value;
  const team = teamSelect.value;
  const iteration = iterationSelect.value;
  if (!project || !team || !iteration) {
    clearStoryOptions('Pilih project, team, dan sprint terlebih dahulu');
    return;
  }

  clearStoryOptions('Memuat User Story...');
  try {
    const query = new URLSearchParams({ project, team, iteration });
    const stories = await request(`/api/story-options?${query}`);
    renderStoryOptions(stories);
  } catch (error) {
    clearStoryOptions('User Story gagal dimuat', error.message);
    document.querySelector('#story-options-message').classList.add('error');
  }
}

function addStoryField(container, label, value) {
  const field = document.createElement('div');
  field.className = 'story-field';
  const heading = document.createElement('h3');
  heading.textContent = label;
  const content = document.createElement('pre');
  content.textContent = value || 'Tidak tersedia';
  field.append(heading, content);
  container.append(field);
}

function renderStories(stories) {
  const container = document.querySelector('#story-details');
  container.replaceChildren();
  for (const story of stories) {
    const article = document.createElement('article');
    article.className = 'story-field';
    const heading = document.createElement('h3');
    heading.textContent = `${story.id} — ${story.title}`;
    article.append(heading);
    addStoryField(article, 'Deskripsi', story.description);
    addStoryField(article, 'Acceptance criteria', story.acceptanceCriteria);
    addStoryField(article, 'Tags', story.tags);
    addStoryField(article, 'Iteration path User Story', story.iterationPath);

    const taskHeading = document.createElement('h4');
    taskHeading.textContent = `Child tasks yang sudah ada (${story.childTasks.length})`;
    const taskList = document.createElement('ul');
    for (const task of story.childTasks) {
      const item = document.createElement('li');
      item.textContent = `${task.id} — ${task.title} (${task.type})`;
      taskList.append(item);
    }
    if (story.childTasks.length === 0) {
      const item = document.createElement('li');
      item.textContent = 'Belum ada child task.';
      taskList.append(item);
    }
    article.append(taskHeading, taskList);
    container.append(article);
  }
}

connectionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#connection-message');
  const payload = {
    organization: organizationInput.value.trim(),
    pat: patInput.value
  };
  patInput.value = '';
  connectButton.disabled = true;
  showMessage(message, 'Menguji koneksi dan menyimpan PAT dengan aman...');
  try {
    const connection = await request('/api/connection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    organizationInput.value = connection.organization;
    setConnectionReady(true);
    await loadProjects();
    showMessage(message, `Terhubung ke ${connection.organization}. PAT disimpan di Windows Credential Manager.`);
  } catch (error) {
    setConnectionReady(false);
    showMessage(message, error.message, true);
  } finally {
    connectButton.disabled = false;
  }
});

forgetButton.addEventListener('click', async () => {
  if (!window.confirm('Hapus PAT tersimpan dari Windows Credential Manager?')) {
    return;
  }
  try {
    await request('/api/connection', { method: 'DELETE' });
    organizationInput.value = '';
    setConnectionReady(false);
    showMessage(document.querySelector('#connection-message'), 'Koneksi dan PAT tersimpan telah dihapus.');
  } catch (error) {
    showMessage(document.querySelector('#connection-message'), error.message, true);
  }
});

projectSelect.addEventListener('change', loadTeams);
teamSelect.addEventListener('change', loadIterations);
iterationSelect.addEventListener('change', loadStoryOptions);

storyFilter.addEventListener('input', () => {
  const filter = storyFilter.value.trim().toLowerCase();
  for (const option of storyOptions.querySelectorAll('.story-option')) {
    option.hidden = !option.dataset.search.includes(filter);
  }
});

storyButton.addEventListener('click', async () => {
  const message = document.querySelector('#story-message');
  const ids = getSelectedStoryIds();
  storyButton.disabled = true;
  showMessage(message, `Memuat detail ${ids.length} User Story...`);
  try {
    const stories = await request('/api/stories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project: projectSelect.value,
        ids
      })
    });
    renderStories(stories);
    showMessage(message, `${stories.length} User Story berhasil dimuat.`);
  } catch (error) {
    showMessage(message, error.message, true);
  } finally {
    storyButton.disabled = getSelectedStoryIds().length === 0;
  }
});

setConnectionReady(false);
request('/api/connection')
  .then(async (connection) => {
    if (!connection.organization) {
      return;
    }
    organizationInput.value = connection.organization;
    setConnectionReady(true);
    await loadProjects();
  })
  .catch((error) => showMessage(document.querySelector('#connection-message'), error.message, true));
