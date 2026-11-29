
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/database');
const Elevator = require('./models/Elevator');

async function checkEmergency() {
  try {
    await connectDB();

    const elevator = await Elevator.findOne({
      elevatorId: 'EMERGENCY-C'
    }).lean();

    console.log('Emergency elevator record:');
    console.log(elevator);

  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

checkEmergency();
