
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/database');
const Elevator = require('./models/Elevator');

async function updateNotes() {
  try {
    await connectDB();

    const updates = [
      {
        elevatorId: 'A-P1',
        note: 'Upper floors where faculty offices are located. The official name will be updated once confirmed by the university.'
      },
      {
        elevatorId: 'BC-U-1',
        note: 'These elevators are also used by Block C.'
      },
      {
        elevatorId: 'BC-U-2',
        note: 'These elevators are also used by Block C.'
      },
      {
        elevatorId: 'BC-U-3',
        note: 'These elevators are also used by Block C.'
      },
      {
        elevatorId: 'EMERGENCY-C',
        note: 'The availability of an emergency elevator in Block C is yet to be confirmed.'
      }
    ];

    for (const item of updates) {
      const result = await Elevator.updateOne(
        { elevatorId: item.elevatorId },
        { $set: { note: item.note } }
      );

      console.log(`${item.elevatorId}: ${result.modifiedCount} updated`);
    }

    console.log('All elevator notes updated successfully.');
  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

updateNotes();
