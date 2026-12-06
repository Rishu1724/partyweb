import Inventory from "../models/Inventory.js";

const DAY = 24 * 60 * 60 * 1000;

export function getRentalDateKeys(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const dates = [];
  for (let time = start.getTime(); time < end.getTime(); time += DAY) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }
  if (!dates.length) dates.push(start.toISOString().slice(0, 10));
  return dates;
}

async function ensureSlot(packageId, dateKey, capacity) {
  try {
    await Inventory.updateOne({ packageId, dateKey }, { $setOnInsert: { packageId, dateKey, capacity, reserved: 0 } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
}

export async function reserveDates(packageId, dateKeys, capacity) {
  const reserved = [];
  try {
    for (const dateKey of dateKeys) {
      await ensureSlot(packageId, dateKey, capacity);
      const slot = await Inventory.findOneAndUpdate(
        { packageId, dateKey, $expr: { $lt: ["$reserved", "$capacity"] } },
        { $inc: { reserved: 1 } },
        { new: true }
      );
      if (!slot) {
        const error = new Error(`This package is not available on ${dateKey}. Please choose another date.`);
        error.status = 409;
        throw error;
      }
      reserved.push(dateKey);
    }
    return reserved;
  } catch (error) {
    await releaseDates(packageId, reserved);
    throw error;
  }
}

export async function releaseDates(packageId, dateKeys) {
  if (!dateKeys.length) return;
  await Inventory.updateMany({ packageId, dateKey: { $in: dateKeys }, reserved: { $gt: 0 } }, { $inc: { reserved: -1 } });
}
