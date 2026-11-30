# Firebase Firestore Data Export Script

This script allows you to export your Firestore data to JSON or CSV format and download Firebase Storage assets using the Firebase Admin SDK.

## Setup Instructions

### 1. Download Service Account Key

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Click on the gear icon ⚙️ → Project Settings
4. Go to the "Service accounts" tab
5. Click "Generate new private key"
6. Save the JSON file as `madmanrep-e297d-firebase-adminsdk-fbsvc-583c44d0ce.json` in the project root (same level as package.json)

**⚠️ IMPORTANT:** Never commit this file to version control! Add it to `.gitignore`.

### 2. Install Dependencies

```bash
cd scripts
npm install
```

## Usage

### Export all collections to JSON
```bash
npm run export:json
```

### Export all collections to CSV
```bash
npm run export:csv
```

### Export all collections to both formats
```bash
npm run export:all
```

### Export Firebase Storage assets (images, files)
```bash
npm run export:storage
```

### Export specific collection to JSON
```bash
node exportFirestoreData.js collection employees json
```

### Export specific collection to CSV
```bash
node exportFirestoreData.js collection employees csv
```

## Available Collections

The script is configured to export the following collections:
- employees
- leave_requests
- attendance_records
- salary_records
- jobDescriptions
- medical_requisitions
- activity_logs
- friday_schedules
- disciplinary_actions
- bonus_records

To add more collections, edit the `COLLECTIONS_TO_EXPORT` array in `exportFirestoreData.js`.

## Output Location

Exported files are saved to:
- JSON: `exports/json/`
- CSV: `exports/csv/`
- Storage assets: `exports/storage/` (preserves folder structure)

## Features

- **JSON Export**: Full data structure preserved with document IDs
- **CSV Export**: Flattened nested objects for spreadsheet compatibility
- **Storage Export**: Downloads all files from Firebase Storage with folder structure preserved
- **Timestamp Handling**: Firestore timestamps converted to ISO strings
- **GeoPoint Handling**: GeoPoints converted to latitude,longitude strings
- **Array Handling**: Arrays converted to JSON strings in CSV

## Security Notes

- Keep your service account key secure
- Never share or commit it to version control
- Delete the key after use if no longer needed
- Consider using environment variables for production use
