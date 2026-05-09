// DOM Elements
const taskList = document.getElementById("taskList");
const addForm = document.getElementById("addForm");
const progressBar = document.getElementById("taskProgressBar");
const modeToggle = document.getElementById("modeToggle");
let tasks = JSON.parse(localStorage.getItem("tasks")) || [];

// Initialization
document.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => document.getElementById("preloader").style.display = "none", 1500);
  flatpickr("#dueDate", { enableTime: false, dateFormat: "Y-m-d", minDate: "today" });

  if(localStorage.getItem("dark-mode") === "enabled") {
    document.body.classList.add("dark-mode");
    modeToggle.checked = true;
  }

  // Init Drag & Drop
  new Sortable(taskList, {
    animation: 150,
    ghostClass: 'sortable-ghost',
    onEnd: function () {
      syncArrayWithDOM();
      // Re-render to update the 1.1, 1.2 numbering based on new positions
      renderTasks(); 
    }
  });

  addForm.addEventListener("submit", handleAddTask);
  modeToggle.addEventListener("change", toggleTheme);
  document.getElementById("importFile").addEventListener("change", importTasks);

  renderTasks();
});

// Add Task
function handleAddTask(e) {
  e.preventDefault();
  
  const title = document.getElementById("item").value.trim();
  const category = document.getElementById("category").value;
  const priority = document.getElementById("priority").value;
  const description = document.getElementById("description").value.trim();
  const dueDate = document.getElementById("dueDate").value;
  const subtasksRaw = document.getElementById("subtasksInput").value;
  
  const subtasks = subtasksRaw.split(",")
    .map(st => st.trim())
    .filter(st => st !== "")
    .map(st => ({ title: st, completed: false }));

  const newTask = {
    id: Date.now().toString(),
    title,
    category,
    priority,
    description,
    dueDate,
    completed: false,
    subtasks,
    createdAt: new Date().toLocaleDateString()
  };

  tasks.push(newTask);
  saveData();
  renderTasks();
  addForm.reset();
}

// Render Tasks
function renderTasks() {
  taskList.innerHTML = "";
  
  // Loop through tasks using index to generate main task number
  tasks.forEach((task, taskIndex) => {
    const col = document.createElement("div");
    col.className = "col-md-6 col-lg-4";
    col.setAttribute("data-id", task.id);

    const priorityClass = `priority-${task.priority.toLowerCase()}`;
    const completedClass = task.completed ? "task-completed" : "";
    const isChecked = task.completed ? "checked" : "";

    let subtaskHTML = "";
    let localProgressHTML = "";

    // Subtasks generation & Local Progress Calculation
    if (task.subtasks && task.subtasks.length > 0) {
      const totalSubtasks = task.subtasks.length;
      const completedSubtasks = task.subtasks.filter(st => st.completed).length;
      const localProgressPercent = Math.round((completedSubtasks / totalSubtasks) * 100);

      // 1. Build Local Progress Bar
      localProgressHTML = `
        <div class="local-progress-container">
          <div class="local-progress-bar" style="width: ${localProgressPercent}%;"></div>
        </div>
        <div class="local-progress-text text-muted ${localProgressPercent === 100 ? 'text-success' : ''}">
          ${localProgressPercent}% Done
        </div>
      `;

      // 2. Build Subtask List with numbering (e.g., 1.1, 1.2)
      subtaskHTML = '<ul class="subtask-list mt-2 text-muted">';
      task.subtasks.forEach((st, index) => {
        const stChecked = st.completed ? "checked" : "";
        const stStyle = st.completed ? "text-decoration: line-through; opacity: 0.6;" : "";
        // Calculate the dynamic number: (TaskIndex + 1).(SubtaskIndex + 1) -> e.g., "1.1"
        const subtaskNumber = `${taskIndex + 1}.${index + 1}`;
        
        subtaskHTML += `
          <li class="subtask-item">
            <span class="subtask-number">${subtaskNumber}</span>
            <input type="checkbox" class="form-check-input m-0" onchange="toggleSubtask('${task.id}', ${index})" ${stChecked}> 
            <span style="${stStyle} flex-grow: 1;">${st.title}</span>
          </li>`;
      });
      subtaskHTML += '</ul>';
    }

    // Combine into Card HTML
    col.innerHTML = `
      <div class="card shadow-sm h-100 ${priorityClass} ${completedClass}">
        <div class="card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <h5 class="card-title fw-bold mb-0 d-flex align-items-center gap-2">
              <input type="checkbox" class="form-check-input mt-0" onchange="toggleComplete('${task.id}')" ${isChecked}>
              <span class="text-primary me-1">${taskIndex + 1}.</span> ${task.title}
            </h5>
            <span class="badge bg-secondary">${task.category}</span>
          </div>
          
          <p class="card-text text-muted small mb-2">${task.description}</p>
          
          <div class="flex-grow-1">
            ${localProgressHTML}
            ${subtaskHTML}
          </div>
          
          <hr class="my-2">
          
          <div class="d-flex justify-content-between align-items-center text-muted small">
            <span><i class="far fa-calendar-alt"></i> ${task.dueDate}</span>
            <button class="btn btn-sm btn-outline-danger" onclick="deleteTask('${task.id}')"><i class="fas fa-trash"></i></button>
          </div>
        </div>
      </div>
    `;
    taskList.appendChild(col);
  });

  updateProgressBar(); // Update global progress bar
}

// Check/Uncheck Main Task
function toggleComplete(id) {
  const task = tasks.find(t => t.id === id);
  if(task) {
    task.completed = !task.completed;
    // If we mark the main task complete, check all subtasks automatically
    if (task.subtasks && task.subtasks.length > 0) {
      task.subtasks.forEach(st => st.completed = task.completed);
    }
  }
  saveData();
  renderTasks();
}

// Check/Uncheck Subtask
function toggleSubtask(taskId, subtaskIndex) {
  const task = tasks.find(t => t.id === taskId);
  if(task) {
    task.subtasks[subtaskIndex].completed = !task.subtasks[subtaskIndex].completed;
    
    // Check if ALL subtasks are completed. If yes, mark main task as completed.
    const allCompleted = task.subtasks.every(st => st.completed);
    task.completed = allCompleted;
  }
  saveData();
  renderTasks();
}

function deleteTask(id) {
  if(confirm("Delete this task?")) {
    tasks = tasks.filter(t => t.id !== id);
    saveData();
    renderTasks();
  }
}

function clearAllTasks() {
  if(confirm("Are you sure you want to delete ALL tasks?")) {
    tasks = [];
    saveData();
    renderTasks();
  }
}

function syncArrayWithDOM() {
  const currentDOMIds = Array.from(taskList.children).map(col => col.getAttribute("data-id"));
  tasks = currentDOMIds.map(id => tasks.find(t => t.id === id));
  saveData();
}

// Global Gamification Progress
function updateProgressBar() {
  if (tasks.length === 0) {
    progressBar.style.width = `0%`;
    progressBar.textContent = `0% Overall`;
    progressBar.classList.remove("bg-primary");
    progressBar.classList.add("bg-success");
    return;
  }

  let totalProgressSum = 0;

  // Calculate percentage weight of all tasks
  tasks.forEach(task => {
    if (task.subtasks && task.subtasks.length > 0) {
      const completedSub = task.subtasks.filter(st => st.completed).length;
      totalProgressSum += (completedSub / task.subtasks.length) * 100;
    } else {
      totalProgressSum += task.completed ? 100 : 0;
    }
  });

  const globalPercentage = Math.round(totalProgressSum / tasks.length);
  
  progressBar.style.width = `${globalPercentage}%`;
  progressBar.textContent = `${globalPercentage}% Overall`;
  
  if (globalPercentage === 100 && tasks.length > 0) {
    progressBar.classList.remove("bg-success");
    progressBar.classList.add("bg-primary");
    progressBar.textContent = "Workspace 100% Cleared! 🎉";
  } else {
    progressBar.classList.remove("bg-primary");
    progressBar.classList.add("bg-success");
  }
}

// Data Management
function saveData() { localStorage.setItem("tasks", JSON.stringify(tasks)); }

function exportTasks() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(tasks));
  const dlAnchorElem = document.createElement('a');
  dlAnchorElem.setAttribute("href", dataStr);
  dlAnchorElem.setAttribute("download", "tasks_backup.json");
  dlAnchorElem.click();
}

function importTasks(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const importedTasks = JSON.parse(e.target.result);
      tasks = [...tasks, ...importedTasks];
      saveData();
      renderTasks();
      alert("Tasks imported successfully!");
    } catch (err) {
      alert("Invalid JSON file");
    }
  };
  reader.readAsText(file);
}

// Theme
function toggleTheme() {
  document.body.classList.toggle("dark-mode");
  if(document.body.classList.contains("dark-mode")) {
    localStorage.setItem("dark-mode", "enabled");
  } else {
    localStorage.setItem("dark-mode", "disabled");
  }
}

// Basic Voice Command
const voiceBtn = document.getElementById("voice-command-button");
if ('webkitSpeechRecognition' in window) {
  const recognition = new webkitSpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  voiceBtn.addEventListener('click', () => { recognition.start(); voiceBtn.classList.add("animate__pulse", "animate__infinite"); });
  recognition.onresult = (event) => {
    document.getElementById("item").value = event.results[0][0].transcript;
    voiceBtn.classList.remove("animate__pulse", "animate__infinite");
  };
  recognition.onerror = () => voiceBtn.classList.remove("animate__pulse", "animate__infinite");
} else { voiceBtn.style.display = "none"; }