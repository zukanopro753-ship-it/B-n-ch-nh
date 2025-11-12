document.addEventListener('DOMContentLoaded', () => {
  const keyInput = document.getElementById('key-input');
  const btnValidate = document.getElementById('btn-validate');
  const logBox = document.getElementById('log');

  const loginSection = document.getElementById('login-section');
  const statusSection = document.getElementById('status-section');
  const functionsSection = document.getElementById('functions-section');

  const keyStatusSpan = document.getElementById('key-status');
  const countdownSpan = document.getElementById('countdown');

  const funcCheckboxes = document.querySelectorAll('input[type="checkbox"][data-func]');
  const btnLogout = document.getElementById('btn-logout');
  const btnOpenFreeFire = document.getElementById('btn-open-freefire');

  const toast = document.getElementById('toast');

  let countdownInterval = null;

  // Danh sách key đã logout (khóa không đăng nhập lại)
  let blacklistKeys = JSON.parse(localStorage.getItem('blacklistKeys') || '[]');

  // Log message
  function log(message) {
    const now = new Date();
    const time = now.toLocaleTimeString();
    if(logBox){
      logBox.textContent = `[${time}] ${message}\n` + logBox.textContent;
    }
  }

  // Hiển thị toast
  function showToast(msg, duration = 2200) {
    if(!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove('show');
    }, duration);
  }

  // Kiểm tra key blacklist
  function isBlacklisted(key) {
    if(!key) return false;
    return blacklistKeys.includes(key);
  }

  // Thêm key vào blacklist
  function addBlacklist(key) {
    if(!key) return;
    if(!blacklistKeys.includes(key)){
      blacklistKeys.push(key);
      localStorage.setItem('blacklistKeys', JSON.stringify(blacklistKeys));
      log(`Key bị khóa vĩnh viễn: ${key}`);
    }
  }

  // Validate định dạng key
  // Format: Phong-<number><unit>
  // unit có thể: phút, phut, min, h, giờ, ngày, thang, tháng, nam, năm
  // Ví dụ: Phong-2phút, Phong-24h, Phong-1ngày, Phong-1tháng, Phong-1năm
  function validateKeyFormat(key) {
    if (!key) return false;
    if (!key.toLowerCase().startsWith('phong-')) return false;
    const val = key.slice(6).trim().toLowerCase();

    const regex = /^(\d+)(phút|phut|min|h|giờ|ngày|thang|tháng|nam|năm)$/;
    return regex.test(val);
  }

  // Lấy số milliseconds từ key
  function msFromKey(key) {
    if (!validateKeyFormat(key)) return 0;
    const val = key.slice(6).trim().toLowerCase();
    const match = val.match(/^(\d+)(phút|phut|min|h|giờ|ngày|thang|tháng|nam|năm)$/);
    if (!match) return 0;

    const num = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 'phút':
      case 'phut':
      case 'min':
        return num * 60 * 1000;
      case 'h':
      case 'giờ':
        return num * 60 * 60 * 1000;
      case 'ngày':
        return num * 24 * 60 * 60 * 1000;
      case 'thang':
      case 'tháng':
        return num * 30 * 24 * 60 * 60 * 1000;
      case 'nam':
      case 'năm':
        return num * 365 * 24 * 60 * 60 * 1000;
      default:
        return 0;
    }
  }

  // Lưu key & expire
  function saveKey(key, expireAt) {
    localStorage.setItem('app_key', key);
    localStorage.setItem('app_expire', expireAt.toString());
  }

  // Xóa key & trạng thái
  function clearKey() {
    localStorage.removeItem('app_key');
    localStorage.removeItem('app_expire');
    funcCheckboxes.forEach(chk => chk.checked = false);
    updateFuncCheckboxes(false);
  }

  // Kiểm tra key còn hạn
  function isKeyValid() {
    const key = localStorage.getItem('app_key');
    const expire = Number(localStorage.getItem('app_expire'] || 0);
    if (!key || !expire) return false;
    return Date.now() < expire;
  }

  // Cập nhật checkbox enable/disable
  function updateFuncCheckboxes(enable) {
    funcCheckboxes.forEach(chk => {
      chk.disabled = !enable;
      if(!enable) chk.checked = false;
    });
  }

  // Đếm ngược thời gian
  function formatTime(ms) {
    if(ms <= 0) return '00:00:00';
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600).toString().padStart(2,'0');
    const m = Math.floor((totalSeconds % 3600)/60).toString().padStart(2,'0');
    const s = (totalSeconds % 60).toString().padStart(2,'0');
    return `${h}:${m}:${s}`;
  }

  function startCountdown() {
    if (countdownInterval) clearInterval(countdownInterval);

    countdownInterval = setInterval(() => {
      const expire = Number(localStorage.getItem('app_expire') || 0);
      const now = Date.now();
      const remain = expire - now;

      if(remain <= 0){
        clearInterval(countdownInterval);
        log('🔴 Key hết hạn! Vui lòng mua key mới liên hệ admin.');
        if(keyStatusSpan) keyStatusSpan.textContent = 'OFFLINE';
        if(countdownSpan) countdownSpan.textContent = '00:00:00';
        updateFuncCheckboxes(false);
        if(functionsSection) functionsSection.classList.add('hidden');
        if(statusSection) statusSection.classList.add('hidden');
        if(loginSection) loginSection.classList.remove('hidden');
        addBlacklist(localStorage.getItem('app_key')); // khóa key cũ luôn
        clearKey();
        showToast('Key hết hạn, liên hệ admin để mua mới!');
        return;
      }

      if(countdownSpan) countdownSpan.textContent = formatTime(remain);
    }, 1000);
  }

  // Hiển thị trạng thái key online/offline
  function updateKeyStatus(online) {
    if(!keyStatusSpan) return;
    if(online){
      keyStatusSpan.textContent = 'ONLINE';
      keyStatusSpan.classList.remove('status-offline');
      keyStatusSpan.classList.add('status-online');
    } else {
      keyStatusSpan.textContent = 'OFFLINE';
      keyStatusSpan.classList.remove('status-online');
      keyStatusSpan.classList.add('status-offline');
    }
  }

  // Load thông tin thiết bị (phiên bản trình duyệt, pin, platform)
  function loadDeviceInfo(){
    let info = `Hệ điều hành: ${navigator.platform}, Phiên bản trình duyệt: ${navigator.appVersion}`;

    if('getBattery' in navigator){
      navigator.getBattery().then(battery => {
        info += `, Pin: ${Math.round(battery.level * 100)}%`;
        const devInfoSpan = document.getElementById('device-info');
        if(devInfoSpan) devInfoSpan.textContent = info;
      });
    } else {
      const devInfoSpan = document.getElementById('device-info');
      if(devInfoSpan) devInfoSpan.textContent = info;
    }
  }

  // Mở menu khi key đúng
  function openMenu(key) {
    log(`✅ Key hợp lệ: ${key}`);
    updateKeyStatus(true);
    if(statusSection) statusSection.classList.remove('hidden');
    if(functionsSection) functionsSection.classList.remove('hidden');
    if(loginSection) loginSection.classList.add('hidden');
    updateFuncCheckboxes(true);
    loadDeviceInfo();
    startCountdown();
    showToast('Đăng nhập thành công');
  }

  // Xử lý nút Xác nhận key
  btnValidate.addEventListener('click', () => {
    const rawKey =