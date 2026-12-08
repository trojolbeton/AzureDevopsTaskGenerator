const connectionForm = document.querySelector('#connection-form');
const organizationInput = document.querySelector('#organization');
const patInput = document.querySelector('#pat');
const connectButton = document.querySelector('#connect-button');
const forgetButton = document.querySelector('#forget-button');
const copilotConnectionForm = document.querySelector('#copilot-connection-form');
const githubPatInput = document.querySelector('#github-pat');
const saveCopilotPatButton = document.querySelector('#save-copilot-pat-button');
const testCopilotConnectionButton = document.querySelector('#test-copilot-connection-button');
const forgetCopilotPatButton = document.querySelector('#forget-copilot-pat-button');
const configTabs = [...document.querySelectorAll('[role="tab"]')];
const projectSelect = document.querySelector('#project');
const teamSelect = document.querySelector('#team');
const teamPicker = document.querySelector('#team-picker');
const teamSummary = document.querySelector('#team-summary');
const teamFilter = document.querySelector('#team-filter');
const teamOptions = document.querySelector('#team-options');
const iterationSelect = document.querySelector('#iteration');
const iterationPicker = document.querySelector('#iteration-picker');
const iterationSummary = document.querySelector('#iteration-summary');
const iterationFilter = document.querySelector('#iteration-filter');
const iterationOptions = document.querySelector('#iteration-options');
const storyButton = document.querySelector('#story-button');
const generateButton = document.querySelector('#generate-button');
const generationForm = document.querySelector('#generation-form');
const taskMode = document.querySelector('#task-mode');
const perStoryOptions = document.querySelector('#per-story-options');
const sprintOptions = document.querySelector('#sprint-options');
const generationProgress = document.querySelector('#generation-progress');
const storyPickerSummary = document.querySelector('#story-picker-summary');
const storyOptions = document.querySelector('#story-options');
let availableTeams = [];
let availableIterations = [];
let loadedStories = [];
let generationVersion = 0;

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle('error', isError);
}

function activateConfigTab(tab, moveFocus = false) {
  for (const candidate of configTabs) {
    const active = candidate === tab;
    candidate.setAttribute('aria-selected', String(active));
    candidate.tabIndex = active ? 0 : -1;
    document.getElementById(candidate.getAttribute('aria-controls')).hidden = !active;
  }
  if (moveFocus) tab.focus();
}

for (const [index, tab] of configTabs.entries()) {
  tab.addEventListener('click', () => activateConfigTab(tab));
  tab.addEventListener('keydown', (event) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % configTabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + configTabs.length) % configTabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = configTabs.length - 1;
    else return;
    event.preventDefault();
    activateConfigTab(configTabs[nextIndex], true);
  });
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

function renderPickerOptions(container, searchInput, items, selectedValue, getValue, getLabel, getSearchText, onSelect) {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const matches = items.filter((item) => getSearchText(item).toLowerCase().includes(searchTerm));
  container.replaceChildren();
  if (matches.length === 0) {
    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'picker-empty';
    emptyMessage.textContent = items.length > 0 ? 'Tidak ada hasil yang cocok.' : 'Belum ada opsi.';
    container.append(emptyMessage);
    return;
  }

  for (const item of matches) {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'picker-option';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(getValue(item) === selectedValue));
    option.textContent = getLabel(item);
    option.addEventListener('click', () => onSelect(item));
    container.append(option);
  }
}

function renderTeamPicker() {
  const selectedTeam = availableTeams.find((item) => item.name === teamSelect.value);
  const disabled = availableTeams.length === 0;
  teamPicker.dataset.disabled = String(disabled);
  teamSummary.setAttribute('aria-disabled', String(disabled));
  teamSummary.textContent = selectedTeam?.name
    ?? (disabled ? 'Pilih project terlebih dahulu' : 'Cari atau pilih team');
  teamFilter.disabled = disabled;
  renderPickerOptions(
    teamOptions,
    teamFilter,
    availableTeams,
    teamSelect.value,
    (item) => item.name,
    (item) => item.name,
    (item) => item.name,
    (item) => {
      teamSelect.value = item.name;
      teamPicker.open = false;
      teamFilter.value = '';
      teamSelect.dispatchEvent(new Event('change'));
    }
  );
}

function renderIterationPicker() {
  const selectedIteration = availableIterations.find((item) => item.path === iterationSelect.value);
  const disabled = availableIterations.length === 0;
  iterationPicker.dataset.disabled = String(disabled);
  iterationSummary.setAttribute('aria-disabled', String(disabled));
  iterationSummary.textContent = selectedIteration?.name
    ?? (disabled ? 'Pilih team terlebih dahulu' : 'Cari atau pilih sprint');
  iterationFilter.disabled = disabled;
  renderPickerOptions(
    iterationOptions,
    iterationFilter,
    availableIterations,
    iterationSelect.value,
    (item) => item.path,
    (item) => item.name,
    (item) => `${item.name} ${item.path}`,
    (item) => {
      iterationSelect.value = item.path;
      iterationPicker.open = false;
      iterationFilter.value = '';
      iterationSelect.dispatchEvent(new Event('change'));
    }
  );
}

for (const [picker, searchInput] of [
  [teamPicker, teamFilter],
  [iterationPicker, iterationFilter]
]) {
  picker.querySelector('summary').addEventListener('click', (event) => {
    if (picker.dataset.disabled === 'true') {
      event.preventDefault();
    }
  });
  picker.addEventListener('toggle', () => {
    if (picker.open && !searchInput.disabled) {
      searchInput.focus();
    }
  });
}

function setConnectionReady(ready) {
  projectSelect.disabled = !ready;
  teamFilter.value = '';
  iterationFilter.value = '';
  availableTeams = [];
  availableIterations = [];
  setOptions(teamSelect, [], 'Pilih project terlebih dahulu', () => '', () => '');
  setOptions(iterationSelect, [], 'Pilih team terlebih dahulu', () => '', () => '');
  renderTeamPicker();
  renderIterationPicker();
  forgetButton.hidden = !ready;
  clearStoryOptions(
    ready ? 'Pilih project, team, dan sprint terlebih dahulu' : 'Hubungkan Azure DevOps terlebih dahulu'
  );
  if (!ready) {
    setOptions(projectSelect, [], 'Hubungkan Azure DevOps terlebih dahulu', () => '', () => '');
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
  availableTeams = [];
  teamFilter.value = '';
  availableIterations = [];
  iterationFilter.value = '';
  setOptions(teamSelect, [], 'Memuat team...', () => '', () => '');
  setOptions(iterationSelect, [], 'Pilih team terlebih dahulu', () => '', () => '');
  renderTeamPicker();
  renderIterationPicker();
  clearStoryOptions('Pilih sprint terlebih dahulu');
  try {
    const query = new URLSearchParams({ project: projectSelect.value });
    availableTeams = await request(`/api/teams?${query}`);
    setOptions(teamSelect, availableTeams, 'Pilih team', (item) => item.name, (item) => item.name);
    renderTeamPicker();
    showMessage(message, `${availableTeams.length} team berhasil dimuat.`);
  } catch (error) {
    setOptions(teamSelect, [], 'Team gagal dimuat', () => '', () => '');
    renderTeamPicker();
    showMessage(message, error.message, true);
  }
}

async function loadIterations() {
  const message = document.querySelector('#selection-message');
  availableIterations = [];
  iterationFilter.value = '';
  setOptions(iterationSelect, [], 'Memuat sprint...', () => '', () => '');
  renderIterationPicker();
  clearStoryOptions('Pilih sprint terlebih dahulu');
  try {
    const query = new URLSearchParams({
      project: projectSelect.value,
      team: teamSelect.value
    });
    availableIterations = await request(`/api/iterations?${query}`);
    setOptions(iterationSelect, availableIterations, 'Pilih sprint', (item) => item.path,
      (item) => item.name);
    renderIterationPicker();
    showMessage(message, `${availableIterations.length} sprint berhasil dimuat.`);
  } catch (error) {
    setOptions(iterationSelect, [], 'Sprint gagal dimuat', () => '', () => '');
    renderIterationPicker();
    showMessage(message, error.message, true);
  }
}

function clearStoryOptions(summary, message = '') {
  loadedStories = [];
  storyOptions.replaceChildren();
  storyPickerSummary.textContent = summary;
  storyButton.disabled = true;
  generateButton.disabled = true;
  document.querySelector('#story-details').replaceChildren();
  clearGenerationResults();
  showMessage(document.querySelector('#story-message'), '');
  showMessage(document.querySelector('#story-options-message'), message);
  showMessage(document.querySelector('#generation-message'), '');
}

function getSelectedStoryIds() {
  return [...storyOptions.querySelectorAll('input[type="checkbox"]:checked')]
    .map((checkbox) => Number(checkbox.value));
}

function updateStorySelection() {
  loadedStories = [];
  const selectedIds = getSelectedStoryIds();
  storyPickerSummary.textContent = selectedIds.length > 0
    ? `${selectedIds.length} User Story dipilih`
    : 'Pilih satu atau lebih User Story';
  storyButton.disabled = selectedIds.length === 0;
  generateButton.disabled = true;
  document.querySelector('#story-details').replaceChildren();
  clearGenerationResults();
  showMessage(document.querySelector('#generation-message'), '');
}

function renderStoryOptions(stories) {
  storyOptions.replaceChildren();
  for (const story of stories) {
    const label = document.createElement('label');
    label.className = 'story-option';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = String(story.id);
    checkbox.addEventListener('change', updateStorySelection);

    const title = document.createElement('span');
    title.textContent = `${story.id} — ${story.title}`;
    label.append(checkbox, title);
    storyOptions.append(label);
  }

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
  loadedStories = stories;
  generateButton.disabled = stories.length === 0;
  const container = document.querySelector('#story-details');
  container.replaceChildren();
  for (const story of stories) {
    const details = document.createElement('details');
    details.className = 'story-field story-detail';
    const summary = document.createElement('summary');
    summary.textContent = `${story.id} — ${story.title}`;
    details.append(summary);
    addStoryField(details, 'Deskripsi', story.description);
    addStoryField(details, 'Acceptance criteria', story.acceptanceCriteria);
    addStoryField(details, 'Tags', story.tags);
    addStoryField(details, 'Iteration path User Story', story.iterationPath);
    addStoryField(details, 'Story Points', story.storyPoints == null ? 'Tidak tersedia' : String(story.storyPoints));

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
    details.append(taskHeading, taskList);
    container.append(details);
  }
}

function addSuggestionList(container, headingText, values, emptyText) {
  const heading = document.createElement('h5');
  heading.textContent = headingText;
  container.append(heading);
  if (values.length === 0) {
    const empty = document.createElement('p');
    empty.textContent = emptyText;
    container.append(empty);
    return;
  }
  const list = document.createElement('ul');
  for (const value of values) {
    const item = document.createElement('li');
    item.textContent = value;
    list.append(item);
  }
  container.append(list);
}

function clearGenerationResults() {
  generationVersion++;
  generationProgress.hidden = true;
  document.querySelector('#task-suggestions').replaceChildren();
  const summary = document.querySelector('#generation-summary');
  summary.replaceChildren();
  summary.hidden = true;
}

function summarizeTasks(tasks) {
  let hours = 0;
  let complete = true;
  for (const task of tasks) {
    if (typeof task.estimate !== 'number' || !Number.isFinite(task.estimate)) {
      complete = false;
    } else {
      hours += task.estimate;
    }
  }
  return {
    count: tasks.length,
    hours: complete ? `${hours} jam` : 'estimasi jam belum lengkap'
  };
}

async function postTaskToAzure(storyId, task, button, status) {
  const idleLabel = button.textContent;
  button.disabled = true;
  button.classList.add('is-posting');
  button.textContent = 'Mengirim...';
  showMessage(status, '');
  status.hidden = true;

  try {
    const result = await request('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project: projectSelect.value,
        storyId,
        task
      })
    });
    button.textContent = result.created
      ? `Terkirim (#${result.id})`
      : `Sudah ada (#${result.id})`;
    button.dataset.workItemId = String(result.id);
    const story = loadedStories.find((item) => item.id === storyId);
    if (story && !story.childTasks.some((child) =>
      child.type.toLowerCase() === 'task'
      && child.title.trim().toLowerCase() === task.title.trim().toLowerCase()
    )) {
      story.childTasks.push({ id: result.id, title: task.title, type: 'Task' });
    }
    showMessage(
      status,
      result.created
        ? `Task berhasil dibuat di User Story ${storyId}.`
        : `Task dengan judul yang sama sudah ada di User Story ${storyId}.`
    );
    button.disabled = true;
  } catch (error) {
    button.textContent = idleLabel;
    showMessage(status, error.message, true);
    button.disabled = false;
  } finally {
    button.classList.remove('is-posting');
    status.hidden = false;
  }
}

function renderTaskSuggestions(suggestions) {
  const container = document.querySelector('#task-suggestions');
  container.replaceChildren();
  const total = summarizeTasks(suggestions.flatMap((suggestion) => suggestion.tasks));
  const summary = document.querySelector('#generation-summary');
  const totalTasks = document.createElement('p');
  totalTasks.textContent = `Jumlah task: ${total.count}`;
  const totalHours = document.createElement('p');
  totalHours.textContent = `Total estimasi: ${total.hours}`;
  summary.replaceChildren(totalTasks, totalHours);
  summary.hidden = false;
  const storiesById = new Map(loadedStories.map((story) => [story.id, story]));
  for (const suggestion of suggestions) {
    const story = storiesById.get(suggestion.storyId);
    const article = document.createElement('article');
    article.className = 'suggestion-card';
    const heading = document.createElement('h3');
    heading.textContent = `${suggestion.storyId} — ${story?.title ?? 'User Story'}`;
    const storyTotal = summarizeTasks(suggestion.tasks);
    const storySummary = document.createElement('p');
    storySummary.className = 'muted';
    storySummary.textContent = `${storyTotal.count} task · ${storyTotal.hours}`;
    article.append(heading, storySummary);

    for (const [index, task] of suggestion.tasks.entries()) {
      if (index > 0) {
        article.append(document.createElement('hr'));
      }
      const taskDetails = document.createElement('details');
      taskDetails.className = 'task-detail';
      const taskHeading = document.createElement('summary');
      taskHeading.textContent = task.title;
      const description = document.createElement('p');
      description.textContent = task.description;
      taskDetails.append(taskHeading, description);
      if (task.taskType !== null) {
        const type = document.createElement('p');
        type.textContent = `Jenis: ${task.taskType}`;
        taskDetails.append(type);
      }
      if (task.estimate !== null) {
        const estimate = document.createElement('p');
        estimate.textContent = `Estimasi: ${task.estimate} jam`;
        taskDetails.append(estimate);
      }
      addSuggestionList(taskDetails, 'Acceptance criteria terkait',
        task.relatedAcceptanceCriteria, 'Tidak ditentukan.');
      addSuggestionList(taskDetails, 'Asumsi atau pertanyaan',
        task.assumptions, 'Tidak ada.');
      const taskRow = document.createElement('div');
      taskRow.className = 'task-row';
      const postButton = document.createElement('button');
      postButton.type = 'button';
      postButton.className = 'task-post-button';
      const existingTask = story?.childTasks.find((child) =>
        child.type.toLowerCase() === 'task'
        && child.title.trim().toLowerCase() === task.title.trim().toLowerCase()
      );
      postButton.textContent = 'Post ke Azure';
      const existingIndicator = document.createElement('p');
      existingIndicator.className = 'task-existing-indicator';
      existingIndicator.setAttribute('role', 'status');
      existingIndicator.hidden = !existingTask;
      if (existingTask) {
        existingIndicator.textContent =
          `Task dengan judul yang sama sudah ada (#${existingTask.id}). Anda tetap dapat mem-post task ini.`;
      }
      const postStatus = document.createElement('p');
      postStatus.className = 'task-post-status';
      postStatus.setAttribute('role', 'status');
      postStatus.setAttribute('aria-live', 'polite');
      postStatus.hidden = true;
      postButton.addEventListener('click', () =>
        postTaskToAzure(suggestion.storyId, task, postButton, postStatus));
      taskRow.append(taskDetails, postButton, existingIndicator, postStatus);
      article.append(taskRow);
    }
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

copilotConnectionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#copilot-connection-message');
  const githubPat = githubPatInput.value.trim();
  githubPatInput.value = '';
  saveCopilotPatButton.disabled = true;
  showMessage(message, 'Menguji koneksi Copilot sebelum menyimpan GitHub PAT...');
  try {
    const connection = await request('/api/copilot-connection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ githubPat })
    });
    forgetCopilotPatButton.hidden = false;
    showMessage(
      message,
      `Koneksi Copilot berhasil diuji (${connection.modelCount} model tersedia). GitHub PAT tersimpan.`
    );
  } catch (error) {
    showMessage(message, error.message, true);
  } finally {
    saveCopilotPatButton.disabled = false;
  }
});

testCopilotConnectionButton.addEventListener('click', async () => {
  const message = document.querySelector('#copilot-connection-message');
  const githubPat = githubPatInput.value.trim();
  githubPatInput.value = '';
  testCopilotConnectionButton.disabled = true;
  showMessage(message, 'Memeriksa koneksi GitHub Copilot...');
  try {
    const connection = await request('/api/copilot-connection/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ githubPat })
    });
    const authenticationMethod = connection.method === 'github-pat'
      ? 'GitHub PAT'
      : 'login Copilot CLI';
    showMessage(
      message,
      `Koneksi GitHub Copilot berhasil (${authenticationMethod}; ${connection.modelCount} model tersedia).`
    );
  } catch (error) {
    console.error('Gagal menguji koneksi GitHub Copilot:', error);
    showMessage(message, error.message, true);
  } finally {
    testCopilotConnectionButton.disabled = false;
  }
});

forgetCopilotPatButton.addEventListener('click', async () => {
  if (!window.confirm('Hapus GitHub PAT dari Windows Credential Manager dan kembali menggunakan login Copilot CLI?')) {
    return;
  }
  try {
    await request('/api/copilot-connection', { method: 'DELETE' });
    forgetCopilotPatButton.hidden = true;
    showMessage(
      document.querySelector('#copilot-connection-message'),
      'GitHub PAT dihapus. Aplikasi akan menggunakan login Copilot CLI.'
    );
  } catch (error) {
    showMessage(document.querySelector('#copilot-connection-message'), error.message, true);
  }
});

projectSelect.addEventListener('change', loadTeams);
teamSelect.addEventListener('change', () => {
  teamFilter.value = '';
  renderTeamPicker();
  loadIterations();
});
iterationSelect.addEventListener('change', () => {
  iterationFilter.value = '';
  renderIterationPicker();
  loadStoryOptions();
});
teamFilter.addEventListener('input', renderTeamPicker);
iterationFilter.addEventListener('input', renderIterationPicker);

storyButton.addEventListener('click', async () => {
  const message = document.querySelector('#story-message');
  const ids = getSelectedStoryIds();
  storyButton.disabled = true;
  clearGenerationResults();
  showMessage(document.querySelector('#generation-message'), '');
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

taskMode.addEventListener('change', () => {
  const sprint = taskMode.value === 'sprint';
  perStoryOptions.hidden = sprint;
  sprintOptions.hidden = !sprint;
  for (const input of perStoryOptions.querySelectorAll('input')) input.disabled = sprint;
  for (const input of sprintOptions.querySelectorAll('input')) input.disabled = !sprint;
});

generationForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#generation-message');
  const ids = loadedStories.map((story) => story.id);
  if (ids.length === 0) {
    return;
  }
  generateButton.disabled = true;
  clearGenerationResults();
  const currentGeneration = generationVersion;
  generationProgress.hidden = false;
  showMessage(message, 'Copilot sedang menganalisis User Story...');
  try {
    const options = {
      language: document.querySelector('#task-language').value,
      role: document.querySelector('#task-role').value,
      mode: taskMode.value,
      ...(taskMode.value === 'per-story'
        ? {
            tasksPerStory: document.querySelector('#tasks-per-story').valueAsNumber,
            hoursPerTask: document.querySelector('#hours-per-task').valueAsNumber
          }
        : {
            totalHours: document.querySelector('#total-hours').valueAsNumber,
            maxTasksPerStory: document.querySelector('#max-tasks-per-story').valueAsNumber
          })
    };
    const suggestions = await request('/api/generate-tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: projectSelect.value, ids, options })
    });
    if (currentGeneration !== generationVersion) {
      return;
    }
    renderTaskSuggestions(suggestions);
    showMessage(message, 'Usulan task berhasil dibuat. Tinjau sebelum digunakan; belum ada task yang dibuat di Azure DevOps.');
  } catch (error) {
    if (currentGeneration === generationVersion) {
      console.error('Gagal membuat usulan task:', error);
      showMessage(message, error.message, true);
    }
  } finally {
    if (currentGeneration === generationVersion) {
      generationProgress.hidden = true;
      generateButton.disabled = loadedStories.length === 0;
    }
  }
});

setConnectionReady(false);
request('/api/copilot-connection')
  .then((connection) => {
    forgetCopilotPatButton.hidden = !connection.configured;
    showMessage(
      document.querySelector('#copilot-connection-message'),
      connection.configured
        ? 'GitHub PAT tersimpan dan akan digunakan untuk autentikasi Copilot.'
        : 'Belum ada GitHub PAT tersimpan. Aplikasi akan menggunakan login Copilot CLI.'
    );
  })
  .catch((error) =>
    showMessage(document.querySelector('#copilot-connection-message'), error.message, true));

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
