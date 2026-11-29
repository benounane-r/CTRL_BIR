
require('dotenv').config();

const mongoose = require('mongoose');
const Fault = require('./models/Fault');

async function checkFaults() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log('MongoDB connected.');

    const faults = await Fault.find(
      {},
      'category description status'
    ).lean();

    console.log('\nExisting Fault Records:\n');
    console.log(JSON.stringify(faults, null, 2));

  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

checkFaults();
