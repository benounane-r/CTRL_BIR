
require('dotenv').config();

const mongoose = require('mongoose');
const Fault = require('./models/Fault');

async function updateFaults() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected.');

    const updates = [
      {
        _id: '6b0757b8d733b4f74e8c1a68',
        oldCategory: 'Asansör',
        category: 'Elevator',
        description: 'The elevator door closes slowly and occasionally gets stuck.'
      },
      {
        _id: '6b0757b8d733b4f74e8c1a69',
        oldCategory: 'Klima/ısıtma',
        category: 'Air Conditioning/Heating',
        description: 'The air conditioning in the classroom is not working, making it very hot.'
      }
    ];

    for (const item of updates) {
      const result = await Fault.updateOne(
        { _id: item._id, category: item.oldCategory },
        {
          $set: {
            category: item.category,
            description: item.description
          }
        }
      );

      console.log(`${item.category}: ${result.modifiedCount} updated`);
    }

    console.log('\nUpdated records:');
    console.log(JSON.stringify(await Fault.find().lean(), null, 2));

  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

updateFaults();
