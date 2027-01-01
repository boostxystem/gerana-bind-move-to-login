import './style.css';
import { auth, db } from './firebase.js';
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';

const app = document.querySelector('#app');
const logo = 'https://ibb.co/sdr1GXtN';
let user = null, isAdmin = false, stopMessages = null, stopRequests = null, currentRequest = null, progressTimer = null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brand = `<div class="brand"><div class="logo"><img src="${logo}" onerror="this.style.display='none';this.parentElement.classList.add('fallback')" alt="Gerana"></div><div><b>GERANA</b><span>OFFICIAL</span></div></div>`;
function shell(content){ app.innerHTML = `<header>${brand}<div class="top-tag">OFFICIAL PORTAL <i></i></div></header><main>${content}</main><footer>GERANA OFFICIAL <span>•</span> SECURE ACCOUNT PORTAL</footer>`; }
let adminLoginMode = false;
function authView(){
 shell(`<section class="hero">
 <div class="eyebrow">THE OFFICIAL GERANA EXPERIENCE</div>
 <h1>WELCOME TO<br><em>GERANA OFFICIAL.</em></h1>
 <p class="hero-copy">Your account connection starts here. Sign in to follow your request and speak directly with the GERANA team.</p>
 <div class="auth-grid">
  <div class="auth-card">
   <div class="card-head"><span class="red-dot"></span><span id="authHeading">MEMBER SIGN IN</span></div>
   <label>GMAIL ADDRESS</label><input id="email" type="email" placeholder="you@gmail.com" autocomplete="username">
   <label>PASSWORD</label><input id="password" type="password" placeholder="Enter your password" autocomplete="current-password">
   <button id="login" class="primary">SIGN IN <span>↗</span></button>
   <button id="register" class="secondary">CREATE MEMBER ACCOUNT</button>
   <p id="authError" class="error"></p><small id="authHint">Your account keeps your request and support conversation together.</small>
  </div>
  <button id="adminEntry" class="admin-entry" type="button"><span class="admin-symbol">✦</span><span class="admin-entry-copy"><small>RESTRICTED AREA</small><b>ADMIN LOGIN</b><em>GERANA CONTROL ROOM</em></span><span class="admin-arrow">↗</span></button>
 </div><div class="portal-note"><span></span> OFFICIAL MEMBER & ADMIN PORTAL</div>
 </section>`);
 document.querySelector('#login').onclick=()=>authAction(false);
 document.querySelector('#register').onclick=()=>authAction(true);
 document.querySelector('#adminEntry').onclick=()=>{
  adminLoginMode=!adminLoginMode;
  document.querySelector('#authHeading').textContent=adminLoginMode?'GERANA ADMIN ACCESS':'MEMBER SIGN IN';
  document.querySelector('#login').innerHTML=adminLoginMode?'ENTER ADMIN CONTROL ROOM <span>↗</span>':'SIGN IN <span>↗</span>';
  document.querySelector('#register').style.display=adminLoginMode?'none':'block';
  document.querySelector('#authHint').textContent=adminLoginMode?'Use the authorised administrator email and password.':'Your account keeps your request and support conversation together.';
  document.querySelector('#adminEntry').classList.toggle('selected',adminLoginMode);
  document.querySelector('#email').placeholder=adminLoginMode?'Admin Gmail address':'you@gmail.com';
  document.querySelector('#authError').textContent='';
 };
}
async function authAction(create){
 const email=document.querySelector('#email').value.trim(), password=document.querySelector('#password').value;
 try{
  if(!email||!password)throw Error('Enter your Gmail and password.');
  if(create){if(adminLoginMode)throw Error('Admin accounts cannot be created here.');await createUserWithEmailAndPassword(auth,email,password);}
  else await signInWithEmailAndPassword(auth,email,password);
 }catch(e){document.querySelector('#authError').textContent=e.code==='auth/invalid-credential'?'Email or password is incorrect.':e.code==='auth/too-many-requests'?'Too many attempts. Please try again later.':e.message;}
}
function progressView(){shell(`<section class="center"><div class="eyebrow">REQUEST SUBMISSION</div><h1>CONNECTING<br><em>YOUR ACCOUNT</em></h1><div class="progress-ring"><div><strong id="pct">1%</strong><small>PROCESSING</small></div></div><h2 id="stage">Processing...</h2><p class="muted">Please keep this page open while your request is being prepared.</p></section>`);}
async function createRequest(){const ref=doc(db,'requests',user.uid);const snap=await getDoc(ref);if(!snap.exists()){await setDoc(ref,{uid:user.uid,email:user.email,status:'pending',createdAt:serverTimestamp(),activatedAt:null});}currentRequest=(await getDoc(ref)).data();runProgress();}
function runProgress(){progressView();let n=1;const stages=[ [1,'Processing...'],[23,'Finding account...'],[51,'Connecting...'],[79,'Almost there...'],[100,'Request sent to admin'] ];clearInterval(progressTimer);progressTimer=setInterval(async()=>{n=Math.min(100,n+1);document.querySelector('#pct').textContent=n+'%';const s=[...stages].reverse().find(x=>n>=x[0]);document.querySelector('#stage').textContent=s[1];if(n===100){clearInterval(progressTimer);await showUser();}},900);}
function timerMarkup(activated){return `<section class="timer-page"><div class="eyebrow">GERANA BINDING STATUS</div><h1>BINDING<br><em>IN PROGRESS</em></h1><div class="countdown" id="countdown">15d 00h 00m 00s</div><p>Your account binding is active. This timer shows the remaining period.</p></section>`;}
function chatMarkup(admin=false){return `<section class="chat-card"><div class="chat-top"><div><b>${admin?'ADMIN CONVERSATION':'SUPPORT CHAT'}</b><small>${admin?esc(currentRequest?.email):'GERANA OFFICIAL ADMIN'}</small></div><span class="live">● LIVE CHAT</span></div><div id="messages" class="messages"></div><form id="sendForm" class="send"><input id="message" maxlength="1000" placeholder="Write a message..." required><button class="primary" type="submit">SEND ↗</button></form></section>`;}
async function attachChat(uid,admin=false){if(stopMessages)stopMessages();const q=query(collection(db,'requests',uid,'messages'),orderBy('createdAt','asc'));stopMessages=onSnapshot(q,s=>{const el=document.querySelector('#messages');if(!el)return;el.innerHTML=s.docs.map(d=>{const m=d.data();return `<div class="bubble ${m.sender===user.uid?'mine':''}"><small>${m.sender===user.uid?'YOU':(m.sender==='admin'?'GERANA ADMIN':'MEMBER')}</small><p>${esc(m.text)}</p></div>`}).join('');el.scrollTop=el.scrollHeight;});document.querySelector('#sendForm').onsubmit=async e=>{e.preventDefault();const input=document.querySelector('#message'),text=input.value.trim();if(!text)return;await addDoc(collection(db,'requests',uid,'messages'),{text,sender:admin?'admin':user.uid,createdAt:serverTimestamp()});input.value='';};}
async function showUser(){const ref=doc(db,'requests',user.uid),snap=await getDoc(ref);currentRequest=snap.data();if(currentRequest?.activatedAt){shell(timerMarkup());startCountdown(currentRequest.activatedAt.toMillis?.()||currentRequest.activatedAt);return;}shell(`<section class="user-head"><div class="eyebrow">MEMBER DASHBOARD</div><h1>ACCOUNT<br><em>BINDING</em></h1><p class="muted">${esc(user.email)}</p><div class="status"><i></i> WAITING FOR ADMIN REPLY</div><p>Your request has reached the admin team. You can message the admin below.</p></section>${chatMarkup()}<button id="logout" class="logout">SIGN OUT</button>`);attachChat(user.uid);document.querySelector('#logout').onclick=()=>signOut(auth);}
function startCountdown(start){const end=start+15*24*60*60*1000;const tick=()=>{const el=document.querySelector('#countdown');if(!el)return;let t=Math.max(0,end-Date.now());const d=Math.floor(t/86400000);t%=86400000;const h=Math.floor(t/3600000);t%=3600000;const m=Math.floor(t/60000),s=Math.floor(t%60000/1000);el.textContent=`${d}d ${String(h).padStart(2,'0')}h ${String(m).padStart(2,'0')}m ${String(s).padStart(2,'0')}s`;};tick();setInterval(tick,1000);}
async function adminView(){shell(`<section class="admin-head"><div class="eyebrow">GERANA OFFICIAL / RESTRICTED ACCESS</div><h1>ADMIN<br><em>CONTROL ROOM.</em></h1><p>Review member requests, manage 15-day binding access and reply to conversations.</p><div class="admin-authority"><span>✦</span> AUTHORISED ADMIN SESSION</div></section><div class="admin-layout"><aside class="request-list"><div class="list-title"><span>MEMBER REQUESTS</span><b>INBOX</b></div><div id="requests">Loading requests...</div></aside><div id="adminDetail" class="admin-detail"><div class="empty">SELECT A MEMBER<br><small>Choose a request to open its conversation.</small></div></div></div><button id="logout" class="logout">SIGN OUT</button>`);document.querySelector('#logout').onclick=()=>signOut(auth);stopRequests=onSnapshot(query(collection(db,'requests'),orderBy('createdAt','desc')),s=>{const el=document.querySelector('#requests');if(!el)return;el.innerHTML=s.docs.map(d=>`<button class="request" data-id="${d.id}"><b>${esc(d.data().email)}</b><small>${d.data().status==='active'?'BINDING ACTIVE':'AWAITING REVIEW'}</small></button>`).join('')||'No requests yet';el.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>openAdminRequest(b.dataset.id));});}
async function openAdminRequest(uid){const snap=await getDoc(doc(db,'requests',uid));currentRequest=snap.data();const el=document.querySelector('#adminDetail');el.innerHTML=`<div class="detail-head"><div><b>${esc(currentRequest.email)}</b><small>ACCOUNT REQUEST</small></div><button id="activate" class="primary">START 15-DAY BINDING ↗</button></div>${chatMarkup(true)}`;document.querySelector('#activate').onclick=async()=>{if(!confirm('Start the 15-day binding countdown for this member?'))return;await updateDoc(doc(db,'requests',uid),{status:'active',activatedAt:Date.now()});currentRequest.activatedAt=Date.now();alert('15-day binding activated.');};attachChat(uid,true);}
onAuthStateChanged(auth,async u=>{user=u;if(stopMessages)stopMessages();if(stopRequests)stopRequests();if(!u){authView();return;}try{const adminSnap=await getDoc(doc(db,'admins',u.uid));isAdmin=adminSnap.exists();if(isAdmin)adminView();else{const req=await getDoc(doc(db,'requests',u.uid));if(!req.exists())await createRequest();else{currentRequest=req.data();if(currentRequest.activatedAt)await showUser();else await showUser();}}}catch(e){shell(`<h2>SETUP REQUIRED</h2><p>${esc(e.message)}</p>`);}});
