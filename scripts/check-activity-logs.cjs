const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const serviceAccount = require('../madmanrep-e297d-firebase-adminsdk-fbsvc-583c44d0ce.json');

// Initialize Firebase Admin
initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore();

async function checkActivityLogs() {
  try {
    console.log('Fetching all activity logs...');
    
    const snapshot = await db.collection('activity_logs').get();
    
    if (snapshot.empty) {
      console.log('No activity logs found in activity_logs collection');
    } else {
      console.log(`Found ${snapshot.size} activity logs`);
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        console.log(`- ${data.entity}: ${data.action} by ${data.userEmail} at ${data.timestamp?.toDate()}`);
      });
    }
    
    // Also check if collection exists with different name
    const collections = await db.listCollections();
    console.log('\nAvailable collections:', collections.map(c => c.id));
  } catch (error) {
    console.error('Error:', error);
  }
}

checkActivityLogs().then(() => {
  console.log('Done');
  process.exit(0);
});
