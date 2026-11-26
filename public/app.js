const connectionForm = document.querySelector('#connection-form');
const organizationInput = document.querySelector('#organization');
const patInput = document.querySelector('#pat');
const connectButton = document.querySelector('#connect-button');
const forgetButton = document.querySelector('#forget-button');
const projectSelect = document.querySelector('#project');
const teamSelect = document.querySelector('#team');
const iterationSelect = document.querySelector('#iteration');
const storyForm = document.querySelector('#story-form');
const storyButton = document.querySelector('#story-button');
const storyIdInput = document.querySelector('#story-id');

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
  storyButton.disabled = true;
  forgetButton.hidden = !ready;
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
  storyButton.disabled = true;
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
  storyButton.disabled = false;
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

function renderStory(story) {
  const container = document.querySelector('#story-details');
  container.replaceChildren();
  const heading = document.createElement('h3');
  heading.textContent = `${story.id} — ${story.title}`;
  container.append(heading);
  addStoryField(container, 'Deskripsi', story.description);
  addStoryField(container, 'Acceptance criteria', story.acceptanceCriteria);
  addStoryField(container, 'Tags', story.tags);
  addStoryField(container, 'Iteration path User Story', story.iterationPath);

  const taskHeading = document.createElement('h3');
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
  container.append(taskHeading, taskList);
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

storyForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#story-message');
  const container = document.querySelector('#story-details');
  container.replaceChildren();
  storyButton.disabled = true;
  try {
    const query = new URLSearchParams({
      project: projectSelect.value,
      id: storyIdInput.value.trim()
    });
    renderStory(await request(`/api/story?${query}`));
    showMessage(message, 'User Story berhasil dimuat.');
  } catch (error) {
    showMessage(message, error.message, true);
  } finally {
    storyButton.disabled = false;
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
