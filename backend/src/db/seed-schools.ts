import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { categories } from './schema';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL missing'); process.exit(1); }

async function seed() {
  const db = drizzle(neon(url!));

  // Schools are now managed by the Chair via the Admin Panel.
  // Only seed categories here — they're the same for every ministry.

  await db.insert(categories).values([
    { name: 'Bonding', fieldLabel: 'Venue' },
    { name: 'Fellowship', fieldLabel: 'Venue' },
    { name: 'School Ministration', fieldLabel: null },
    { name: 'School Visit', fieldLabel: 'School Name' },
    { name: 'Transport', fieldLabel: 'Destination' },
    { name: 'Printing & Stationery', fieldLabel: 'Item Printed' },
    { name: 'T-Shirts & Merch', fieldLabel: 'Item' },
    { name: 'Events', fieldLabel: 'Event Name' },
    { name: 'Fundraising', fieldLabel: 'Campaign' },
    { name: 'General', fieldLabel: 'Reason' },
    { name: 'Donation', fieldLabel: 'Donor' },
    { name: 'Refund', fieldLabel: 'Original Source' },
    { name: 'Balance Marker', fieldLabel: 'Label (e.g. Bal c/f)' },
  ]).onConflictDoNothing();

  console.log('✅ Categories seeded (schools are now Chair-managed)');
  process.exit(0);
}
seed();
