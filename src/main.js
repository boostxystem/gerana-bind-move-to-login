import './style.css';
import { auth, db } from './firebase.js';
import {
  onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut
} from 'firebase/auth';
import {
  doc, getDoc, getDocFromServer, setDoc, collection, addDoc,
  query, orderBy, onSnapshot, serverTimestamp, updateDoc
} from 'firebase/firestore';

const app = document.querySelector('#app');
const logo = 'https://ibb.co/sdr1GXtN';
const PROJECT_ID = 'gerana-official';

let user = null;
let isAdmin = false;
let stopMessages = null;
let stopRequests = null;
let currentRequest = null;
let progressTimer = null;
let countdownTimer = null;
let loginIntent = 'member';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[char]));

const brand = `<div class="brand">
  <div class="logo"><img src="${logo}" onerror="this.style.display='none';this.parentElement.classList.add('fallback')" alt="Gerana"></div>
  <div><b>GERANA</b><span>OFFICIAL</span></div>
</div>`;

function shell(content) {
  app.innerHTML = `<header>${brand}<div class="top-tag">OFFICIAL PORTAL <i></i></div></header>
    <main>${content}</main>
    <footer>GERANA OFFICIAL <span>•</span> SECURE ACCOUNT PORTAL</footer>`;
}

function stopLiveViews() {
  if (stopMessages) {
    stopMessages();
    stopMessages = null;
  }
  if (stopRequests) {
    stopRequests();
    stopRequests = null;
  }
  if (progressTimer) {
    clearInterval(progressTimer);
    progressTimer = null;
  }
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function authView(errorText = '') {
  loginIntent = 'member';

  shell(`<section class="hero">
    <div class="eyebrow">THE OFFICIAL GERANA EXPERIENCE</div>
    <h1>WELCOME TO<br><em>GERANA OFFICIAL.</em></h1>
    <p class="hero-copy">Your account connection starts here. Sign in to follow your request and speak directly with the GERANA team.</p>
    <div class="auth-grid">
      <div class="auth-card">
        <div class="card-head"><span class="red-dot"></span><span>MEMBER SIGN IN</span></div>
        <form id="memberForm">
          <label for="memberEmail">GMAIL ADDRESS</label>
          <input id="memberEmail" type="email" placeholder="you@gmail.com" autocomplete="username" required>
          <label for="memberPassword">PASSWORD</label>
          <input id="memberPassword" type="password" placeholder="Enter your password" autocomplete="current-password" required>
          <button class="primary" type="submit">SIGN IN <span>↗</span></button>
        </form>
        <button id="register" class="secondary full">CREATE MEMBER ACCOUNT</button>
        <p id="memberError" class="error">${esc(errorText)}</p>
        <small>Your account keeps your request and support conversation together.</small>
      </div>
      <div class="auth-side">
        <div class="side-kicker">MEMBER ACCESS</div>
        <div class="side-title">YOUR PORTAL.<br><em>YOUR CONNECTION.</em></div>
        <p>Sign in to follow your account request and support messages.</p>
      </div>
    </div>
    <div class="portal-note">OFFICIAL MEMBER PORTAL</div>
    <button id="adminEntry" class="admin-entry" type="button" aria-label="Open administrator sign in" title=""></button>
  </section>`);

  document.querySelector('#memberForm').onsubmit = event => {
    event.preventDefault();
    loginIntent = 'member';
    authAction(false, 'memberEmail', 'memberPassword', 'memberError');
  };

  document.querySelector('#register').onclick = () =>
    authAction(true, 'memberEmail', 'memberPassword', 'memberError');

  document.querySelector('#adminEntry').onclick = () => adminLoginView();
}

function adminLoginView(errorText = '') {
  loginIntent = 'admin';

  shell(`<section class="admin-login-wrap">
    <button id="backToMember" class="back-link" type="button">← MEMBER PORTAL</button>
    <div class="admin-login-card">
      <div class="eyebrow">GERANA OFFICIAL / RESTRICTED ACCESS</div>
      <div class="admin-lock">G</div>
      <h1>ADMIN<br><em>AUTHENTICATION.</em></h1>
      <p class="muted">Authorised administrators only. This sign-in is separate from member access.</p>
      <form id="adminForm">
        <label for="adminEmail">ADMIN EMAIL</label>
        <input id="adminEmail" type="email" placeholder="Administrator email" autocomplete="username" required>
        <label for="adminPassword">ADMIN PASSWORD</label>
        <input id="adminPassword" type="password" placeholder="Administrator password" autocomplete="current-password" required>
        <button class="primary" type="submit">ENTER CONTROL ROOM <span>↗</span></button>
      </form>
      <p id="adminError" class="error">${esc(errorText)}</p>
      <small>Access is granted only to accounts listed in the GERANA administrator registry.</small>
    </div>
  </section>`);

  document.querySelector('#backToMember').onclick = () => authView();

  document.querySelector('#adminForm').onsubmit = event => {
    event.preventDefault();
    loginIntent = 'admin';
    authAction(false, 'adminEmail', 'adminPassword', 'adminError');
  };
}

async function authAction(create, emailId, passwordId, errorId) {
  const email = document.querySelector(`#${emailId}`).value.trim();
  const password = document.querySelector(`#${passwordId}`).value;
  const error = document.querySelector(`#${errorId}`);

  try {
    if (!email || !password) {
      throw new Error('Enter your email and password.');
    }

    if (create) {
      if (loginIntent === 'admin') {
        throw new Error('Administrator accounts cannot be created here.');
      }
      await createUserWithEmailAndPassword(auth, email, password);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (e) {
    const message = e.code === 'auth/invalid-credential'
      ? 'Email or password is incorrect.'
      : e.code === 'auth/too-many-requests'
        ? 'Too many attempts. Please try again later.'
        : e.message;

    if (error) error.textContent = message;
  }
}

function progressView() {
  shell(`<section class="center">
    <div class="eyebrow">REQUEST SUBMISSION</div>
    <h1>CONNECTING<br><em>YOUR ACCOUNT</em></h1>
    <div class="progress-ring"><div><strong id="pct">1%</strong><small>PROCESSING</small></div></div>
    <h2 id="stage">Processing...</h2>
    <p class="muted">Please keep this page open while your request is being prepared.</p>
  </section>`);
}

async function createRequest() {
  const ref = doc(db, 'requests', user.uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      email: user.email,
      status: 'pending',
      createdAt: serverTimestamp(),
      activatedAt: null
    });
  }

  currentRequest = (await getDoc(ref)).data();
  runProgress();
}

function runProgress() {
  progressView();

  let n = 1;
  const stages = [
    [1, 'Processing...'],
    [23, 'Finding account...'],
    [51, 'Connecting...'],
    [79, 'Almost there...'],
    [100, 'Request sent to admin']
  ];

  if (progressTimer) clearInterval(progressTimer);

  progressTimer = setInterval(async () => {
    n = Math.min(100, n + 1);

    const pct = document.querySelector('#pct');
    const stage = document.querySelector('#stage');

    if (!pct || !stage) {
      clearInterval(progressTimer);
      progressTimer = null;
      return;
    }

    pct.textContent = `${n}%`;
    stage.textContent = [...stages].reverse().find(item => n >= item[0])[1];

    if (n === 100) {
      clearInterval(progressTimer);
      progressTimer = null;
      await showUser();
    }
  }, 900);
}

function timerMarkup() {
  return `<section class="timer-page">
    <div class="eyebrow">GERANA BINDING STATUS</div>
    <h1>BINDING<br><em>IN PROGRESS</em></h1>
    <div class="countdown" id="countdown">15d 00h 00m 00s</div>
    <p>Your account binding is active. This timer shows the remaining period.</p>
    <button id="logout" class="logout">SIGN OUT</button>
  </section>`;
}

function chatMarkup(admin = false) {
  return `<section class="chat-card">
    <div class="chat-top">
      <div>
        <b>${admin ? 'ADMIN CONVERSATION' : 'SUPPORT CHAT'}</b>
        <small>${admin ? esc(currentRequest?.email) : 'GERANA OFFICIAL ADMIN'}</small>
      </div>
      <span class="live">● LIVE CHAT</span>
    </div>
    <div id="messages" class="messages"></div>
    <form id="sendForm" class="send">
      <input id="message" maxlength="1000" placeholder="Write a message..." required>
      <button class="primary" type="submit">SEND ↗</button>
    </form>
  </section>`;
}

async function attachChat(uid, admin = false) {
  if (stopMessages) stopMessages();

  const q = query(
    collection(db, 'requests', uid, 'messages'),
    orderBy('createdAt', 'asc')
  );

  stopMessages = onSnapshot(q, snapshot => {
    const el = document.querySelector('#messages');
    if (!el) return;

    el.innerHTML = snapshot.docs.map(d => {
      const message = d.data();

      return `<div class="bubble ${message.sender === user.uid ? 'mine' : ''}">
        <small>${message.sender === user.uid
          ? 'YOU'
          : (message.sender === 'admin' ? 'GERANA ADMIN' : 'MEMBER')}</small>
        <p>${esc(message.text)}</p>
      </div>`;
    }).join('');

    el.scrollTop = el.scrollHeight;
  });

  document.querySelector('#sendForm').onsubmit = async event => {
    event.preventDefault();

    const input = document.querySelector('#message');
    const text = input.value.trim();

    if (!text) return;

    await addDoc(collection(db, 'requests', uid, 'messages'), {
      text,
      sender: admin ? 'admin' : user.uid,
      createdAt: serverTimestamp()
    });

    input.value = '';
  };
}

async function showUser() {
  const snap = await getDoc(doc(db, 'requests', user.uid));
  currentRequest = snap.data();

  if (currentRequest?.activatedAt) {
    shell(timerMarkup());

    document.querySelector('#logout').onclick = () => signOut(auth);

    startCountdown(
      currentRequest.activatedAt.toMillis?.() ||
      currentRequest.activatedAt
    );
    return;
  }

  shell(`<section class="user-head">
    <div class="eyebrow">MEMBER DASHBOARD</div>
    <h1>ACCOUNT<br><em>BINDING</em></h1>
    <p class="muted">${esc(user.email)}</p>
    <div class="status"><i></i> WAITING FOR ADMIN REPLY</div>
    <p>Your request has reached the admin team. You can message the admin below.</p>
  </section>${chatMarkup()}
  <button id="logout" class="logout">SIGN OUT</button>`);

  attachChat(user.uid);
  document.querySelector('#logout').onclick = () => signOut(auth);
}

function startCountdown(start) {
  const end = start + 15 * 24 * 60 * 60 * 1000;

  const tick = () => {
    const el = document.querySelector('#countdown');

    if (!el) {
      clearInterval(countdownTimer);
      countdownTimer = null;
      return;
    }

    let remaining = Math.max(0, end - Date.now());

    const days = Math.floor(remaining / 86400000);
    remaining %= 86400000;

    const hours = Math.floor(remaining / 3600000);
    remaining %= 3600000;

    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);

    el.textContent =
      `${days}d ${String(hours).padStart(2, '0')}h ` +
      `${String(minutes).padStart(2, '0')}m ` +
      `${String(seconds).padStart(2, '0')}s`;
  };

  tick();

  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(tick, 1000);
}

async function adminView() {
  shell(`<section class="admin-head">
    <div class="eyebrow">GERANA OFFICIAL / RESTRICTED ACCESS</div>
    <h1>ADMIN<br><em>CONTROL ROOM.</em></h1>
    <p>Review member requests, manage 15-day binding access and reply to conversations.</p>
    <div class="admin-authority"><span>✦</span> AUTHORISED ADMIN SESSION</div>
  </section>
  <div class="admin-layout">
    <aside class="request-list">
      <div class="list-title"><span>MEMBER REQUESTS</span><b>INBOX</b></div>
      <div id="requests">Loading requests...</div>
    </aside>
    <div id="adminDetail" class="admin-detail">
      <div class="empty">SELECT A MEMBER<br>
        <small>Choose a request to open its conversation.</small>
      </div>
    </div>
  </div>
  <button id="logout" class="logout">SIGN OUT</button>`);

  document.querySelector('#logout').onclick = () => signOut(auth);

  stopRequests = onSnapshot(
    query(collection(db, 'requests'), orderBy('createdAt', 'desc')),
    snapshot => {
      const el = document.querySelector('#requests');
      if (!el) return;

      el.innerHTML = snapshot.docs.map(d =>
        `<button class="request" data-id="${d.id}">
          <b>${esc(d.data().email)}</b>
          <small>${d.data().status === 'active'
            ? 'BINDING ACTIVE'
            : 'AWAITING REVIEW'}</small>
        </button>`
      ).join('') || 'No requests yet';

      el.querySelectorAll('[data-id]').forEach(button => {
        button.onclick = () => openAdminRequest(button.dataset.id);
      });
    },
    error => {
      const el = document.querySelector('#requests');
      if (el) el.textContent = `Unable to load requests: ${error.message}`;
    }
  );
}

async function openAdminRequest(uid) {
  const snap = await getDoc(doc(db, 'requests', uid));
  currentRequest = snap.data();

  if (!currentRequest) return;

  const el = document.querySelector('#adminDetail');

  el.innerHTML = `<div class="detail-head">
    <div>
      <b>${esc(currentRequest.email)}</b>
      <small>ACCOUNT REQUEST</small>
    </div>
    <button id="activate" class="primary">START 15-DAY BINDING ↗</button>
  </div>${chatMarkup(true)}`;

  document.querySelector('#activate').onclick = async () => {
    if (!confirm('Start the 15-day binding countdown for this member?')) return;

    const activatedAt = Date.now();

    await updateDoc(doc(db, 'requests', uid), {
      status: 'active',
      activatedAt
    });

    currentRequest.activatedAt = activatedAt;
    alert('15-day binding activated.');
  };

  attachChat(uid, true);
}

// ADMIN AND MEMBER AUTHENTICATION
onAuthStateChanged(auth, async signedInUser => {
  user = signedInUser;
  stopLiveViews();

  if (!signedInUser) {
    isAdmin = false;

    if (loginIntent === 'admin') {
      adminLoginView();
    } else {
      authView();
    }
    return;
  }

  try {
    // Always request a fresh document directly from Firestore.
    const adminRef = doc(db, 'admins', signedInUser.uid);
    const adminSnap = await getDocFromServer(adminRef);

    const adminData = adminSnap.exists()
      ? adminSnap.data()
      : null;

    isAdmin = adminSnap.exists() &&
      adminData?.role === 'admin';

    if (loginIntent === 'admin' && !isAdmin) {
      let reason;

      if (!adminSnap.exists()) {
        reason =
          'SERVER RESULT: Administrator document not found.' +
          '\nProject: ' + PROJECT_ID +
          '\nDatabase: (default)' +
          '\nCollection: admins' +
          '\nDocument ID: ' + signedInUser.uid +
          '\nSigned-in email: ' + signedInUser.email;
      } else {
        reason =
          'Document found, but its role is incorrect.' +
          '\nActual role: ' + String(adminData?.role) +
          '\nRequired role: admin' +
          '\nDocument ID: ' + signedInUser.uid;
      }

      loginIntent = 'admin';
      await signOut(auth);
      adminLoginView(reason);
      return;
    }

    if (isAdmin) {
      loginIntent = 'admin';
      await adminView();
      return;
    }

    loginIntent = 'member';

    const requestSnap = await getDoc(
      doc(db, 'requests', signedInUser.uid)
    );

    if (!requestSnap.exists()) {
      await createRequest();
    } else {
      await showUser();
    }

  } catch (error) {
    const details =
      'ADMIN VERIFICATION DIAGNOSTIC' +
      '\nProject: ' + PROJECT_ID +
      '\nDatabase: (default)' +
      '\nUID: ' + signedInUser.uid +
      '\nFirebase error code: ' + (error.code || 'unknown') +
      '\nError: ' + error.message;

    console.error(details, error);

    if (loginIntent === 'admin') {
      loginIntent = 'admin';
      await signOut(auth);
      adminLoginView(details);
      return;
    }

    shell(`<section class="setup-error">
      <h2>SETUP REQUIRED</h2>
      <p>${esc(error.message)}</p>
      <button id="retry" class="secondary">BACK TO SIGN IN</button>
    </section>`);

    document.querySelector('#retry').onclick = () => signOut(auth);
  }
});
