
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/database');
const ElevatorGroup = require('./models/ElevatorGroup');
const Elevator = require('./models/Elevator');

async function updateElevatorNames() {
  try {
    await connectDB();

    const groups = [
      { groupId: 'A', name: 'Block A Elevators' },
      { groupId: 'A-STAFF', name: 'Block A Staff Elevator' },
      { groupId: 'B-DOUBLE', name: 'Block B Double Elevators' },
      { groupId: 'BC-TRIPLE', name: 'Block B Triple Elevators (Shared by Blocks B and C)' },
      { groupId: 'EMERGENCY', name: 'Emergency Elevators' }
    ];

    const elevators = [
      { elevatorId: 'A-1', name: 'Block A Elevator 1' },
      { elevatorId: 'A-2', name: 'Block A Elevator 2' },
      { elevatorId: 'A-3', name: 'Block A Elevator 3' },
      { elevatorId: 'A-P1', name: 'Block A Staff Elevator' },
      { elevatorId: 'B-I-1', name: 'Block B Double Elevator 1' },
      { elevatorId: 'B-I-2', name: 'Block B Double Elevator 2' },
      { elevatorId: 'BC-U-1', name: 'Block B-C Shared Elevator 1' },
      { elevatorId: 'BC-U-2', name: 'Block B-C Shared Elevator 2' },
      { elevatorId: 'BC-U-3', name: 'Block B-C Shared Elevator 3' },
      { elevatorId: 'EMERGENCY-A', name: 'Block A Emergency Elevator' },
      { elevatorId: 'EMERGENCY-B', name: 'Block B Emergency Elevator' },
      { elevatorId: 'EMERGENCY-C', name: 'Block C Emergency Elevator' }
    ];

    for (const item of groups) {
      const result = await ElevatorGroup.updateOne(
        { groupId: item.groupId },
        { $set: { name: item.name } }
      );
      console.log(`Group ${item.groupId}: matched ${result.matchedCount}, updated ${result.modifiedCount}`);
    }

    for (const item of elevators) {
      const result = await Elevator.updateOne(
        { elevatorId: item.elevatorId },
        { $set: { name: item.name } }
      );
      console.log(`Elevator ${item.elevatorId}: matched ${result.matchedCount}, updated ${result.modifiedCount}`);
    }

    console.log('Elevator names update completed.');
  } catch (error) {
    console.error('Update failed:', error);
  } finally {
    await mongoose.disconnect();
  }
}

updateElevatorNames();

