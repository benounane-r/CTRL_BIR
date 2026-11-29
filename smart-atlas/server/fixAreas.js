
require('dotenv').config();

const mongoose = require('mongoose');
const Area = require('./models/Area');

async function updateAreas() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const updates = [
      {
        areaId: 'kafe-1',
        name: 'Cafe 1',
        location: 'Ground Floor'
      },
      {
        areaId: 'kafe-2',
        name: 'Cafe 2',
        location: 'Ground Floor'
      },
      {
        areaId: 'yemekhane',
        name: 'Cafeteria',
        location: 'Block B, 9th Floor'
      }
    ];

    for (const item of updates) {
      const result = await Area.updateOne(
        { areaId: item.areaId },
        {
          $set: {
            name: item.name,
            location: item.location
          }
        }
      );

      console.log(
        item.areaId,
        'Matched:', result.matchedCount,
        'Modified:', result.modifiedCount
      );
    }

    const records = await Area.find({}).lean();

    console.log('\nUPDATED AREA RECORDS:');
    console.log(JSON.stringify(records, null, 2));

  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

updateAreas();
