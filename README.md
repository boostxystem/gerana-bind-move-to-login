# GERANA OFFICIAL

GERANA OFFICIAL is a red, black and white account portal with member sign-in, a discreet, tiny blurred admin-access spot, persistent member/admin chat, and a 15-day binding countdown.

## Run locally
```bash
npm install
npm run dev
```

## Firebase
The Firebase web-app configuration for the `gerana-official` project is in `src/firebase.js`. It is browser configuration, not a service-account private key.

Confirm Email/Password sign-in is enabled, Firestore exists, and the rules in `firestore.rules` are published.

## Admin access
1. Create the admin user in Firebase Authentication.
2. In Firestore, create `admins/{ADMIN_USER_UID}` using the exact Authentication UID as the document ID.
3. Add field `role`, type `string`, value `admin`.
4. Tap the tiny blurred spot on the sign-in page to reveal the admin sign-in mode. The app checks the signed-in UID against the `admins` collection and opens the admin control room.

Never put an admin password or Firebase service-account private key in this repository. Enter the admin password only in the sign-in form.

## GitHub and deployment
Upload the contents of this project folder to your GitHub repository. Run `npm install` then `npm run build`; publish the generated `dist/` folder. Add your deployed website domain to Firebase Authentication → Settings → Authorized domains.
