
require('dotenv').config();

const mongoose = require('mongoose');
const Area = require('./models/Area');
const DensityReport = require('./models/DensityReport');

async function migrateAreaIds() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected.');

    const migrations = [
      {
        oldId: 'cadde',
        newId: 'street',
        name: 'Street Common Seating Area',
        location: 'Campus Street'
      },
      {
        oldId: 'bahce',
        newId: 'garden',
        name: 'Garden',
        location: 'Campus Garden'
      }
    ];

    for (const item of migrations) {
      const oldArea = await Area.findOne({ areaId: item.oldId });
      const newArea = await Area.findOne({ areaId: item.newId });

      if (!oldArea) {
        throw new Error(`Area not found: ${item.oldId}`);
      }

      if (newArea) {
        throw new Error(`Target ID already exists: ${item.newId}`);
      }
    }

    for (const item of migrations) {
      await Area.updateOne(
        { areaId: item.oldId },
        {
          $set: {
            areaId: item.newId,
            name: item.name,
            location: item.location
          }
        }
      );

      const result = await DensityReport.updateMany(
        { areaId: item.oldId },
        { $set: { areaId: item.newId } }
      );

      console.log(
        `${item.oldId} -> ${item.newId}: ${result.modifiedCount} reports updated.`
      );
    }

    const updatedAreas = await Area.find({
      areaId: { $in: ['street', 'garden'] }
    }).lean();

    console.log('Updated areas:');
    console.log(JSON.stringify(updatedAreas, null, 2));

    console.log('Area migration completed successfully.');

  } catch (error) {
    console.error('Migration error:', error.message);
  } finally {
    await mongoose.disconnect();
  }
}

migrateAreaIds();
