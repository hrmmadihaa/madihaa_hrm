const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// Initialize Firebase Admin with your current project's service account
const serviceAccount = require('../madihaa-hrms-v2-firebase-adminsdk-fbsvc-8c88c15292.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// Read the exported assets.json file
const assetsFilePath = path.join(__dirname, '../exports/json/assets.json');
const assetsData = JSON.parse(fs.readFileSync(assetsFilePath, 'utf8'));

console.log(`Found ${assetsData.length} assets to import\n`);

// Map exported asset fields to ITAsset schema
const mapAssetToITAsset = (asset) => {
  const parseDate = (dateStr) => {
    if (!dateStr || dateStr === '' || dateStr === 'undefined') return null;
    const date = new Date(dateStr);
    return isNaN(date.getTime()) ? null : date;
  };

  return {
    assetId: asset.assetCode || `MADIHAA-ASSET-${asset.id.slice(-6)}`,
    name: asset.name || '',
    type: mapAssetType(asset.type),
    brand: asset.manufacturer || '',
    model: asset.model || '',
    serialNumber: asset.serialNumber || '',
    status: mapAssetStatus(asset.status),
    branch: asset.location || '',
    purchaseDate: parseDate(asset.purchaseDate),
    warrantyExpiry: parseDate(asset.warrantyExpiry),
    assignedTo: null,
    assignedAt: null,
    // Keep original data for reference
    originalId: asset.id,
    originalDepartment: asset.department,
    originalPriority: asset.priority,
    originalDescription: asset.description,
    originalBarcode: asset.barcode,
    originalBarcodeSvg: asset.barcodeSvg,
    originalLastMaintenance: asset.lastMaintenance,
    originalNextMaintenance: asset.nextMaintenance,
    originalImages: asset.images,
    originalCompanyId: asset.companyId,
    originalCompanyName: asset.companyName,
    createdAt: parseDate(asset.createdAt) || new Date(),
    updatedAt: parseDate(asset.updatedAt) || new Date()
  };
};

// Map asset type from exported format to ITAsset format
const mapAssetType = (type) => {
  const typeMap = {
    'machinery': 'other',
    'it': 'laptop',
    'equipment': 'other',
    'furniture': 'other',
    'vehicle': 'other'
  };
  return typeMap[type] || 'other';
};

// Map asset status from exported format to ITAsset format
const mapAssetStatus = (status) => {
  const statusMap = {
    'operational': 'available',
    'maintenance': 'maintenance',
    'broken': 'broken',
    'retired': 'retired',
    'assigned': 'assigned'
  };
  return statusMap[status] || 'available';
};

async function importAssets() {
  let imported = 0;
  let failed = 0;
  const batchSize = 50; // Smaller batch size to avoid quota issues
  const delay = 5000; // 5 second delay between batches

  for (let i = 0; i < assetsData.length; i += batchSize) {
    const batch = assetsData.slice(i, i + batchSize);
    const batchWrite = db.batch();
    const batchResults = { imported: 0, failed: 0 };

    for (const asset of batch) {
      try {
        const itAsset = mapAssetToITAsset(asset);
        const docRef = db.collection('itAssets').doc();
        batchWrite.set(docRef, itAsset);
        batchResults.imported++;
      } catch (error) {
        console.error(`✗ Failed to queue ${asset.name}:`, error.message);
        batchResults.failed++;
      }
    }

    // Commit the batch
    if (batchResults.imported > 0) {
      try {
        await batchWrite.commit();
        console.log(`✓ Batch committed: ${batchResults.imported} assets (Total: ${imported + batchResults.imported}/${assetsData.length})`);
        imported += batchResults.imported;
      } catch (error) {
        console.error(`✗ Batch commit failed:`, error.message);
        failed += batchResults.imported;
      }
    }

    failed += batchResults.failed;

    // Add delay between batches to avoid quota exhaustion
    if (i + batchSize < assetsData.length) {
      console.log(`Waiting ${delay}ms before next batch...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  console.log(`\nImport complete!`);
  console.log(`Imported: ${imported}`);
  console.log(`Failed: ${failed}`);
  
  await admin.app().delete();
}

importAssets().catch(console.error);
