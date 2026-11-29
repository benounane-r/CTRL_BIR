
const mongoose = require('mongoose');
const ElevatorGroup = require('./models/ElevatorGroup');

async function updateElevatorNames() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const updates = [
      { groupId: 'A', name: 'Block A Elevators' },
      { groupId: 'A-PERSONEL', name: 'Block A Staff Elevator' },
      { groupId: 'B-IKILI', name: 'Block B Double Elevators' },
      { groupId: 'BC-UCLU', name: 'Block B Triple Elevators (Shared by Blocks B and C)' },
      { groupId: 'ACIL', name: 'Emergency Elevators' }
    ];

    for (const item of updates) {
      await ElevatorGroup.updateOne(
        { groupId: item.groupId },
        { $set: { name: item.name } }
      );
    }

    console.log('Elevator group names updated successfully.');
  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

updateElevatorNames();
