/**
 * ONE-TIME MIGRATION SCRIPT
 * 
 * Migrates all users' conversations to use researchExecutedAt timestamp.
 * Run this once, then delete the deprecated migration code from the codebase.
 * 
 * SETUP:
 * 1. Go to Firebase Console > Project Settings > Service Accounts
 * 2. Click "Generate new private key" and save the JSON file
 * 3. Place the file as: scripts/firebase-admin-key.json
 * 4. Run: node scripts/migrate-research-tracking.js
 * 
 * WHAT IT DOES:
 * - Reads ALL users from the database
 * - For each conversation, detects research evidence (artifacts)
 * - Sets researchExecutedAt timestamp if research was used
 * - Clears deprecated hasUsedResearch flag
 */

const admin = require('firebase-admin');
const path = require('path');

// Initialize Firebase Admin
const serviceAccountPath = path.join(__dirname, 'firebase-admin-key.json');

try {
  const serviceAccount = require(serviceAccountPath);
  
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: 'https://neuro-node-default-rtdb.firebaseio.com'
  });
} catch (error) {
  console.error('❌ Could not load firebase-admin-key.json');
  console.error('');
  console.error('Please follow these steps:');
  console.error('1. Go to Firebase Console > Project Settings > Service Accounts');
  console.error('2. Click "Generate new private key"');
  console.error('3. Save the file as: scripts/firebase-admin-key.json');
  console.error('4. Run this script again');
  process.exit(1);
}

const db = admin.database();

/**
 * Detect if messages contain research evidence (artifacts)
 */
function detectResearchEvidence(messages) {
  if (!messages || !Array.isArray(messages)) return false;
  
  return messages.some(m => 
    m.role === 'assistant' && 
    m.artifacts && 
    Array.isArray(m.artifacts) && 
    m.artifacts.length > 0
  );
}

/**
 * Migrate a single conversation
 */
function migrateConversation(conv) {
  // Skip if already has the new timestamp
  if (conv.researchExecutedAt) {
    return { migrated: false, reason: 'already_migrated' };
  }
  
  const hasEvidence = detectResearchEvidence(conv.messages);
  
  if (hasEvidence) {
    // Set timestamp based on when research was likely used
    // Use first artifact's creation time, or conversation creation time
    let timestamp = conv.createdAt;
    
    if (conv.messages) {
      for (const msg of conv.messages) {
        if (msg.artifacts && msg.artifacts.length > 0) {
          timestamp = msg.artifacts[0].createdAt || msg.timestamp || timestamp;
          break;
        }
      }
    }
    
    conv.researchExecutedAt = timestamp;
    delete conv.hasUsedResearch; // Remove deprecated flag
    return { migrated: true, reason: 'research_detected' };
  }
  
  // Clear false positives (hasUsedResearch was true but no evidence)
  if (conv.hasUsedResearch) {
    delete conv.hasUsedResearch;
    return { migrated: true, reason: 'cleared_false_positive' };
  }
  
  return { migrated: false, reason: 'no_changes_needed' };
}

async function runMigration() {
  console.log('🚀 Starting global migration...\n');
  
  const stats = {
    totalUsers: 0,
    totalConversations: 0,
    migratedConversations: 0,
    alreadyMigrated: 0,
    clearedFalsePositives: 0,
    noChangesNeeded: 0,
    errors: 0
  };
  
  try {
    // Read all users
    const usersSnapshot = await db.ref('users').once('value');
    const usersData = usersSnapshot.val();
    
    if (!usersData) {
      console.log('⚠️  No users found in database.');
      return;
    }
    
    const userIds = Object.keys(usersData);
    stats.totalUsers = userIds.length;
    console.log(`📊 Found ${userIds.length} users to process\n`);
    
    for (const uid of userIds) {
      const userData = usersData[uid];
      const conversations = userData.conversations;
      
      if (!conversations) {
        console.log(`  👤 User ${uid.slice(0, 8)}... - No conversations`);
        continue;
      }
      
      const convIds = Object.keys(conversations);
      let userMigrated = 0;
      
      for (const convId of convIds) {
        stats.totalConversations++;
        const conv = conversations[convId];
        
        try {
          const result = migrateConversation(conv);
          
          if (result.migrated) {
            // Write back to database
            await db.ref(`users/${uid}/conversations/${convId}`).set(conv);
            stats.migratedConversations++;
            userMigrated++;
            
            if (result.reason === 'research_detected') {
              stats.migratedConversations++;
            } else if (result.reason === 'cleared_false_positive') {
              stats.clearedFalsePositives++;
            }
          } else {
            if (result.reason === 'already_migrated') {
              stats.alreadyMigrated++;
            } else {
              stats.noChangesNeeded++;
            }
          }
        } catch (error) {
          console.error(`    ❌ Error migrating ${convId}: ${error.message}`);
          stats.errors++;
        }
      }
      
      console.log(`  👤 User ${uid.slice(0, 8)}... - ${convIds.length} conversations, ${userMigrated} migrated`);
    }
    
    console.log('\n' + '='.repeat(50));
    console.log('✅ MIGRATION COMPLETE\n');
    console.log('📊 Summary:');
    console.log(`   Total users processed:      ${stats.totalUsers}`);
    console.log(`   Total conversations:        ${stats.totalConversations}`);
    console.log(`   Migrated (research found):  ${stats.migratedConversations}`);
    console.log(`   Cleared false positives:    ${stats.clearedFalsePositives}`);
    console.log(`   Already migrated:           ${stats.alreadyMigrated}`);
    console.log(`   No changes needed:          ${stats.noChangesNeeded}`);
    console.log(`   Errors:                     ${stats.errors}`);
    console.log('\n🎉 You can now safely remove the deprecated migration code!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
  
  process.exit(0);
}

runMigration();
