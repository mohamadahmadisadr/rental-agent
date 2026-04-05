import * as fs from 'fs';
import * as path from 'path';
import { supabase } from '../utils/supabase/client';
import { logger } from '../config/logger';

interface RawListing {
  title: string;
  price: number;
  location: string;
  bedrooms: number | null;
  description: string;
  link: string;
}

async function seedListings() {
  try {
    // Read the listings JSON file
    const filePath = path.join(__dirname, '../../listings_with_bedrooms.json');
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const listings: RawListing[] = JSON.parse(fileContent);

    logger.info(`Found ${listings.length} listings to seed`);

    // Prepare listings for insertion
    const listingsToInsert = listings.map((listing) => ({
      title: listing.title || listing.description, // Use description as fallback for empty titles
      price: listing.price,
      location: listing.location,
      bedrooms: listing.bedrooms,
      bathrooms: null, // Not available in source data
      sqft: null, // Not available in source data
      description: listing.description,
      link: listing.link,
      contact_name: null,
      contact_phone: null,
      contact_email: null,
      amenities: null,
      posted_date: new Date().toISOString(),
    }));

    // Insert in batches to avoid timeouts
    const batchSize = 10;
    let successCount = 0;
    let failureCount = 0;

    for (let i = 0; i < listingsToInsert.length; i += batchSize) {
      const batch = listingsToInsert.slice(i, i + batchSize);

      const { error } = await supabase.from('listings').insert(batch);

      if (error) {
        logger.error({ error, batch: batch.length }, `Failed to insert batch ${i / batchSize + 1}`);
        failureCount += batch.length;
      } else {
        successCount += batch.length;
        logger.info(`Inserted batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(listingsToInsert.length / batchSize)}`);
      }
    }

    logger.info(
      { successCount, failureCount, total: listings.length },
      `Seeding complete - ${successCount} inserted, ${failureCount} failed`
    );
  } catch (err) {
    logger.error({ err }, 'Error during seeding');
    throw err;
  }
}

// Run seeding if executed directly
if (require.main === module) {
  seedListings()
    .then(() => {
      logger.info('Seeding completed successfully');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err }, 'Seeding failed');
      process.exit(1);
    });
}

export { seedListings };
