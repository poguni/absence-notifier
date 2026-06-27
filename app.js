// Absence Notifier Logic

// DOM Elements
const setupCard = document.getElementById('setupCard');
const displayScreen = document.getElementById('displayScreen');
const statusInput = document.getElementById('statusInput');
const hourInput = document.getElementById('hourInput');
const minInput = document.getElementById('minInput');
const ampmAm = document.getElementById('ampmAm');
const ampmPm = document.getElementById('ampmPm');
let selectedAmPm = 'PM'; // Default state
const messageInput = document.getElementById('messageInput');
const displaySchedule = document.getElementById('displaySchedule');
const displayMessage = document.getElementById('displayMessage');
const countdownDisplay = document.getElementById('countdownDisplay');
const returnTimeLabel = document.getElementById('returnTimeLabel');
const progressCircle = document.getElementById('progressCircle');
const backBtn = document.getElementById('backBtn');
const soundToggle = document.getElementById('soundToggle');
const soundIcon = document.getElementById('soundIcon');
const notifierForm = document.getElementById('notifierForm');

// Constants for SVG progress ring
const circleRadius = progressCircle.r.baseVal.value;
const circumference = 2 * Math.PI * circleRadius;

// State Variables
let timerInterval = null;
let totalDurationSeconds = 0;
let targetTime = null;
let isMuted = false;
let wakeLock = null;
let controlsTimeout = null;

// Preset Data
const presets = {
  lunch: {
    status: '점심 식사 중 🍲',
    message: '맛있는 식사 후에 복귀하겠습니다.',
    minutes: 60
  },
  meeting: {
    status: '회의 참석 중 💼',
    message: '회의 중에는 연락이 어려울 수 있습니다.',
    minutes: 30
  },
  away: {
    status: '잠시 자리 비움 ☕',
    message: '급한 용무가 있으시면 연락처로 연락 주세요.',
    minutes: 15
  }
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  // Set SVG circle dash attributes
  progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
  progressCircle.style.strokeDashoffset = 0;

  // Restore saved status and message from localStorage
  const savedStatus = localStorage.getItem('absence_status');
  const savedMessage = localStorage.getItem('absence_message');
  const savedMute = localStorage.getItem('absence_muted');

  if (savedStatus) statusInput.value = savedStatus;
  if (savedMessage) messageInput.value = savedMessage;
  if (savedMute === 'true') {
    isMuted = true;
    updateSoundIcon();
  }

  // Set default return time to Current Time + 30 mins
  setDefaultReturnTime(30);

  // Bind Preset Click Events
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const presetKey = btn.getAttribute('data-preset');
      applyPreset(presetKey);
      
      // Highlight active preset
      document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Bind Quick Time Offset Buttons (+10m, +30m, +1h)
  document.querySelectorAll('.quick-time-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const minsToAdd = parseInt(btn.getAttribute('data-add'), 10);
      addMinutesToFields(minsToAdd);
      // Remove preset highlights if manually adjusted
      document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
    });
  });

  // Bind input listeners to clear preset active style on manual type
  statusInput.addEventListener('input', () => {
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  });
  
  // Bind AM/PM Toggles
  ampmAm.addEventListener('click', () => {
    selectedAmPm = 'AM';
    ampmAm.classList.add('active');
    ampmPm.classList.remove('active');
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  });

  ampmPm.addEventListener('click', () => {
    selectedAmPm = 'PM';
    ampmPm.classList.add('active');
    ampmAm.classList.remove('active');
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  });

  // Clamp numeric hour and minute inputs on change
  hourInput.addEventListener('change', () => {
    let val = parseInt(hourInput.value, 10);
    if (isNaN(val) || val < 1) hourInput.value = 12;
    else if (val > 12) hourInput.value = 12;
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  });

  minInput.addEventListener('change', () => {
    let val = parseInt(minInput.value, 10);
    if (isNaN(val) || val < 0) minInput.value = '00';
    else if (val > 59) minInput.value = 59;
    else minInput.value = String(val).padStart(2, '0');
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  });

  // Bind Exit / Back Button
  backBtn.addEventListener('click', stopNotifier);

  // Bind Sound Indicator Toggle
  soundToggle.addEventListener('click', toggleMute);

  // Display Screen inactivity controls fade
  displayScreen.addEventListener('mousemove', showControlsTemporarily);
  displayScreen.addEventListener('touchstart', showControlsTemporarily);

  // Bind Form Submit
  notifierForm.addEventListener('submit', startNotifier);
});

// Set return time fields based on absolute hours and minutes
function setReturnTimeFields(hours, minutes) {
  let displayHours = hours;
  if (hours >= 12) {
    selectedAmPm = 'PM';
    ampmPm.classList.add('active');
    ampmAm.classList.remove('active');
    displayHours = hours === 12 ? 12 : hours - 12;
  } else {
    selectedAmPm = 'AM';
    ampmAm.classList.add('active');
    ampmPm.classList.remove('active');
    displayHours = hours === 0 ? 12 : hours;
  }
  
  hourInput.value = displayHours;
  minInput.value = String(minutes).padStart(2, '0');
}

// Set default time to current time + offset minutes
function setDefaultReturnTime(offsetMinutes) {
  const now = new Date();
  now.setMinutes(now.getMinutes() + offsetMinutes);
  setReturnTimeFields(now.getHours(), now.getMinutes());
}

// Add minutes to custom time inputs
function addMinutesToFields(minutes) {
  let hours12 = parseInt(hourInput.value, 10);
  let mins = parseInt(minInput.value, 10);
  
  if (isNaN(hours12) || isNaN(mins)) {
    const now = new Date();
    setReturnTimeFields(now.getHours(), now.getMinutes());
    return;
  }
  
  // Convert 12-hour selection to 24-hour
  let hours24 = hours12;
  if (selectedAmPm === 'PM') {
    hours24 = hours12 === 12 ? 12 : hours12 + 12;
  } else {
    hours24 = hours12 === 12 ? 0 : hours12;
  }
  
  const tempDate = new Date();
  tempDate.setHours(hours24);
  tempDate.setMinutes(mins + minutes);
  
  setReturnTimeFields(tempDate.getHours(), tempDate.getMinutes());
}

// Apply Preset Values
function applyPreset(key) {
  const preset = presets[key];
  if (!preset) return;

  statusInput.value = preset.status;
  messageInput.value = preset.message;
  
  // Reset time inputs based on current time + preset duration
  setDefaultReturnTime(preset.minutes);
}

// Start Notifier
async function startNotifier(event) {
  event.preventDefault();

  const statusText = statusInput.value.trim();
  const hourVal = parseInt(hourInput.value, 10);
  const minVal = parseInt(minInput.value, 10);
  const customMsg = messageInput.value.trim();

  if (!statusText || isNaN(hourVal) || isNaN(minVal)) return;

  // Save to localStorage for convenience
  localStorage.setItem('absence_status', statusText);
  localStorage.setItem('absence_message', customMsg);

  // Convert 12-hour selection to 24-hour for target calculation
  let targetHours = hourVal;
  if (selectedAmPm === 'PM') {
    targetHours = hourVal === 12 ? 12 : hourVal + 12;
  } else {
    targetHours = hourVal === 12 ? 0 : hourVal;
  }
  const targetMins = minVal;

  // Calculate target date
  const now = new Date();
  targetTime = new Date();
  targetTime.setHours(targetHours, targetMins, 0, 0);

  // If the target time is earlier than current, assume next day
  if (targetTime.getTime() <= now.getTime()) {
    targetTime.setDate(targetTime.getDate() + 1);
  }

  totalDurationSeconds = Math.max(1, Math.floor((targetTime.getTime() - now.getTime()) / 1000));

  // Populate Display Screen Values
  displaySchedule.textContent = statusText;
  displayMessage.textContent = customMsg;
  displayMessage.style.display = customMsg ? 'block' : 'none';
  returnTimeLabel.textContent = formatKoreanTime(targetTime.getHours(), targetTime.getMinutes());

  // Reset Progress ring and Display Classes
  progressCircle.style.strokeDashoffset = 0;
  displayScreen.classList.remove('time-up');

  // Transition Screens
  setupCard.style.display = 'none';
  displayScreen.style.display = 'flex';

  // Request Wake Lock to keep screen awake
  await requestWakeLock();

  // Show navigation buttons briefly at start
  showControlsTemporarily();

  // Start the countdown loop
  updateCountdown(); // Run once immediately
  timerInterval = setInterval(updateCountdown, 1000);
}

// Stop Notifier and return to setup panel
function stopNotifier() {
  clearInterval(timerInterval);
  timerInterval = null;
  releaseWakeLock();

  // Reset screen view
  displayScreen.style.display = 'none';
  setupCard.style.display = 'block';
  
  // Set default time to current time + 15 mins for convenience
  setDefaultReturnTime(15);
}

// Main Timer Update Loop
let chimePlayed = false;
function updateCountdown() {
  const now = new Date();
  const timeDifferenceMs = targetTime.getTime() - now.getTime();
  
  if (timeDifferenceMs > 0) {
    // Normal countdown
    const remainingSeconds = Math.floor(timeDifferenceMs / 1000);
    
    // Format Display
    countdownDisplay.textContent = formatTimeDisplay(remainingSeconds);
    
    // Progress Ring offset
    const progressOffset = circumference * (1 - (remainingSeconds / totalDurationSeconds));
    progressCircle.style.strokeDashoffset = progressOffset;
    
    chimePlayed = false;
  } else {
    // Overtime state (Negative elapsed time)
    if (!displayScreen.classList.contains('time-up')) {
      displayScreen.classList.add('time-up');
    }
    
    const elapsedSeconds = Math.floor(Math.abs(timeDifferenceMs) / 1000);
    countdownDisplay.textContent = `+${formatTimeDisplay(elapsedSeconds)}`;
    
    // Progress ring stays empty (completely drawn offset)
    progressCircle.style.strokeDashoffset = circumference;

    // Trigger soft chime once
    if (!chimePlayed) {
      playChime();
      chimePlayed = true;
    }
  }
}

// Helper to format seconds into HH:MM:SS or MM:SS
function formatTimeDisplay(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (num) => String(num).padStart(2, '0');

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

// Helper to format return time string in polite Korean
function formatKoreanTime(hours, minutes) {
  const ampm = hours >= 12 ? '오후' : '오전';
  let displayHours = hours % 12;
  displayHours = displayHours ? displayHours : 12; // 0 represents 12 AM/PM
  return `${ampm} ${displayHours}시 ${String(minutes).padStart(2, '0')}분 복귀`;
}

// Toggle Sound / Mute
function toggleMute() {
  isMuted = !isMuted;
  localStorage.setItem('absence_muted', isMuted);
  updateSoundIcon();
}

function updateSoundIcon() {
  if (isMuted) {
    soundIcon.innerHTML = `
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
      <line x1="23" y1="9" x2="17" y2="15"></line>
      <line x1="17" y1="9" x2="23" y2="15"></line>
    `;
    soundToggle.setAttribute('title', '알림음 켜기');
  } else {
    soundIcon.innerHTML = `
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
    `;
    soundToggle.setAttribute('title', '알림음 끄기');
  }
}

// Web Audio API synthesised soft chime
function playChime() {
  if (isMuted) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    
    // Play a friendly arpeggio chime (E5 -> A5)
    const playTone = (freq, startTime, duration) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(0.2, startTime + 0.05); // Attack
      gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration); // Release
      
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      osc.start(startTime);
      osc.stop(startTime + duration);
    };
    
    playTone(659.25, now, 0.8);      // E5 tone
    playTone(880.00, now + 0.18, 1.2); // A5 tone
  } catch (err) {
    console.error("Failed to play notification audio:", err);
  }
}

// Temporarily display controls (Back Button, sound icon) on action
function showControlsTemporarily() {
  displayScreen.classList.add('show-controls');
  clearTimeout(controlsTimeout);
  
  controlsTimeout = setTimeout(() => {
    // Only fade out if notifier is running and mouse stays still
    if (timerInterval !== null) {
      displayScreen.classList.remove('show-controls');
    }
  }, 3500);
}

// Request Screen Wake Lock API
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      console.log('Wake Lock enabled.');
    }
  } catch (err) {
    console.warn('Wake Lock request failed:', err);
  }
}

// Release Screen Wake Lock API
function releaseWakeLock() {
  if (wakeLock !== null) {
    wakeLock.release().then(() => {
      wakeLock = null;
      console.log('Wake Lock released.');
    });
  }
}
