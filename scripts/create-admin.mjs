/**
 * Creates the admin Firebase Auth account: admin@pccoer.edu.in
 * Usage: node scripts/create-admin.mjs <password>
 *
 * This uses the Firebase Auth REST API — no service account key needed.
 * Your API key is the same one already in firebase.ts.
 */

const API_KEY = 'AIzaSyDVPBlt69h56nYrpKhozsNdxQwMgDDxn-M';
const ADMIN_EMAIL = 'admin@pccoer.edu.in';

const password = process.argv[2];
if (!password) {
  console.error('Usage: node scripts/create-admin.mjs <password>');
  console.error('Example: node scripts/create-admin.mjs MySecretPass123!');
  process.exit(1);
}

if (password.length < 6) {
  console.error('Password must be at least 6 characters.');
  process.exit(1);
}

const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`;

try {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: ADMIN_EMAIL,
      password,
      returnSecureToken: true,
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    if (data?.error?.message === 'EMAIL_EXISTS') {
      console.log(`✅ Admin account already exists: ${ADMIN_EMAIL}`);
      console.log('   If you forgot the password, reset it in Firebase Console → Authentication.');
    } else {
      console.error('❌ Failed to create admin account:');
      console.error(`   ${data?.error?.message ?? JSON.stringify(data)}`);
      process.exit(1);
    }
  } else {
    console.log(`✅ Admin account created successfully!`);
    console.log(`   Email:    ${ADMIN_EMAIL}`);
    console.log(`   Password: ${password}`);
    console.log(`   UID:      ${data.localId}`);
    console.log('');
    console.log('Login to the app with:');
    console.log('   ERP:      ADMIN001');
    console.log(`   Password: ${password}`);
  }
} catch (err) {
  console.error('❌ Network error:', err.message);
  process.exit(1);
}
