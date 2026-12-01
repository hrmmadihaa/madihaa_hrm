const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const serviceAccount = require('../madmanrep-e297d-firebase-adminsdk-fbsvc-583c44d0ce.json');

// Initialize Firebase Admin
initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore();

async function deleteSalaryDisciplinaryNotifications() {
  try {
    console.log('Fetching notifications...');
    
    const snapshot = await db.collection('notifications').get();
    
    if (snapshot.empty) {
      console.log('No notifications found');
      return;
    }
    
    let deletedCount = 0;
    const batch = db.batch();
    let batchSize = 0;
    const maxBatchSize = 500;
    
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      const type = data.type;
      const message = data.message || '';
      
      // Delete notifications related to salary and disciplinary
      if (type === 'salary' || type === 'salary_increment' ||
          type === 'disciplinary_action' || type === 'position_change_letter' ||
          type === 'promotion_letter' ||
          message.toLowerCase().includes('salary') ||
          message.toLowerCase().includes('promotion') ||
          message.toLowerCase().includes('disciplinary')) {
        batch.delete(doc.ref);
        batchSize++;
        deletedCount++;
        
        console.log(`Marked for deletion: ${type} - ${message}`);
        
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
    
    console.log(`Total deleted: ${deletedCount} notifications`);
  } catch (error) {
    console.error('Error deleting notifications:', error);
  }
}

deleteSalaryDisciplinaryNotifications().then(() => {
  console.log('Done');
  process.exit(0);
});
