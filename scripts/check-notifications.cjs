const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const serviceAccount = require('../madmanrep-e297d-firebase-adminsdk-fbsvc-583c44d0ce.json');

// Initialize Firebase Admin
initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore();

async function checkNotifications() {
  try {
    console.log('Fetching notifications...');
    
    const snapshot = await db.collection('notifications').get();
    
    if (snapshot.empty) {
      console.log('No notifications found');
    } else {
      console.log(`Found ${snapshot.size} notifications`);
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        console.log(`- ${data.type || 'unknown'}: ${data.message || data.title} by ${data.userId} at ${data.createdAt?.toDate()}`);
      });
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

checkNotifications().then(() => {
  console.log('Done');
  process.exit(0);
});
