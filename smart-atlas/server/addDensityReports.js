
require('dotenv').config();

const mongoose = require('mongoose');
const Area = require('./models/Area');
const DensityReport = require('./models/DensityReport');

async function addDensityReports() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected.');

    const areas = await Area.find({
      areaId: { $in: ['street', 'garden'] },
      type: 'report'
    });

    for (const area of areas) {
      console.log(`Found area: ${area.areaId} - ${area.name}`);
    }

    if (areas.length !== 2) {
      throw new Error('Expected cadde and bahce areas. No reports were added.');
    }

    const now = new Date();

    await DensityReport.insertMany([
      { areaId: 'street', level: 'medium', createdAt: now },
      { areaId: 'street', level: 'high', createdAt: now },
      { areaId: 'garden', level: 'low', createdAt: now },
      { areaId: 'garden', level: 'medium', createdAt: now }
    ]);

    console.log('Four sample reports added successfully.');

    const reports = await DensityReport.find({
      areaId: { $in: ['cadde', 'bahce'] }
    }).sort({ createdAt: -1 }).lean();

    console.log(JSON.stringify(reports, null, 2));

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await mongoose.disconnect();
  }
}

addDensityReports();
