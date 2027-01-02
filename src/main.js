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
    // Check the signed-in account's administrator document.
    const adminRef = doc(db, 'admins', signedInUser.uid);
    const adminSnap = await getDoc(adminRef);

    const adminData = adminSnap.exists()
      ? adminSnap.data()
      : null;

    // Require both the document and the exact admin role.
    isAdmin = adminSnap.exists() &&
      adminData?.role === 'admin';

    // If this is an admin login but the account is not authorised,
    // explain exactly what the check found.
    if (loginIntent === 'admin' && !isAdmin) {
      let reason;

      if (!adminSnap.exists()) {
        reason =
          'No administrator document was found for this signed-in account. ' +
          'Checked document: admins/' + signedInUser.uid;
      } else {
        reason =
          'Administrator document found, but its role is "' +
          String(adminData?.role) +
          '". Expected exactly "admin".';
      }

      await signOut(auth);
      loginIntent = 'admin';
      adminLoginView(reason);
      return;
    }

    // An authorised administrator goes to the admin dashboard.
    if (isAdmin) {
      loginIntent = 'admin';
      await adminView();
      return;
    }

    // Normal members continue to their existing dashboard.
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
    const message = error?.code === 'permission-denied'
      ? 'Firestore denied access while checking this account. Check the published Firestore rules.'
      : error.message;

    if (loginIntent === 'admin') {
      adminLoginView('Administrator verification failed: ' + message);
      return;
    }

    shell(`
      <section class="setup-error">
        <h2>SETUP REQUIRED</h2>
        <p>${esc(message)}</p>
        <button id="retry" class="secondary">BACK TO SIGN IN</button>
      </section>
    `);

    document.querySelector('#retry').onclick = () => signOut(auth);
  }
});
