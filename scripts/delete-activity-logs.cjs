const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const serviceAccount = require('../madmanrep-e297d-firebase-adminsdk-fbsvc-583c44d0ce.json');

// Initialize Firebase Admin
initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore();

async function deleteActivityLogs() {
  try {
    console.log('Fetching activity logs...');
    
    const snapshot = await db.collection('activity_logs').get();
    
    if (snapshot.empty) {
      console.log('No activity logs found');
      return;
    }
    
    let deletedCount = 0;
    const batch = db.batch();
    let batchSize = 0;
    const maxBatchSize = 500;
    
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      const entity = data.entity;
      
      // Delete logs for salary and disciplinary related entities
      if (entity === 'salary' || entity === 'salary_increment' ||
          entity === 'disciplinary_action' || entity === 'position_change_letter' ||
          entity === 'promotion_letter') {
        batch.delete(doc.ref);
        batchSize++;
        deletedCount++;
        
        // Execute batch when it reaches max size
        if (batchSize >= maxBatchSize) {
          batch.commit();
          console.log(`Deleted batch of ${batchSize} records`);
          batchSize = 0;
        }
      }
    });
    
    // Commit remaining batch
    if (batchSize > 0) {
      await batch.commit();
      console.log(`Deleted final batch of ${batchSize} records`);
    }
    
    console.log(`Total deleted: ${deletedCount} activity logs`);
  } catch (error) {
    console.error('Error deleting activity logs:', error);
  }
}

deleteActivityLogs().then(() => {
  console.log('Done');
  process.exit(0);
});
