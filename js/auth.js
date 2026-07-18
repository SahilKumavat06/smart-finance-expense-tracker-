/* ============================================================
   auth.js
   ============================================================ */

function requireAuth(){
  const userId = DB.getSession();
  if(!userId){
    window.location.href = 'login.html';
    return null;
  }
  return DB.getCurrentUserRecord();
}

function redirectIfLoggedIn(){
  if(DB.getSession()){
    window.location.href = 'dashboard.html';
  }
}

function handleSignup(form){
  const name = form.name.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;
  const confirm = form.confirmPassword.value;
  let ok = true;

  clearFieldErrors(form);
  if(name.length < 2){ setFieldError(form.name, 'Enter your full name'); ok = false; }
  if(!/^\S+@\S+\.\S+$/.test(email)){ setFieldError(form.email, 'Enter a valid email address'); ok = false; }
  if(password.length < 6){ setFieldError(form.password, 'Password must be at least 6 characters'); ok = false; }
  if(password !== confirm){ setFieldError(form.confirmPassword, 'Passwords do not match'); ok = false; }
  if(DB.findUserByEmail(email)){ setFieldError(form.email, 'An account with this email already exists'); ok = false; }
  if(!ok) return;

  const user = DB.createUser({ name, email, password });
  DB.setSession(user.id);
  showToast('Account created', `Welcome aboard, ${name.split(' ')[0]}!`);
  setTimeout(() => window.location.href = 'dashboard.html', 500);
}

function handleLogin(form){
  const email = form.email.value.trim();
  const password = form.password.value;
  clearFieldErrors(form);

  const user = DB.findUserByEmail(email);
  if(!user){ setFieldError(form.email, 'No account found with this email'); return; }
  if(!DB.verifyPassword(user, password)){ setFieldError(form.password, 'Incorrect password'); return; }

  DB.setSession(user.id);
  showToast('Welcome back', user.name.split(' ')[0]);
  setTimeout(() => window.location.href = 'dashboard.html', 400);
}

function handleForgotPassword(form){
  const email = form.email.value.trim();
  const user = DB.findUserByEmail(email);
  const box = document.getElementById('forgotResult');
  if(!user){
    box.innerHTML = `<div class="notif-banner danger"><i class="fa-solid fa-circle-exclamation"></i><div>No account matches that email.</div></div>`;
    return;
  }
  box.innerHTML = `<div class="notif-banner warning"><i class="fa-solid fa-circle-info"></i><div>A reset link would be emailed to <strong>${user.email}</strong> in a live product. For this demo, please use "Reset Now" below.</div></div>
    <button class="btn btn-primary btn-block" style="margin-top:12px" id="doResetBtn"><i class="fa-solid fa-key"></i> Set a new password</button>`;
  document.getElementById('doResetBtn').addEventListener('click', () => {
    document.getElementById('forgotStep1').style.display = 'none';
    document.getElementById('forgotStep2').style.display = 'block';
    document.getElementById('forgotStep2').dataset.email = email;
  });
}
function handleResetPassword(form, email){
  const pass = form.newPassword.value;
  const confirm = form.confirmNewPassword.value;
  clearFieldErrors(form);
  if(pass.length < 6){ setFieldError(form.newPassword, 'Password must be at least 6 characters'); return; }
  if(pass !== confirm){ setFieldError(form.confirmNewPassword, 'Passwords do not match'); return; }
  const usersList = DB.getUsers();
  const u = usersList.find(u => u.email.toLowerCase() === email.toLowerCase());
  if(u){
    u.passHash = simpleHashExternal(pass);
    DB.saveUsers(usersList);
    showToast('Password updated', 'You can now log in with your new password.');
    setTimeout(() => window.location.href = 'login.html', 700);
  }
}
/* small bridge because simpleHash lives inside DB closure */
function simpleHashExternal(str){
  let hash = 0;
  for(let i=0;i<str.length;i++){ hash = (Math.imul(31,hash) + str.charCodeAt(i)) | 0; }
  return 'h' + Math.abs(hash).toString(36);
}

function logout(){
  DB.clearSession();
  window.location.href = 'login.html';
}

function setFieldError(input, message){
  const group = input.closest('.form-group');
  if(!group) return;
  group.classList.add('error');
  const err = group.querySelector('.field-error');
  if(err) err.textContent = message;
}
function clearFieldErrors(form){
  form.querySelectorAll('.form-group.error').forEach(g => g.classList.remove('error'));
}
function togglePasswordVisibility(btn){
  const input = btn.closest('.input-icon-wrap').querySelector('input');
  const icon = btn.querySelector('i');
  if(input.type === 'password'){ input.type = 'text'; icon.classList.replace('fa-eye','fa-eye-slash'); }
  else { input.type = 'password'; icon.classList.replace('fa-eye-slash','fa-eye'); }
}
