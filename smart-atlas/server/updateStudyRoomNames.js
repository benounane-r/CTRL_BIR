const mongoose = require('mongoose');
const StudyRoom = require('./models/StudyRoom');
require('dotenv').config();

async function updateNames() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const rooms = await StudyRoom.find({});
    console.log('Matched:', rooms.length);

    for (const room of rooms) {
      const match = room.name.match(/\d+/);

      if (match) {
        room.name = `Study Room ${match[0]}`;
        await room.save();
      }
    }

    console.log('Updated:', rooms.length);
  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

updateNames();