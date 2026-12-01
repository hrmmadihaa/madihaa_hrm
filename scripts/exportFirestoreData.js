const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');
const { parse } = require('json2csv');

// Initialize Firebase Admin
// Service account key for the Firebase project
const serviceAccount = require('../madmanrep-e297d-firebase-adminsdk-fbsvc-583c44d0ce.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  storageBucket: 'madmanrep-e297d.appspot.com' // Update with your bucket name
});

const db = admin.firestore();
const storage = admin.storage();

// Collections to export (add or remove as needed)
const COLLECTIONS_TO_EXPORT = [
  'assets',
  'coldRooms',
  'companies',
  'fuel_requests',
  'notifications',
  'projects',
  'settings',
  'temperatureLogs',
  'users',
  'work_orders'
];

/**
 * Export a single collection to JSON
 */
async function exportCollectionToJson(collectionName) {
  console.log(`Exporting ${collectionName}...`);
  
  const snapshot = await db.collection(collectionName).get();
  const data = [];
  
  snapshot.forEach(doc => {
    data.push({
      id: doc.id,
      ...doc.data()
    });
  });
  
  return data;
}

/**
 * Export a single collection to CSV
 */
async function exportCollectionToCsv(collectionName) {
  console.log(`Exporting ${collectionName} to CSV...`);
  
  const snapshot = await db.collection(collectionName).get();
  const data = [];
  
  snapshot.forEach(doc => {
    const docData = doc.data();
    // Flatten nested objects for CSV
    const flattened = flattenObject(docData);
    data.push({
      id: doc.id,
      ...flattened
    });
  });
  
  if (data.length === 0) {
    return null;
  }
  
  try {
    const csv = parse(data);
    return csv;
  } catch (error) {
    console.error(`Error converting ${collectionName} to CSV:`, error);
    return null;
  }
}

/**
 * Flatten nested objects for CSV export
 */
function flattenObject(obj, prefix = '', res = {}) {
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const propName = prefix ? `${prefix}.${key}` : key;
      const value = obj[key];
      
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        flattenObject(value, propName, res);
      } else if (Array.isArray(value)) {
        res[propName] = JSON.stringify(value);
      } else if (value instanceof admin.firestore.Timestamp) {
        res[propName] = value.toDate().toISOString();
      } else if (value instanceof admin.firestore.GeoPoint) {
        res[propName] = `${value.latitude},${value.longitude}`;
      } else {
        res[propName] = value;
      }
    }
  }
  return res;
}

/**
 * Export all collections to JSON
 */
async function exportAllToJson() {
  const exportDir = path.join(__dirname, '../exports', 'json');
  
  if (!fs.existsSync(exportDir)) {
    fs.mkdirSync(exportDir, { recursive: true });
  }
  
  console.log('Starting JSON export...\n');
  
  for (const collectionName of COLLECTIONS_TO_EXPORT) {
    try {
      const data = await exportCollectionToJson(collectionName);
      const filePath = path.join(exportDir, `${collectionName}.json`);
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
      console.log(`✓ ${collectionName} exported (${data.length} documents)`);
    } catch (error) {
      console.error(`✗ Failed to export ${collectionName}:`, error.message);
    }
  }
  
  console.log(`\nJSON export complete! Files saved to: ${exportDir}`);
}

/**
 * Export all collections to CSV
 */
async function exportAllToCsv() {
  const exportDir = path.join(__dirname, '../exports', 'csv');
  
  if (!fs.existsSync(exportDir)) {
    fs.mkdirSync(exportDir, { recursive: true });
  }
  
  console.log('Starting CSV export...\n');
  
  for (const collectionName of COLLECTIONS_TO_EXPORT) {
    try {
      const csv = await exportCollectionToCsv(collectionName);
      if (csv) {
        const filePath = path.join(exportDir, `${collectionName}.csv`);
        fs.writeFileSync(filePath, csv);
        console.log(`✓ ${collectionName} exported to CSV`);
      } else {
        console.log(`○ ${collectionName} is empty, skipping`);
      }
    } catch (error) {
      console.error(`✗ Failed to export ${collectionName}:`, error.message);
    }
  }
  
  console.log(`\nCSV export complete! Files saved to: ${exportDir}`);
}

/**
 * Export specific collection
 */
async function exportSpecificCollection(collectionName, format = 'json') {
  console.log(`Exporting ${collectionName} as ${format}...`);
  
  const exportDir = path.join(__dirname, '../exports', format);
  if (!fs.existsSync(exportDir)) {
    fs.mkdirSync(exportDir, { recursive: true });
  }
  
  try {
    if (format === 'json') {
      const data = await exportCollectionToJson(collectionName);
      const filePath = path.join(exportDir, `${collectionName}.json`);
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
      console.log(`✓ ${collectionName} exported (${data.length} documents)`);
    } else if (format === 'csv') {
      const csv = await exportCollectionToCsv(collectionName);
      if (csv) {
        const filePath = path.join(exportDir, `${collectionName}.csv`);
        fs.writeFileSync(filePath, csv);
        console.log(`✓ ${collectionName} exported to CSV`);
      } else {
        console.log(`○ ${collectionName} is empty`);
      }
    }
  } catch (error) {
    console.error(`✗ Failed to export ${collectionName}:`, error.message);
  }
}

/**
 * Export all data (both JSON and CSV)
 */
async function exportAll() {
  await exportAllToJson();
  console.log('\n' + '='.repeat(50) + '\n');
  await exportAllToCsv();
}

/**
 * Export Firebase Storage assets
 */
async function exportStorageAssets() {
  console.log('Starting Storage assets export...\n');
  
  const exportDir = path.join(__dirname, '../exports', 'storage');
  if (!fs.existsSync(exportDir)) {
    fs.mkdirSync(exportDir, { recursive: true });
  }
  
  const bucket = storage.bucket();
  
  try {
    const [files] = await bucket.getFiles();
    console.log(`Found ${files.length} files in Storage\n`);
    
    let downloaded = 0;
    let failed = 0;
    
    for (const file of files) {
      try {
        const fileName = file.name;
        const localPath = path.join(exportDir, fileName);
        const localDir = path.dirname(localPath);
        
        // Create directory structure if needed
        if (!fs.existsSync(localDir)) {
          fs.mkdirSync(localDir, { recursive: true });
        }
        
        // Download file
        await file.download({ destination: localPath });
        console.log(`✓ Downloaded: ${fileName}`);
        downloaded++;
      } catch (error) {
        console.error(`✗ Failed to download ${file.name}:`, error.message);
        failed++;
      }
    }
    
    console.log(`\nStorage export complete!`);
    console.log(`Downloaded: ${downloaded} files`);
    console.log(`Failed: ${failed} files`);
    console.log(`Saved to: ${exportDir}`);
  } catch (error) {
    console.error('Error accessing Storage:', error.message);
  }
}

/**
 * List all collections in the database
 */
async function listAllCollections() {
  console.log('Listing all collections...\n');
  
  try {
    const collections = await db.listCollections();
    console.log(`Found ${collections.length} collections:\n`);
    
    collections.forEach(collection => {
      console.log(`- ${collection.id}`);
    });
    
    return collections.map(c => c.id);
  } catch (error) {
    console.error('Error listing collections:', error.message);
    return [];
  }
}

// Command line interface
const args = process.argv.slice(2);
const command = args[0];
const collectionName = args[1];
const format = args[2] || 'json';

async function main() {
  try {
    switch (command) {
      case 'json':
        await exportAllToJson();
        break;
      case 'csv':
        await exportAllToCsv();
        break;
      case 'all':
        await exportAll();
        break;
      case 'storage':
        await exportStorageAssets();
        break;
      case 'list':
        await listAllCollections();
        break;
      case 'collection':
        if (!collectionName) {
          console.error('Please provide a collection name');
          console.log('Usage: node exportFirestoreData.js collection <collectionName> [json|csv]');
          process.exit(1);
        }
        await exportSpecificCollection(collectionName, format);
        break;
      default:
        console.log('Usage:');
        console.log('  node exportFirestoreData.js json          - Export all collections to JSON');
        console.log('  node exportFirestoreData.js csv           - Export all collections to CSV');
        console.log('  node exportFirestoreData.js all           - Export all collections to both JSON and CSV');
        console.log('  node exportFirestoreData.js storage       - Export all Firebase Storage assets');
        console.log('  node exportFirestoreData.js list          - List all collections in database');
        console.log('  node exportFirestoreData.js collection <name> [json|csv] - Export specific collection');
        console.log('\nAvailable collections:', COLLECTIONS_TO_EXPORT.join(', '));
    }
  } catch (error) {
    console.error('Export failed:', error);
    process.exit(1);
  } finally {
    await admin.app().delete();
  }
}

main();
