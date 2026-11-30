const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
const serviceAccount = require('./firebase-service-account-key.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function setEmployeeId() {
  const email = 'it@madihaahrms.com'; // Change this to the user's email
  const employeeId = 'IT001'; // Change this to the employee ID

  try {
    // Get user by email from Firebase Auth
    const userRecord = await admin.auth().getUserByEmail(email);
    console.log('Found user:', userRecord.uid);

    // Update user document in Firestore
    await db.collection('users').doc(userRecord.uid).update({
      employeeId: employeeId
    });

    console.log(`Successfully set employeeId "${employeeId}" for ${email}`);

    // Verify the update
    const userDoc = await db.collection('users').doc(userRecord.uid).get();
    console.log('User data:', userDoc.data());
  } catch (error) {
    console.error('Error setting employeeId:', error);
  } finally {
    process.exit();
  }
}

setEmployeeId();
